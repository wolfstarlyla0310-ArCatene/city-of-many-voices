const $ = id => document.getElementById(id);
const game = $("game");
const cover = $("home");
const overlay = $("overlay");
const transition = $("game-transition");
const media = matchMedia("(prefers-reduced-motion: reduce)");
const key = "handbook-story-v1";
let story = window.HANDBOOK_STORY;
const screens = ["prologue","closed","date","return","intro","memory","book","meeting","decision","after","final","summary","theory","ending"];
const fresh = () => ({ screen: "prologue", chapter: 0, meeting: 0, line: 0, page: 0, picks: {}, seen: [] });
let saved = {};
try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
let progress = saved.progress;
let state = fresh();
const settings = { speed: 22, reduce: false, volume: 64, ...saved.settings };
let active = false;
let busy = false;
let typeTimer;
let activeLine = "";
let stopNarrative;
let paused = false;
let previousFocus;
let pending;

function persist() {
  if (active) progress = state;
  try { localStorage.setItem(key, JSON.stringify({ progress, settings })); } catch {}
}
const safe = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const asset = name => "assets/story/" + encodeURIComponent(name) + ".png";
const art = (name, cls = "scene-art") => `<img class="${cls}" src="${asset(name)}" alt="" draggable="false">`;
const button = (action, label, cls = "ink-button", disabled = false) => `<button class="${cls}" data-action="${action}" ${disabled ? "disabled" : ""}>${label}</button>`;
const chapter = () => story.chapters[state.chapter];
const currentMeeting = () => chapter().meetings[state.meeting];
const reduced = () => settings.reduce || media.matches;
const paragraphs = rows => rows.map(text => `<p>${safe(text)}</p>`).join("");
const heading = (eyebrow, title) => `<p class="game-eyebrow">${safe(eyebrow)}</p><h1 tabindex="-1" data-focus>${safe(title)}</h1>`;
const label = () => state.screen === "ending" ? "尾声" :
  ["prologue","closed","date","return"].includes(state.screen) ? "序章 · 教室" : `${chapter().year} · ${chapter().title}`;

function hud() {
  return `<header class="game-hud"><span class="chapter-label">${safe(label())}</span><div>${button("history","记录","hud-link")} ${button("pause","设置","hud-link")}</div></header>`;
}
function scene(markup, variant = "") {
  const isMeeting = variant.split(" ").includes("meeting");
  const header = isMeeting
    ? `<header class="game-hud meeting-hud"><span class="chapter-label">${safe(["第一章","第二章","第三章"][state.chapter])} · ${safe(chapter().year)}</span><div>
      ${button("history","历史记录","hud-link")}${button("source:" + state.chapter,"史实资料","hud-link")}${button("pause","设置","hud-link")}
    </div></header>`
    : hud();
  return `<div class="game-viewport ${variant}">${header}${markup}</div>`;
}
function sourceLabel(index = state.chapter) {
  return button("source:" + index, "史实资料", "margin-link");
}

function scrollScene(bg, title, rows, action, actionLabel, character = false, source = false) {
  const profile = narrativeProfiles[source ? chapter().id : state.screen] ?? genericNarrative(rows.length,label());
  return narrativeMarkup(profile,{bg,title,rows,action,actionLabel,character,source});
}
function sceneBookClosed() {
  return scene(`<div class="book-stage">${art("closed")}${art("aged","open-reveal")}
    <h1 class="sr-only" tabindex="-1" data-focus>桌上的笔记本</h1>
    ${button("open","<span>打开笔记本</span>","open-book")}</div>`);
}
function blank(data, action) {
  return `<form class="blank-form" data-blank="${action}"><fieldset><legend>${safe(data.lead)} <output>${safe(data.values[state.picks[data.id]] || "＿＿＿＿")}</output></legend>
    ${data.values.map((value, index) => `<label><input name="pick" type="radio" value="${index}" ${state.picks[data.id] === index ? "checked" : ""}> ${safe(value)}</label>`).join("")}
    <button class="ink-button" type="submit" disabled>写入笔记</button><p class="form-feedback" role="status"></p></fieldset></form>`;
}
function book(paper, left, right, { prev = false, next = false, nums = ["01","02"], variant = "" } = {}) {
  return scene(`<div class="book-stage book-reader">${art(paper)}
    <article class="book-page book-left">${left}<span class="folio">${nums[0]}</span></article>
    <article class="book-page book-right">${right}<span class="folio">${nums[1]}</span></article>
    ${prev ? button("book-prev", "〈<span class='sr-only'>上一跨页</span>", "page-corner page-prev") : ""}
    ${next ? button("book-next", "〉<span class='sr-only'>下一跨页</span>", "page-corner page-next") : ""}
    <div class="turn-leaf" aria-hidden="true"></div></div>`, `book-view ${variant}`);
}
function bookDate() {
  return book("aged", heading("序章","拾到的笔记") + paragraphs(story.prologue.segments.slice(1,3)),
    `<h2>门罗宣言</h2>${paragraphs([story.prologue.date.prompt])}${blank(story.prologue.date,"date")}`);
}
function bookIntro() {
  const c = chapter();
  const needsBlank = state.chapter === 2 && state.picks.algorithm === undefined;
  return book(c.paper, heading(`第${"一二三"[state.chapter]}章 · ${c.year}`,c.title) + `<img class="book-illustration" src="${asset(c.background)}" alt="本章的历史回忆场景">`,
    `<h2>历史回忆</h2>${needsBlank ? blank(story.introBlank,"algorithm") : paragraphs([c.memory[0]]) + (state.chapter === 2 ? `<p class="ink-note">${safe(story.introBlank.lead + story.introBlank.values[state.picks.algorithm])}</p>` : "") + button("memory","进入回忆","margin-link")}`,
    {next: !needsBlank});
}
function bookChapter() {
  const c = chapter();
  const completed = c.meetings.every(m => state.picks[m.id] !== undefined);
  return book(c.paper,
    heading(c.year,c.title) + `<img class="book-illustration" src="${asset(c.background)}" alt="本章的历史回忆场景">` + (state.chapter === 0 ? button("source-slip","史实资料 ↗","margin-link") : sourceLabel()),
    `<h2>缺失的记录</h2><div class="fog-list">${c.meetings.map((meeting, i) => {
      const pick = state.picks[meeting.id];
      return pick === undefined
        ? button("meeting:" + i, `<span>${safe(meeting.title)}</span><small>调查墨迹</small>`, "fog-hotspot", c.meetings.slice(0,i).some(m => state.picks[m.id] === undefined))
        : `<p class="restored"><strong>${safe(meeting.title)}</strong><span>${safe(meeting.paths?.[pick]?.rewrite ?? meeting.options[pick])}</span></p>`;
    }).join("")}</div>${completed ? button("book-next","前往最终抉择","margin-link") : ""}`,
    {prev:true,next:completed,nums:["03","04"]});
}
function speakerName(speaker) { return "官员 " + String(speaker).toLowerCase(); }
const meetingPath = () => currentMeeting().paths?.[state.picks[currentMeeting().id]];
const followup = () => meetingPath()?.after ?? currentMeeting().after ?? [];
function destination(data, pick, fallback) {
  const next = data.paths?.[pick]?.next;
  return screens.includes(next) ? next : fallback;
}
function meetingScene(after = false) {
  const chapterData = chapter();
  const meeting = currentMeeting();
  const era = meeting.portraits ?? state.chapter + 1;
  const cast = meeting.cast ?? ["A","B","C"].map(speaker => ({speaker,asset:"official" + era + speaker}));
  const line = after ? (followup()[state.line] || { speaker:"", text:meeting.options[state.picks[meeting.id]] }) : meeting.dialogue[state.line];
  activeLine = line.text;
  const logId = after ? meeting.id + "-after" : meeting.id;
  if (line.speaker && !state.seen.some(row => row.id === logId && row.line === state.line)) {
    state.seen.push({ id: logId, line: state.line, speaker: speakerName(line.speaker), text:line.text });
  }
  return scene(`${art(meeting.hall || chapterData.hall)}
    <h1 class="sr-only" tabindex="-1" data-focus>${safe(meeting.title)}</h1>
    <div class="cast" style="--cast-count:${cast.length}">${cast.map(character =>
      art(character.speaker === line.speaker ? line.portrait ?? character.asset : character.asset,
        "portrait" + (character.speaker === line.speaker ? " speaking" : ""))).join("")}</div>
    <section class="dialogue-box"><h2>${safe(line.speaker ? speakerName(line.speaker) : "手册记录")}</h2>
    <p id="dialogue-line" aria-hidden="true"></p><p class="sr-only">${safe(activeLine)}</p>
    ${button("advance",'继续 » <span aria-hidden="true">◆</span>',"advance")}</section>`, state.line > 0 ? "meeting is-line-change" : "meeting");
}
function documentScene(title, content, cls = "") {
  return scene(`${art(chapter().paper)}<article class="document ${cls}">${heading(label(),title)}${content}</article>`, "document-view");
}
function decisionScene(final = false) {
  const decision = final ? chapter().final : currentMeeting();
  if (!final) {
    const c = chapter();
    return scene(`<article class="decision-memo"><aside class="memo-topic">
      <div class="memo-title"><p>${safe(["第一章","第二章","第三章"][state.chapter])} · ${safe(c.year)}</p>
      <h1 tabindex="-1" data-focus>独立决策</h1>
      <h2>${safe(decision.title)}</h2></div>
      <img src="${asset(c.background)}" alt="" draggable="false">
    </aside><form class="choice-form memo-form" data-decision="meeting">
      <p class="memo-event">事件 <span aria-hidden="true">｜</span> ${safe(c.title)}</p>
      <p class="memo-context">${safe(decision.dialogue.at(-1).text)}</p>
      <fieldset><legend>请选择一项</legend>${decision.options.map((text, i) => `<label><input type="radio" name="pick" value="${i}"><span>${safe(text)}</span></label>`).join("")}</fieldset>
      <output class="sr-only" aria-live="polite">待填写</output>
      <button type="submit" class="memo-confirm" disabled>确认选择 →</button>
    </form></article>`, "memo-view");
  }
  const c = chapter();
  return book(c.paper, heading(label(),c.title) + paragraphs(decision.context),
    `<p class="overline">最终抉择</p><h2>${safe(decision.title)}</h2>
    <form class="choice-form final-options" data-decision="final">
      <fieldset><legend class="sr-only">选择表述</legend>${decision.options.map((text, i) => `<label><input type="radio" name="pick" value="${i}"><span>${safe(text)}</span></label>`).join("")}</fieldset>
      <output class="sr-only" aria-live="polite">待填写</output>
      <button type="submit" class="ink-button" disabled>确认选择 →</button>
    </form>`, {variant:"final-book-view",nums:["",""]});
}
function summaryScene() {
  const c = chapter();
  const overview = state.page === c.summaryPages - 1;
  const entries = [...c.meetings,c.final];
  return documentScene(overview ? "章节结算" : "核心决策与史实",
    `<div class="editorial-grid"><div><img class="summary-plate" src="${asset(c.background)}" alt="本章历史回忆场景">${sourceLabel()}</div><section><h2>${overview ? "你的改写记录" : "史实资料"}</h2>${overview ? `<ul class="summary-choices">${entries.map(entry => `<li><strong>${safe(entry.title)}</strong><span>${safe(entry.options[state.picks[entry.id]])}</span></li>`).join("")}</ul>` : `<p>${safe(story.sources[state.chapter].body)}</p>`}</section></div>
    ${button("summary-next",overview ? "阅读马新观联系 →" : "查看本章总览 →")}`, "summary-report");
}
function theoryScene() {
  const c = chapter();
  const total = c.theory.length;
  const questionHeading = c.theory[0].length < 40 && /[？?]$/.test(c.theory[0]);
  const title = questionHeading ? c.theory[0] : c.title;
  const chapterLabel = ["第一章","第二章","第三章"][state.chapter];
  return scene(`${art(c.paper)}<article class="theory-editorial">
    <header class="theory-heading"><p>${safe(chapterLabel)} · 马克思主义新闻观</p>
    <div class="theory-docket">理论联系</div><h1 tabindex="-1" data-focus>${safe(title)}</h1></header>
    <div class="theory-body">${state.page || !questionHeading ? paragraphs([c.theory[state.page]]) : ""}</div>
    <footer class="theory-footer"><span>${String(state.page + 1).padStart(2,"0")} / ${total}</span><div>
    ${state.page > 0 ? button("theory-prev","上一张","margin-link") : ""}
    ${button("theory-next",state.page < total-1 ? "下一张 →" : state.chapter < story.chapters.length-1 ? "进入下一章 →" : "回到教室 →","theory-action")}
    </div></footer></article>`, "theory-view");
}
const renderers = {
  prologue: () => scrollScene("classroom","教室里的问题",story.prologue.segments,"closed","查看桌上的笔记 →",true),
  closed: sceneBookClosed,
  date: bookDate,
  return: () => scrollScene("classroom","又是一周",story.prologue.return,"intro","继续整理笔记 →",true),
  intro: bookIntro,
  memory: () => scrollScene(chapter().background,chapter().title,chapter().memory,"book","返回笔记本 →",false,true),
  book: bookChapter,
  meeting: () => meetingScene(),
  decision: () => decisionScene(),
  after: () => meetingScene(true),
  final: () => decisionScene(true),
  summary: summaryScene,
  theory: theoryScene,
  ending: () => scrollScene("classroom","回到教室",story.ending,"menu","返回主菜单 →",true)
};

function render(focus = true) {
  clearInterval(typeTimer);
  stopNarrative?.();
  stopNarrative = undefined;
  cover.hidden = active;
  game.hidden = !active;
  document.body.classList.toggle("in-game",active);
  $("resume").disabled = !progress;
  $("resume-note").textContent = progress ? "已有书签" : "尚无书签";
  if (!active) {
    game.replaceChildren();
    if (focus) $("cover-title").focus();
    return;
  }
  game.innerHTML = renderers[state.screen]();
  window.scrollTo(0,0);
  persist();
  if (focus) game.querySelector("[data-focus]")?.focus({ preventScroll:true });
  const reading = game.querySelector(".directed-reading");
  if (reading) stopNarrative = mountNarrative(reading,reduced);
  if (["meeting","after"].includes(state.screen)) typeLine();
}
function typeLine() {
  const target = $("dialogue-line");
  const letters = [...activeLine];
  let count = 0;
  if (reduced() || settings.speed === 0) { target.textContent = activeLine; return; }
  typeTimer = setInterval(() => {
    if (overlay.open) return;
    target.textContent = letters.slice(0, ++count).join("");
    if (count === letters.length) clearInterval(typeTimer);
  }, settings.speed);
}
function advance() {
  const displayed = $("dialogue-line");
  if (displayed.textContent !== activeLine) {
    clearInterval(typeTimer);
    displayed.textContent = activeLine;
    return;
  }
  if (state.screen === "after") {
    if (state.line + 1 < followup().length) go("after",{line:state.line+1});
    else go(destination(currentMeeting(),state.picks[currentMeeting().id],"book"),{line:0}, "ink");
  } else if (state.line + 1 < currentMeeting().dialogue.length) {
    go("meeting",{line:state.line+1});
  } else go("decision",{}, "paper");
}
function returnToBook() {
  if (reduced() || !document.startViewTransition) {
    go("book",{},"paper");
    return;
  }
  game.querySelector(".reading-book")?.classList.add("is-handoff");
  busy = true;
  const handoff = document.startViewTransition(() => go("book"));
  handoff.finished.finally(() => { busy = false; }).catch(() => {});
}
function go(screen, extra = {}, effect = "") {
  state = { ...state,screen,...extra };
  render();
  if (effect && !reduced()) {
    transition.hidden = false;
    transition.className = "game-transition " + effect;
  }
}
transition.addEventListener("animationend", () => { transition.hidden = true; transition.className = "game-transition"; });

function turn(screen, effect = "turn-next") {
  if (busy) return;
  if (reduced()) { go(screen); return; }
  const stage = game.querySelector(".book-stage");
  busy = true;
  state = { ...state,screen };
  persist();
  stage.classList.add(effect);
  pending = setTimeout(() => {
    if (active) go(screen);
    busy = false;
  }, effect === "open-stage" ? 1000 : 550);
}
function mainMenu() {
  persist();
  clearTimeout(pending);
  active = false;
  busy = false;
  if (location.hash !== "#home") history.replaceState(null,"","#home");
  render();
}
function start(resume = false) {
  if (active) return;
  if (overlay.open) overlay.close();
  active = true;
  state = resume && progress && screens.includes(progress.screen) ? progress : fresh();
  history.replaceState(null,"","#read");
  render();
  if (!reduced()) { transition.hidden = false; transition.className = "game-transition paper"; }
}
function modal(title, body) {
  if (!overlay.open) previousFocus = document.activeElement;
  overlay.classList.remove("history-archive","settings-archive","source-slip-dialog","source-reader");
  overlay.style.removeProperty("--archive-hall");
  overlay.innerHTML = `<form method="dialog"><button class="text-button close" aria-label="关闭">×</button></form><h2 id="overlay-title">${safe(title)}</h2>${body}`;
  if (!overlay.open) overlay.showModal();
}
overlay.addEventListener("close", () => { if (previousFocus?.isConnected) previousFocus.focus(); });
function settingsDialog() {
  previousFocus = document.activeElement;
  overlay.classList.remove("history-archive","source-slip-dialog","source-reader");
  overlay.classList.add("settings-archive");
  const selected = (group,value,label,current) => `<label><input type="radio" name="${group}" value="${value}" ${value === current ? "checked" : ""}><span>${label}</span></label>`;
  const volume = Number.isFinite(settings.volume) ? Math.max(0,Math.min(100,settings.volume)) : 64;
  overlay.innerHTML = `<article class="settings-sheet">
    <header><h2 id="overlay-title">设置</h2><figure><img src="assets/archive/settings-school.jpg" alt=""></figure></header>
    <div class="settings-row"><label for="settings-volume">音量</label><input id="settings-volume" type="range" min="0" max="100" value="${volume}" style="--volume:${volume}%"></div>
    <fieldset class="settings-row"><legend>文字速度</legend><div class="settings-options">${[[42,"慢"],[22,"常规"],[12,"快"],[0,"立即"]].map(([v,l])=>selected("settings-speed",v,l,settings.speed)).join("")}</div></fieldset>
    <fieldset class="settings-row"><legend>动效</legend><div class="settings-options">${selected("settings-motion",0,"开启",Number(settings.reduce))}${selected("settings-motion",1,"减弱",Number(settings.reduce))}</div></fieldset>
    <footer>${active ? button("menu","返回主菜单","settings-menu") : ""}<form method="dialog"><button class="settings-back" autofocus>返回</button></form></footer>
  </article>`;
  if (!overlay.open) overlay.showModal();
}
function sourcesDialog(index) {
  const item = story.sources[index];
  const source = (entry, showHeading = true) => `<article class="source-entry">${showHeading ? `<h3>${safe(entry.title)}</h3>` : ""}<p>${safe(entry.body)}</p>${entry.url?.startsWith("https://") ? `<a href="${safe(entry.url)}" target="_blank" rel="noopener">查看${entry.linkLabel === "背景资料" ? "背景资料" : "原始来源"} ↗</a>` : ""}</article>`;
  if (!item) {
    modal("资料来源", `<p>剧情节选自项目文案，美术使用项目提供的场景及人物立绘。演示中的改写记录属于游戏情境。</p>${story.sources.map(entry => source(entry)).join("")}`);
    return;
  }
  if (!overlay.open) previousFocus = document.activeElement;
  overlay.classList.remove("history-archive","settings-archive","source-slip-dialog");
  overlay.classList.add("source-reader");
  const c = story.chapters[index];
  overlay.innerHTML = `<div class="source-reader-stage">
    <aside class="source-reader-index">${art(c.background,"source-index-image")}<h2>史实资料</h2><nav aria-label="资料目录">
      ${story.sources.map((entry,j)=>`<button data-action="source:${j}" ${j===index?'aria-current="true"':""}>${safe(entry.title)}</button>`).join("")}</nav></aside>
    <article class="source-reader-paper"><p>史实资料 · No. ${String(index+1).padStart(3,"0")}</p>
    <h2 id="overlay-title">${safe(item.title)}</h2>${art(c.background,"source-reader-print")}${source(item,false)}
    <form method="dialog"><button autofocus>← 返回阅读</button></form></article></div>`;
  if (!overlay.open) overlay.showModal();
  else overlay.querySelector("[autofocus]")?.focus();
}
function archiveDialog() {
  modal("档案与时间线", `<div class="archive-timeline">${story.chapters.map((c,i) => `<article>
    ${art(c.background,"timeline-image")}<div><h3>${safe(c.year)} · ${safe(c.title)}</h3><p>${safe(story.sources[i].body)}</p>
    ${button("source:"+i,"查看史实 →","margin-link")}</div></article>`).join("")}</div>`);
  overlay.classList.add("source-reader");
}
function sourceSlipDialog() {
  previousFocus = document.activeElement;
  overlay.classList.remove("history-archive","settings-archive","source-reader");
  overlay.classList.add("source-slip-dialog");
  overlay.innerHTML = `<div class="source-slip-book">
    <article class="source-slip-left"><p>第一章 · 门罗宣言</p><h2 id="overlay-title">史实资料</h2>
    <p>你在笔记中发现了一张<br>关于门罗宣言的资料纸条，<br>上面似乎记载着当时的关键信息。</p></article>
    <div class="source-slip-right">
    ${button("source:0",'<span class="slip-label">门罗宣言 · 相关资料</span><img src="assets/archive/source-wax.png" alt="">',"source-envelope")}
    ${button("source:0","翻阅纸条 →","source-extract")}
    <form method="dialog"><button aria-label="返回笔记本">×</button></form></div></div>`;
  if (!overlay.open) overlay.showModal();
}
function historyDialog() {
  previousFocus = document.activeElement;
  const c = chapter();
  const hall = ["meeting","after"].includes(state.screen) ? currentMeeting().hall || c.hall : c.hall;
  overlay.style.setProperty("--archive-hall", `url("${asset(hall)}")`);
  overlay.classList.remove("settings-archive","source-slip-dialog","source-reader");
  overlay.classList.add("history-archive");
  const chapterLabel = ["第一章","第二章","第三章"][state.chapter];
  const rows = state.seen.map(row => `<li><strong>${safe(row.speaker.replace(/^议员\s*([A-C])$/i, (_, letter) => "官员 " + letter.toLowerCase()))}</strong><span>${safe(row.text)}</span></li>`).join("");
  overlay.innerHTML = `<article class="history-sheet">
    <img class="history-clip" src="assets/archive/clip.png" alt="">
    <header class="history-heading"><p>${safe(chapterLabel)} · ${safe(c.year)}</p><h2 id="overlay-title">历史记录</h2>
    <span class="history-folio">会议记录 / ${String(state.chapter + 1).padStart(2,"0")}</span><span class="history-stamp">会议档案</span></header>
    <div class="history-log" tabindex="0" aria-label="已读对话记录">${rows ? `<ol>${rows}</ol>` : "<p>还没有议员发言。</p>"}</div>
    <footer class="history-footer"><span>— 对话记录 —</span><form method="dialog"><button autofocus>返回讨论 →</button></form></footer>
  </article>`;
  if (!overlay.open) overlay.showModal();
}

const actions = {
  pause:settingsDialog, history:historyDialog, "source-slip":sourceSlipDialog, close:() => overlay.close(),
  menu:() => { if (overlay.open) overlay.close(); mainMenu(); },
  closed:() => go("closed",{},"paper"), open:() => turn("date","open-stage"),
  intro:() => go("intro",{},"paper"), memory:() => go("memory",{},"paper"),
  book:returnToBook, advance,
  "book-next":() => state.screen === "intro" ? go("memory",{},"paper") : turn("final"),
  "book-prev":() => turn("intro","turn-prev"),
  "summary-next":() => state.page + 1 < chapter().summaryPages ? go("summary",{page:state.page+1},"paper") : go("theory",{page:0},"paper"),
  "theory-prev":() => go("theory",{page:state.page-1},"paper"),
  "theory-next":() => {
    if (state.page+1 < chapter().theory.length) go("theory",{page:state.page+1},"paper");
    else if (state.chapter+1 < story.chapters.length) go("intro",{chapter:state.chapter+1,meeting:0,line:0,page:0},"paper");
    else go("ending",{},"paper");
  }
};

document.addEventListener("click", event => {
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action) {
    if (busy && !["pause","close","menu","history"].includes(action)) return;
    const [name, detail] = action.split(":");
    if (name === "source") sourcesDialog(Number(detail));
    else if (name === "meeting") go("meeting",{meeting:Number(detail),line:0},"ink");
    else actions[name]?.();
    return;
  }
  if (event.target.closest(".dialogue-box") && !busy) { advance(); return; }
  const dialog = event.target.closest("[data-dialog]")?.dataset.dialog;
  if (dialog === "settings") settingsDialog();
  if (dialog === "sources") sourcesDialog();
  const link = event.target.closest("a[href^='#']");
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.hash === "#read") {
    if (progress) modal("开始新的阅读", "<p>开始后会替换当前书签。</p><div class='pause-actions'><button class='ink-button' id='new-run'>开始阅读</button></div>");
    else start();
  } else if (link.hash === "#archive") archiveDialog();
  else mainMenu();
});
$("resume").addEventListener("click", () => start(true));
overlay.addEventListener("click", event => { if (event.target.id === "new-run") start(); });
document.addEventListener("change", event => {
  const input = event.target;
  if (input.name === "settings-speed") { settings.speed = Number(input.value); persist(); }
  if (input.name === "settings-motion") { settings.reduce = input.value === "1"; applyMotion(); persist(); }
  const form = input.closest("[data-decision],[data-blank]");
  if (!form || input.name !== "pick") return;
  const data = form.dataset.blank === "date" ? story.prologue.date : form.dataset.blank ? story.introBlank : form.dataset.decision === "final" ? chapter().final : currentMeeting();
  form.querySelector("output").textContent = (data.values || data.options)[Number(input.value)];
  form.querySelector("[type='submit']").disabled = false;
  const feedback = form.querySelector(".form-feedback");
  if (feedback) feedback.textContent = "";
});
document.addEventListener("input", event => {
  const volume = event.target;
  if (volume.id !== "settings-volume") return;
  settings.volume = Number(volume.value);
  volume.style.setProperty("--volume", `${settings.volume}%`);
  document.querySelectorAll("audio,video").forEach(media => { media.volume = settings.volume / 100; });
  persist();
});
document.addEventListener("loadedmetadata", event => {
  if (event.target instanceof HTMLMediaElement) event.target.volume = Math.max(0,Math.min(100,Number(settings.volume)||0))/100;
}, true);
game.addEventListener("submit", event => {
  event.preventDefault();
  if (busy) return;
  const form = event.target;
  const value = new FormData(form).get("pick");
  if (value === null) return;
  const pick = Number(value);
  if (form.dataset.blank) {
    const data = form.dataset.blank === "date" ? story.prologue.date : story.introBlank;
    if (pick !== data.answer) {
      form.querySelector(".form-feedback").textContent = form.dataset.blank === "date" ? "按主角刚才读出的日期填写。" : "再读一遍残句，试着补全它。";
      return;
    }
    state.picks[data.id] = pick;
    if (form.dataset.blank === "date") turn("return");
    else go("intro");
    return;
  }
  if (!form.dataset.decision) return;
  const final = form.dataset.decision === "final";
  const data = final ? chapter().final : currentMeeting();
  if (state.picks[data.id] !== undefined) return;
  state.picks[data.id] = pick;
  const next = final ? destination(data,pick,"summary") : "after";
  state = { ...state,screen:next,page:0,line:0 };
  form.querySelector("[type='submit']").disabled = true;
  form.classList.add("ink-confirmed");
  persist();
  busy = true;
  pending = setTimeout(() => {
    busy = false;
    if (active) go(next,{},"paper");
  }, reduced() ? 0 : 360);
});
window.addEventListener("keydown", event => {
  if (!active || overlay.open || event.defaultPrevented) return;
  if (busy) {
    if (event.key === "Escape") {
      clearTimeout(pending);
      busy = false;
      render();
    }
    return;
  }
  const action = event.key === "ArrowLeft" ? ".page-prev" : event.key === "ArrowRight" ? ".page-next" : "";
  if (action && !event.target.matches("input,select")) {
    const control = game.querySelector(action);
    if (control) { event.preventDefault(); control.click(); }
  }
  if (event.code === "Space" && ["meeting","after"].includes(state.screen) && !event.target.matches("button,a,input,select")) {
    event.preventDefault();
    advance();
  }
  if (event.key === "Escape") settingsDialog();
});

const tickerToggle = $("ticker-toggle");
function applyMotion() {
  document.body.classList.toggle("reduce",reduced());
  tickerToggle.hidden = reduced();
  if (reduced()) {
    transition.hidden = true;
    if ($("dialogue-line")) { clearInterval(typeTimer); $("dialogue-line").textContent = activeLine; }
  }
  const reading = game.querySelector(".directed-reading");
  if (reading) {
    stopNarrative?.();
    stopNarrative = mountNarrative(reading,reduced);
  }
}
tickerToggle.addEventListener("click", () => {
  paused = !paused;
  tickerToggle.closest(".ticker").classList.toggle("paused",paused);
  tickerToggle.textContent = paused ? "▶" : "Ⅱ";
  tickerToggle.setAttribute("aria-label",paused ? "播放滚动" : "暂停滚动");
});
media.addEventListener("change",applyMotion);
cover.addEventListener("pointermove", event => {
  if (reduced() || event.pointerType !== "mouse") return;
  const bounds = cover.getBoundingClientRect();
  cover.style.setProperty("--x",((event.clientX-bounds.left)/bounds.width-.5)*12+"px");
  cover.style.setProperty("--y",((event.clientY-bounds.top)/bounds.height-.5)*8+"px");
});
cover.addEventListener("pointerleave", () => { cover.style.removeProperty("--x"); cover.style.removeProperty("--y"); });
window.Handbook = {
  importStory(data) {
    if (active || data?.version !== 1 || !data.prologue?.date || !data.introBlank || !data.ending?.length ||
        !data.chapters?.length || data.sources?.length !== data.chapters.length ||
        data.chapters.some(c => !c.id || !c.paper || !c.final?.options?.length || !c.memory?.length || !c.theory?.length ||
          !c.meetings?.length || c.meetings.some(m => !m.id || !m.dialogue?.length || !m.options?.length ||
            (m.cast && (!Array.isArray(m.cast) || m.cast.length < 2 || m.cast.length > 4))))) {
      throw new Error("请在主菜单导入有效的第 1 版剧情数据");
    }
    story = structuredClone(data);
    progress = undefined;
    render(false);
  }
};
applyMotion();
cover.classList.add("is-entering");
render(false);
if (location.hash === "#read") start(Boolean(progress));
else if (location.hash === "#archive") archiveDialog();
