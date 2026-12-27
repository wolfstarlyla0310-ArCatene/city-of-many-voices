(async()=>{let c=await ConfigStore.load();if(new URLSearchParams(location.search).has("test")){try{const d=JSON.parse(window.name);if(d&&!ConfigStore.validate(d).length)c=d;else c=ConfigStore.draft(c)}catch{c=ConfigStore.draft(c)}window.name="";}const root=document.querySelector("#screen");let unlocked=Number(localStorage.getItem("tower-unlocked")||0),battle,raf,selected,disposeBattle=()=>{};const test=new URLSearchParams(location.search).get("test");const bg=k=>c.assets[k]||"";const preferences=(()=>{try{return JSON.parse(localStorage.getItem("city-settings"))||{volume:c.theme.volume,motion:c.theme.motion};}catch{return {volume:c.theme.volume,motion:c.theme.motion};}})();
const menu=()=>{
 disposeBattle();cancelAnimationFrame(raf);
 CityMenu.render(root,{title:c["text.zh-CN"].title==="对外叙事手册"?"众声之城":c["text.zh-CN"].title,reduceMotion:!preferences.motion,actions:{
  start:()=>brief(Math.min(Math.max(0,unlocked),c.stages.length-1)),
  chapters,
  catalog:()=>doc("资料图鉴",'<div class="battle-catalog">'+Object.entries({...c.units,...c.enemies}).map(([id,v])=>'<article><img src="'+bg(id)+'" alt="'+v.name+'"><div><h2>'+v.name+'</h2><p>'+(c["text.zh-CN"].units[id]||c["text.zh-CN"].enemies[id])+'</p></div></article>').join("")+'</div>'),
  settings:()=>{
   doc("游戏设置",'<p><label>音量 <input id="settings-volume" type="range" min="0" max="100"></label> <output id="volume-value"></output></p><p><label><input id="settings-motion" type="checkbox"> 启用菜单动效</label></p>');
   const volume=root.querySelector("#settings-volume"),motion=root.querySelector("#settings-motion"),value=root.querySelector("#volume-value");
   volume.value=preferences.volume;motion.checked=preferences.motion;value.textContent=volume.value+"%";
   const save=()=>{preferences.volume=Number(volume.value);preferences.motion=motion.checked;value.textContent=volume.value+"%";try{localStorage.setItem("city-settings",JSON.stringify(preferences));}catch{}};
   volume.addEventListener("input",save);motion.addEventListener("change",save);
  }
 }});
};function doc(title,html){disposeBattle();cancelAnimationFrame(raf);root.innerHTML='<section class="document"><h1>'+title+'</h1>'+html+'<button id="back">返回</button></section>';root.querySelector("#back").onclick=menu;}function chapters(){doc("章节选择",'<div class="stages">'+c.stages.map((s,i)=>'<article><img src="'+bg(s.background)+'"><h2>'+s.name+'</h2><p>'+s.era+'</p><button data-stage="'+i+'" '+(i>unlocked?"disabled":"")+'>'+(i>unlocked?"未解锁":"进入简报")+'</button></article>').join("")+'</div>');root.querySelectorAll("[data-stage]").forEach(b=>b.onclick=()=>brief(+b.dataset.stage));}function brief(i){doc(c.stages[i].name,'<p>'+c["text.zh-CN"].briefs[i]+'</p><p>维护认知自主性，处理所有信息攻势。</p><button id="fight">开始战斗</button>');root.querySelector("#fight").onclick=()=>start(i);}
function start(i){disposeBattle();cancelAnimationFrame(raf);battle=new Battle(c,i);selected=null;root.innerHTML='<div class="arena" style="background-image:url('+bg(battle.s.background)+')"><canvas width="1920" height="1080"></canvas><div class="battle-ui"><div class="hud"><div id="stats" class="battle-status"></div><div class="battle-controls"><button id="pause">暂停</button><button id="speed" title="点击切换战斗倍速" aria-label="战斗倍速 1 倍">▶ 1×</button><button id="restart">重开</button><button id="leave">退出</button></div></div><div class="cards"></div></div></div>';const cv=root.querySelector("canvas"),ctx=cv.getContext("2d"),cards=root.querySelector(".cards"),stats=root.querySelector("#stats"),b=c.layout.board;const layout=(el,l)=>Object.assign(el.style,{left:l.x/19.2+"%",top:l.y/10.8+"%",width:l.width/19.2+"%",height:l.height/10.8+"%",opacity:l.opacity,fontSize:l.fontSize/19.2+"cqw",color:l.color});root.querySelector(".arena").style.containerType="inline-size";layout(cards,c.layout.cards);layout(root.querySelector(".hud"),c.layout.hud);
let hoverCell=null,drag=null;
const speedOptions=[1,1.5,2,3];
let speedIndex=0;
const speedButton=root.querySelector("#speed");
speedButton.onclick=()=>{
 speedIndex=(speedIndex+1)%speedOptions.length;
 const rate=speedOptions[speedIndex];
 speedButton.textContent="▶ "+rate+"×";
 speedButton.setAttribute("aria-label","战斗倍速 "+rate+" 倍");
 speedButton.classList.toggle("accelerated",rate!==1);
};
const inputLifetime=new AbortController();
const arena=cv.parentElement;
function clearDrag(){
 const previous=drag;
 drag=null;
 selected=null;
 hoverCell=null;
 if(previous){
  previous.ghost?.remove();
  if(previous.button.hasPointerCapture(previous.pointerId))previous.button.releasePointerCapture(previous.pointerId);
 }
}
disposeBattle=()=>{
 clearDrag();
 inputLifetime.abort();
 disposeBattle=()=>{};
};
window.addEventListener("blur",clearDrag,{signal:inputLifetime.signal});
document.addEventListener("visibilitychange",()=>{if(document.hidden)clearDrag();},{signal:inputLifetime.signal});
window.addEventListener("keydown",e=>{if(e.key==="Escape")clearDrag();},{signal:inputLifetime.signal});
function cellAt(clientX,clientY){
 const r=cv.getBoundingClientRect();
 const x=(clientX-r.left)*1920/r.width, y=(clientY-r.top)*1080/r.height;
 const row=Math.floor((y-b.y)/(b.height/5)),col=Math.floor((x-b.x)/(b.width/9));
 return row>=0&&row<5&&col>=0&&col<9?{row,col}:null;
}
function canPlace(type,cell){
 return cell&&battle.status==="playing"&&battle.resource>=c.units[type].cost&&(battle.cool[type]||0)<=battle.time&&!battle.units.some(u=>u.row===cell.row&&u.col===cell.col);
}
function place(type,cell){if(canPlace(type,cell)&&battle.deploy(type,cell.row,cell.col)){selected=null;return true;}return false;}
for(const type of battle.s.units){
 const unit=c.units[type],btn=document.createElement("button");
 btn.className="unit-card";btn.dataset.type=type;btn.type="button";
 btn.innerHTML='<span class="card-art"><img draggable="false" alt=""><span class="card-cooldown"></span></span><span class="card-info"><strong></strong><span class="card-cost"></span></span>';
 btn.querySelector("img").src=bg(type);btn.querySelector("img").alt=unit.name;
 btn.querySelector("strong").textContent=unit.name;btn.querySelector(".card-cost").textContent="◆ "+unit.cost;
 btn.setAttribute("aria-label",unit.name+"，部署费用 "+unit.cost);btn.title=unit.name+" · "+(c["text.zh-CN"].units[type]||"")+" · 费用 "+unit.cost;
 btn.onpointerdown=e=>{
  if(e.button!==0||btn.disabled||drag)return;
  e.preventDefault();btn.setPointerCapture(e.pointerId);
  drag={type,button:btn,pointerId:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
  selected=type;
 };
 btn.onpointermove=e=>{
  if(!drag||drag.type!==type||drag.pointerId!==e.pointerId)return;
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6){
   drag.moved=true;drag.ghost=document.createElement("img");drag.ghost.className="deployment-ghost";drag.ghost.src=bg(type);arena.append(drag.ghost);
  }
  if(drag.moved){drag.ghost.style.left=e.clientX+"px";drag.ghost.style.top=e.clientY+"px";hoverCell=cellAt(e.clientX,e.clientY);}
 };
 const finish=(e,cancel=false)=>{
  if(!drag||drag.type!==type||drag.pointerId!==e.pointerId)return;
  if(drag.moved&&!cancel)place(type,cellAt(e.clientX,e.clientY));
  if(drag.moved||cancel){clearDrag();return;} drag=null;hoverCell=null;
 };
 btn.onpointerup=e=>finish(e);btn.onpointercancel=e=>finish(e,true);btn.onlostpointercapture=e=>finish(e,true);
 btn.onclick=e=>{if(e.detail===0)selected=selected===type?null:type;};
 cards.append(btn);
}
cv.onpointermove=e=>{hoverCell=cellAt(e.clientX,e.clientY);const cell=hoverCell;if(!cell||selected){cv.title="";return;}const unit=battle.units.find(u=>u.row===cell.row&&u.col===cell.col)||battle.enemies.find(u=>u.row===cell.row&&Math.floor(u.x)===cell.col);if(!unit){cv.title="";return;}const spec=c.units[unit.type]||c.enemies[unit.type];cv.title=spec.name+" · 生命 "+Math.ceil(unit.hp)+(unit.armor>0?" · 护甲 "+Math.ceil(unit.armor):"");};
cv.onpointerleave=()=>{hoverCell=null;cv.title="";};
cv.onclick=e=>{if(selected)place(selected,cellAt(e.clientX,e.clientY));};root.querySelector("#pause").onclick=e=>{clearDrag();battle.status=battle.status==="paused"?"playing":"paused";e.target.textContent=battle.status==="paused"?"继续":"暂停";};root.querySelector("#restart").onclick=()=>start(i);root.querySelector("#leave").onclick=()=>{clearDrag();if(confirm("退出本关？"))menu()};const sprites={};for(const [k,v] of Object.entries(c.assets)){const im=new Image();im.src=v;sprites[k]=im;}const visual=BattleVisual.create(ctx,c,sprites);let last=performance.now(),acc=0;function draw(){visual(battle,b,selected,hoverCell,canPlace,preferences.motion);
stats.innerHTML='<span>社会资源 <b>'+Math.floor(battle.resource)+'</b></span><span>认知自主性 <b>'+battle.autonomy+'</b></span><span>波次 <b>'+battle.wave+'/'+battle.s.waveCount+'</b></span><span>'+Math.floor(battle.time)+' 秒</span>';for(const btn of cards.children){const u=c.units[btn.dataset.type];const remaining=Math.max(0,(battle.cool[btn.dataset.type]||0)-battle.time);btn.disabled=(battle.status!=="playing"||battle.resource<u.cost||remaining>0)&&drag?.type!==btn.dataset.type;const overlay=btn.querySelector(".card-cooldown");overlay.textContent=remaining>0?Math.ceil(remaining)+"s":"";overlay.style.setProperty("--remaining",Math.min(100,remaining/u.cooldown*100)+"%");btn.classList.toggle("active",selected===btn.dataset.type);}}function loop(now){const elapsed=Math.min(.2,Math.max(0,(now-last)/1000));last=now;if(battle.status==="playing"){acc+=elapsed*speedOptions[speedIndex];while(acc>=.05&&battle.status==="playing"){battle.tick(.05);acc-=.05;}}draw();if(["win","loss"].includes(battle.status)){if(battle.status==="win"&&test===null){unlocked=Math.max(unlocked,i+1);localStorage.setItem("tower-unlocked",unlocked);}doc(battle.status==="win"?"防御成功":"认知失守",'<p>剩余认知自主性 '+battle.autonomy+'</p><p>'+c["text.zh-CN"].theory[i]+'</p><button id="retry">重试</button>'+ (i<2&&battle.status==="win"?'<button id="next">下一关</button>':""));root.querySelector("#retry").onclick=()=>start(i);if(root.querySelector("#next"))root.querySelector("#next").onclick=()=>brief(i+1);return;}raf=requestAnimationFrame(loop);}raf=requestAnimationFrame(loop);}
if(test!==null)start(Math.max(0,Math.min(2,Number(test)||0)));else menu();})();










