/* Shared BattleUI rendering, matching the Figma battle library. Combat state is read-only. */
window.BattleVisual = (() => {
 const palette={navy:"#202B34",cream:"#F2DFB8",red:"#A64F3D",blue:"#65879A",olive:"#798B50",ink:"#171B1E"};
 function create(ctx,config,sprites){
  let previous=new Map(),departures=[],previousVitals=new Map(),damageFlashes=new Map();
  function rounded(x,y,w,h,color){ctx.beginPath();ctx.roundRect(x,y,w,h,h/2);ctx.fillStyle=color;ctx.fill();}
  function fit(image,x,y,w,h){if(!image?.complete||!image.naturalWidth)return false;const scale=Math.min(w/image.naturalWidth,h/image.naturalHeight),iw=image.naturalWidth*scale,ih=image.naturalHeight*scale;ctx.drawImage(image,x+(w-iw)/2,y+h-ih,iw,ih);return true;}
  function symbol(image,x,y,size){if(image?.complete&&image.naturalWidth)ctx.drawImage(image,x-size/2,y-size/2,size,size);}
  function shield(x,y){ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(12,-9);ctx.lineTo(12,2);ctx.quadraticCurveTo(7,14,0,17);ctx.quadraticCurveTo(-7,14,-12,2);ctx.lineTo(-12,-9);ctx.closePath();ctx.fillStyle=palette.cream;ctx.fill();ctx.strokeStyle=palette.ink;ctx.lineWidth=3;ctx.stroke();ctx.restore();}
  return function render(battle,b,selected,hoverCell,canPlace,motion=true){
   const cw=b.width/9,ch=b.height/5;ctx.clearRect(0,0,1920,1080);
   ctx.fillStyle="#F2DFB8B0";ctx.fillRect(b.x,b.y,b.width,b.height);
   ctx.strokeStyle=palette.navy;ctx.lineWidth=1.5;ctx.beginPath();
   for(let i=1;i<9;i++){ctx.moveTo(b.x+cw*i,b.y);ctx.lineTo(b.x+cw*i,b.y+b.height);}
   for(let i=1;i<5;i++){ctx.moveTo(b.x,b.y+ch*i);ctx.lineTo(b.x+b.width,b.y+ch*i);}
   ctx.stroke();ctx.lineWidth=2;ctx.strokeRect(b.x,b.y,b.width,b.height);
   if(selected&&hoverCell){const {row,col}=hoverCell,allowed=canPlace(selected,hoverCell);ctx.fillStyle=allowed?"#798B5060":"#A64F3D66";ctx.fillRect(b.x+col*cw,b.y+row*ch,cw,ch);ctx.strokeStyle=allowed?palette.olive:palette.red;ctx.lineWidth=4;ctx.strokeRect(b.x+col*cw,b.y+row*ch,cw,ch);
    if(selected==="president"&&allowed){const unit=config.units.president;ctx.fillStyle="#65879A35";for(let r=0;r<5;r++)for(let j=0;j<9;j++)if(Math.abs(r-row)<=unit.rows&&Math.abs(j-col)<=unit.range)ctx.fillRect(b.x+j*cw,b.y+r*ch,cw,ch);}
   }
   const current=new Map();const vitals=new Map();for(const u of [...battle.units,...battle.enemies]){const old=previousVitals.get(u),hp=u.hp+(u.armor||0);if(old!==undefined&&hp<old)damageFlashes.set(u,battle.time+.18);vitals.set(u,hp);}previousVitals=vitals;for(const [u,until] of damageFlashes)if(until<=battle.time||!vitals.has(u))damageFlashes.delete(u);
   function drawUnit(u,enemy,opacity=1,factor=1){
    const x=b.x+(enemy?u.x:u.col)*cw,y=b.y+u.row*ch,center=x+cw/2,foot=y+ch-13;
    const stats=(enemy?config.enemies:config.units)[u.type];let max=Array.isArray(stats.hp)?stats.hp[battle.s.id-1]:stats.hp;if(enemy&&u.child)max=stats.childHp;
    const ratio=Math.max(0,Math.min(1,u.hp/Math.max(1,max))),scale=(u.child?.75:1)*factor;
    ctx.save();ctx.globalAlpha=opacity;ctx.translate(center,foot);ctx.scale(scale,scale);ctx.translate(-center,-foot);
    ctx.fillStyle="#171B1E55";ctx.beginPath();ctx.ellipse(center,foot,cw*.39,7,0,0,Math.PI*2);ctx.fill();
    if(!enemy){rounded(x+cw*.06,foot-15,cw*.88,18,palette.ink);rounded(x+cw*.08,foot-13,cw*.84,14,palette.blue);}
    const im=sprites[u.type],h=ch-12;
    if(!fit(im,x+5,y+1,cw-10,h)){ctx.fillStyle=palette.navy;ctx.fillRect(x+10,y+10,cw-20,ch-20);ctx.fillStyle=palette.cream;ctx.font="24px serif";ctx.fillText(stats.name,x+15,y+45);}
    const bw=cw*.61,bx=center-bw/2,by=foot-6;rounded(bx,by,bw,13,palette.cream);rounded(bx+2,by+2,bw-4,9,palette.ink);if(ratio>0)rounded(bx+4,by+4,(bw-8)*ratio,5,enemy?palette.red:palette.olive);
    if(enemy&&u.armor>0)shield(x+cw*.84,foot-26);
    if(enemy&&u.slowUntil>battle.time)symbol(sprites.fx_school_slow,x+cw*.83,y+19,30);
    if(enemy&&u.child&&battle.time-u.born<.8)symbol(sprites.fx_coordinator_summon,center,y+20,42);
    if(motion&&damageFlashes.has(u)){ctx.strokeStyle=palette.red;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(center-23,y+12);ctx.lineTo(center-37,y+2);ctx.moveTo(center+23,y+13);ctx.lineTo(center+38,y+3);ctx.stroke();}if(enemy&&u.boost){ctx.strokeStyle=palette.olive;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(center,foot,cw*.46,13,0,0,Math.PI*2);ctx.stroke();}
    ctx.restore();
   }
   for(const u of battle.units){current.set(u,false);drawUnit(u,false);}
   for(const e of battle.enemies){current.set(e,true);drawUnit(e,true);}
   if(motion){for(const [u,enemy] of previous)if(!current.has(u))departures.push({u:{...u},enemy,until:battle.time+.25});departures=departures.filter(d=>d.until>battle.time);for(const d of departures){const a=(d.until-battle.time)/.25;drawUnit(d.u,d.enemy,a,.7+.3*a);}}
   previous=current;
   if(motion)for(const effect of battle.effects){const x=b.x+(effect.col+.5)*cw,y=b.y+(effect.row+.5)*ch,unit=battle.units.find(u=>u.row===effect.row&&u.col===effect.col);if(unit?.type==="school")symbol(sprites.fx_school_attack,x,y,50);else{ctx.strokeStyle=palette.red;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x+20,y-22);ctx.lineTo(x+43,y-12);ctx.moveTo(x+24,y);ctx.lineTo(x+51,y);ctx.stroke();}}
  };
 }
 return {create};
})();

