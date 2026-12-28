import {NEWS_SOURCES} from "./news-sources.mjs";
const labels={R:"共和党模拟框架",D:"民主党模拟框架"};
const focus={1:"事实选择与事件呈现",2:"责任归因与新闻框架",3:"政治议程与政策讨论"};
const escape=value=>String(value??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const link=(src,label)=>`<a href="${escape(src.url)}" target="_blank" rel="noopener noreferrer">${escape(label)}</a>`;
export function collectEdition(state,round,side,getCard){
 const faction=state.sides[side].faction;
 const entries=(state.log||[]).filter(x=>x.round===round&&x.actor===side&&x.op==="play");
 const records=entries.map(e=>({e,card:getCard(e.uid)})).filter(x=>x.card);
 const cards=records.map(x=>x.card);
 const topics=[...new Set(cards.flatMap(c=>c.topicTags||[]).filter(t=>t!=="通用"))];
 const refs=new Set(cards.flatMap(c=>c.sourceRefs||[]));
 const list=NEWS_SOURCES.filter(x=>x.act===round&&x.frame===faction).map(src=>({src,score:(refs.has(src.sourceId)?5:0)+src.topics.filter(t=>topics.includes(t)).length}));
 list.sort((a,b)=>b.score-a.score||a.src.sourceId.localeCompare(b.src.sourceId));
 const selected=list.filter(x=>x.score>0).map(x=>x.src.sourceId);
 const names=row=>cards.filter(c=>c.row===row).map(c=>c.name);
 const history=state.history.find(item=>item.round===round);
 const board=history?.board?.[side];
 const synergy=board?["media","platform"].flatMap(row=>(board[row]||[]).map(x=>({x,c:getCard(x.uid)}))).filter(({x,c})=>c&&x.points>c.base).map(({c})=>c.name):[];
 const skills=records.filter(({e})=>e.skill&&e.skill!=="normal"&&e.skill!=="material"&&e.skill!=="report").map(({card})=>card.name);
 const outcome=!history?"未结算":history.win==="draw"?"平局":history.win===side?"本幕获胜":"本幕失利";
 return {faction,list,selected,topics,refs:[...refs],names,synergy,skills,outcome,main:side==="player"?history?.main:history?.opponentMain};
}
function archive(edition){return `<section class="news-column" aria-label="${labels[edition.faction]}"><h3>${labels[edition.faction]}</h3>${edition.list.map(({src,score})=>`<article class="news-entry ${score?"news-matched":""}"><p class="news-meta">${escape(src.publisher)} · ${escape(src.publishedAt)} · ${escape(src.sourceType)}${score?' <span class="news-mark">本幕出牌关联</span>':""}</p><h4>${link(src,src.originalTitle)}</h4><p class="news-translation">${escape(src.translatedTitle)}</p><p>${escape(src.issue)}</p>${link(src,"查看原文 ↗")}</article>`).join("")}</section>`}
function analysis(edition,field){return `<div class="news-analysis-column"><h4>${labels[edition.faction]}</h4>${edition.list.map(({src,score})=>`<p class="${score?"news-evidence-match":""}">${link(src,src.publisher)}：${field==="discourseEvidence"?`<q lang="en">${escape(src.discourseEvidence.quote)}</q>。 ${escape(src.discourseEvidence.analysis)}`:escape(src[field])}</p>`).join("")}</div>`}
function feedback(edition,caseData,round){const groups=[["新闻信源","government"],["新闻采编","media"],["社会舆论","platform"]];const main=edition.main;const text=main&&edition.topics.length?`你方或对手本幕采用了与「${edition.topics.join("、")}」有关的材料或报道行动，可能使读者更关注这些议题；具体方向仍取决于信源和主稿。 ${edition.selected.length?"上方标出的档案为主题或来源关联，关联不表示实际采用了这篇文章。":"没有与本幕出牌匹配的已核实档案，以下仅为游戏模拟。"}`:"本幕没有形成明确主稿或专题议题，不能推断特定公众认知变化。";return `<section class="news-column"><h3>${labels[edition.faction]} · 游戏模拟</h3><p class="news-meta">${escape(edition.outcome)} · 仅为对局结果，不代表现实传播效果</p>${groups.map(([title,row])=>`<p><strong>${title}：</strong>${escape(edition.names(row).join("、")||"无")}</p>`).join("")}<p><strong>特殊技能：</strong>${escape(edition.skills.join("、")||"无")}</p><p><strong>结算时已生效的主题联动：</strong>${escape(edition.synergy.join("、")||"无或被其他效果抵消")}</p><p><strong>模拟反馈：</strong>${escape(text)}</p><details><summary>固定模拟报道案例（不等于本局实际报道）</summary><h4>${escape(caseData?.title)}</h4><p>${escape(caseData?.body)}</p><p>${escape(caseData?.meaning)}</p><p>${escape(caseData?.feedback)}</p>${(caseData?.notes||[]).map(note=>`<p class="news-meta">${escape(note)}</p>`).join("")}</details></section>`}
export function renderNewsEdition(state,round,getCard,cases){
 const editions=["R","D"].map(f=>collectEdition(state,round,state.sides.player.faction===f?"player":"opponent",getCard));
 return `<div class="news-special"><div class="news-masthead"><p>众声日报 · 现实资料专题特刊</p><h1>第 ${round} 幕 · ${focus[round]}</h1><p>资料截至 2026-12-22。两栏为方便比较的模拟框架，来源归类依据报道内容；不代表媒体隶属于政党或只有一种立场。</p></div><h2 class="news-section-heading">真实新闻档案</h2><div class="news-columns">${editions.map(archive).join("")}</div><h2 class="news-section-heading">新闻传播学分析</h2>${[["议程设置","agenda"],["新闻框架","frameAnalysis"],["话语分析","discourseEvidence"],["真实公共回应","publicResponse"]].map(([title,field])=>`<section class="news-analysis"><h3>${title}</h3><div class="news-columns">${editions.map(e=>analysis(e,field)).join("")}</div></section>`).join("")}<h2 class="news-section-heading">模拟公众认知反馈</h2><p class="news-boundary">模拟仅用于展示出牌选择可能产生的关注差异，不提供现实民调、支持率或效果估计。</p><div class="news-columns">${editions.map(e=>feedback(e,cases[round+e.faction],round)).join("")}</div></div>`
}
