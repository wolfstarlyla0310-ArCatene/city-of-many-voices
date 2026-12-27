(function(g){
function schedule(stage,waveConfig){
 let seed=waveConfig.seed;
 const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 const events=[];
 let routes=[],previousRow=-1;
 function nextRoute(){
  if(!routes.length){
   routes=[0,1,2,3,4];
   for(let i=routes.length-1;i>0;i--){
    const j=Math.floor(rand()*(i+1));
    [routes[i],routes[j]]=[routes[j],routes[i]];
   }
   if(routes[0]===previousRow)[routes[0],routes[1]]=[routes[1],routes[0]];
  }
  previousRow=routes.shift();
  return previousRow;
 }
 const totalWeight=stage.weights.reduce((a,b)=>a+b,0);
 waveConfig.groups.forEach((group,i)=>{
  for(let j=0;j<group.count;j++){
   let n=rand()*totalWeight,k=0;
   while(k<stage.weights.length-1&&(n-=stage.weights[k])>=0)k++;
   events.push({
    time:group.time+j*group.spacing,
    type:group.enemy==="weighted"?stage.enemies[k]:group.enemy,
    row:group.route==="random"?nextRoute():Number(group.route),
    wave:i+1
   });
  }
 });
 events.sort((a,b)=>a.time-b.time);
 for(const type of stage.enemies){
  if(!events.some(e=>e.type===type)){
   const replacement=events.find(e=>events.filter(x=>x.type===e.type).length>1);
   if(replacement)replacement.type=type;
  }
 }
 return events;
}class Battle{
 constructor(c,stage){this.c=c;this.s=c.stages[stage];this.events=schedule(this.s,c.waves.find(w=>w.stage===this.s.id));this.index=0;this.time=0;this.resource=this.s.resource;this.autonomy=this.s.autonomy;this.units=[];this.enemies=[];this.cool={};this.income=this.s.interval;this.status="playing";this.log=[];this.effects=[];this.wave=0;}
 deploy(type,row,col){const v=this.c.units[type];if(this.status!=="playing"||!v||!this.s.units.includes(type)||!Number.isInteger(row)||!Number.isInteger(col)||row<0||row>=5||col<0||col>=9||this.units.some(u=>u.row===row&&u.col===col)||this.resource<v.cost||(this.cool[type]||0)>this.time)return false;this.resource-=v.cost;this.cool[type]=this.time+v.cooldown;this.log.push([this.time,"deploy",type,row,col]);if(type==="president"){for(const e of this.enemies)if(Math.abs(e.row-row)<=v.rows&&Math.abs(e.x-col)<=v.range)this.hit(e,v.damage);this.effects.push({row,col,kind:"response",until:this.time+.6});}else this.units.push({type,row,col,hp:v.hp,next:this.time+(type==="library"?v.first:0)});return true;}
 spawn(type,row,x=9.2,child=false){const v=this.c.enemies[type];const i=this.s.id-1;const hp=Array.isArray(v.hp)?v.hp[i]:v.hp;this.enemies.push({type,row,x,hp:child?v.childHp:hp,armor:child?0:(v.armor[i]||0),born:this.time,slowUntil:0,child,summoned:false});}
 hit(e,n,bypass=false){if(bypass){e.hp=0;return;}const a=Math.min(e.armor,n);e.armor-=a;e.hp-=n-a;}
 tick(dt){if(this.status!=="playing")return;this.time+=dt;while(this.income<=this.time){this.resource+=this.s.income;this.income+=this.s.interval;}while(this.index<this.events.length&&this.events[this.index].time<=this.time){const e=this.events[this.index++];this.wave=e.wave;this.spawn(e.type,e.row);}
 for(const u of this.units){const v=this.c.units[u.type];if(u.next>this.time)continue;if(u.type==="library"){this.resource+=v.resource;u.next+=v.interval;continue;}const targets=this.enemies.filter(e=>e.hp>0&&e.row===u.row&&e.x>=u.col-.1).sort((a,b)=>a.x-b.x);let e=targets[0];if(u.type==="government")e=targets.find(e=>e.type==="agent"&&e.x-u.col<=v.agentRange)||targets.find(e=>e.x-u.col<=v.range);if(!e)continue;this.hit(e,v.damage||0,u.type==="government");if(u.type==="school"){e.slowUntil=this.time+v.duration;e.slow=v.slow;}u.next=this.time+v.interval;this.effects.push({row:u.row,col:u.col,kind:"hit",until:this.time+.25});}
 this.enemies=this.enemies.filter(e=>e.hp>0);const spawned=[];for(const e of this.enemies){const v=this.c.enemies[e.type],slow=e.slowUntil>this.time?e.slow:1;const platform=this.enemies.find(p=>p!==e&&p.type==="algorithm"&&p.hp>0&&Math.abs(p.row-e.row)<=this.c.enemies.algorithm.rows&&Math.abs(p.x-e.x)<=this.c.enemies.algorithm.range);e.boost=!!platform;const block=this.units.find(u=>u.hp>0&&u.row===e.row&&e.x>=u.col-.15&&e.x<=u.col+.45);if(block)block.hp-=v.damage*slow*(platform?1+this.c.enemies.algorithm.damageBoost:1)*dt;else e.x-=slow*(platform?1+this.c.enemies.algorithm.speedBoost:1)*dt/v.speed;if(e.type==="coordinator"&&!e.child&&!e.summoned&&this.time-e.born>=v.summonTime&&slow===1&&e.x>=0&&e.x+.35<=9.5){e.summoned=true;spawned.push(e);}if(e.x<-.5){this.autonomy-=e.child?v.childBreach:v.breach;e.hp=0;this.log.push([this.time,"breach",e.type]);}}
 for(const e of spawned)if(e.hp>0)this.spawn(e.type,e.row,e.x+.35,true);this.units=this.units.filter(u=>u.hp>0);this.enemies=this.enemies.filter(e=>e.hp>0);this.effects=this.effects.filter(e=>e.until>this.time);if(this.autonomy<=0){this.autonomy=0;this.status="loss";}else if(this.index===this.events.length&&!this.enemies.length)this.status="win";}
}
g.Battle=Battle;g.schedule=schedule;
})(typeof window!=="undefined"?window:globalThis);

