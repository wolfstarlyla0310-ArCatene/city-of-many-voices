import fs from 'node:fs';
import assert from 'node:assert/strict';
import {NEWS_SOURCES} from './config/news-sources.mjs';
import {collectEdition,renderNewsEdition} from './config/news-edition.mjs';
import {REPORT_CASES,EPILOGUE} from './config/v5-narrative.mjs';
const app=fs.readFileSync(new URL('./assets/slg-v2-C88npwLR.js',import.meta.url),'utf8');
const prefix=app.slice(app.indexOf('const Ve='),app.indexOf('const k=document.querySelector'));
const run=new Function('renderNewsEdition','collectEdition','REPORT_CASES','NEWS_SOURCES','assert','fs',prefix+`
assert.equal(NEWS_SOURCES.length,12);
assert.equal(new Set(NEWS_SOURCES.map(x=>x.sourceId)).size,12);
for(let round=1;round<=3;round++)for(const frame of ['R','D'])assert.equal(NEWS_SOURCES.filter(x=>x.act===round&&x.frame===frame).length,2);
assert(NEWS_SOURCES.every(x=>x.publishedAt<='2026-12-22'&&x.url.startsWith('https://')&&x.discourseEvidence.quote));
for(let seed=1;seed<=20;seed++){
 const state=Et(seed,false,seed%2?'R':'D');
 for(let round=1;round<=3;round++){
  Lt(state);if(state.phase==='redraw')it(state,[]);if(state.phase==='refill')Yt(state);
  let steps=0;
  while(state.phase==='action'){assert(++steps<100);Vt(state,state.active);}
  const entry=state.history.at(-1);if(entry.candidates.length>1&&!entry.main)entry.main=entry.candidates[0];
  assert.equal(entry.round,round);assert.equal(entry.scores[0],W(state,'player'));assert.equal(entry.scores[1],W(state,'opponent'));assert(_(state));
  const before=JSON.stringify(state);
  const markup=renderNewsEdition(state,round,S,REPORT_CASES);
  assert.equal(JSON.stringify(state),before);
  assert.equal((markup.match(/class="news-entry /g)||[]).length,4);
  assert(markup.includes('真实公共回应')&&markup.includes('模拟公众认知反馈'));
  for(const side of O){const d=collectEdition(state,round,side,S);assert.equal(d.list.length,2);assert(d.list.every(({src})=>src.frame===state.sides[side].faction));}
  if(seed===1){const title='第 '+round+' 幕结算';const head='<div class="news-result"><strong>'+ (entry.win==='draw'?'本局平局':entry.win==='player'?'本局胜利':'本局失败')+'</strong><span>'+entry.scores.join(' : ')+' · 本幕胜点 '+entry.points.join(' : ')+'</span></div>';
   fs.writeFileSync('preview-'+round+'.html','<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="assets/slg-v2-JVcNid3l.css"><body><main id="screen"><section class="v42-shell"><header class="v42-header"><strong>众声之城 V5.0</strong><span>'+title+'</span></header><main class="v42-document v50-report-document news-scroll">'+head+markup+'<div class="v42-actions"><button class="v42-button primary">进入下一幕</button></div></main></section></main></body></html>');}
  state.stories.push(...Qt(state));state.phase='story';It(state);
 }
 assert.equal(state.phase,'ending');assert.equal(state.stories.length,6);assert(_(state));
 if(seed===1){const markup=renderNewsEdition(state,3,S,REPORT_CASES);fs.writeFileSync('preview-final.html','<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="assets/slg-v2-JVcNid3l.css"><body><main id="screen"><section class="v42-shell"><header class="v42-header"><strong>众声之城 V5.0</strong><span>最终报道回顾</span></header><main class="v42-document v50-report-document news-scroll"><p class="news-result">最终胜点 '+state.sides.player.points+' : '+state.sides.opponent.points+'</p>'+markup+'<div class="v42-pagination"><button class="v42-button">上一幕</button><span>第 3 / 3 幕</span><button class="v42-button primary">进入尾声</button></div></main></section></main></body></html>');}
}
console.log('PASS: 20 seeded games, 60 rounds; 12 sources / 6 matching groups; state remains unchanged by render, scores & card conservation validated.');
`);
run(renderNewsEdition,collectEdition,REPORT_CASES,NEWS_SOURCES,assert,fs);
