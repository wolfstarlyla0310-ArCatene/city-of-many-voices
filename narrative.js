// Each cue names the paragraphs it presents and an image pose: zoom, x%, y%, right crop%.
const narrativeProfiles = {
  prologue: {
    layout:"classroom", chapter:"序章", place:"现代教室",
    poses:[
      {kind:"opening",rows:[0,1,2],camera:[1,0,0,0]},
      {kind:"quote",rows:[3],camera:[1.04,0,0,0]},
      {kind:"return",rows:[4,5],camera:[1,0,0,0]}
    ]
  },
  return: {
    layout:"classroom-reverse", chapter:"序章 · 第二周", place:"现代教室",
    poses:[
      {kind:"opening",rows:[0],camera:[1,0,0,0]},
      {kind:"close",rows:[1,2],camera:[1.13,-2,2,0]},
      {kind:"plain",rows:[3,4,5],camera:[1.07,1,0,0]},
      {kind:"return",rows:[6,7],camera:[1,0,0,0]}
    ]
  },
  chapter01: {
    layout: "archive", chapter: "第一章", place: "拉丁美洲独立战争后的城镇",
    poses: [
      { kind:"opening", rows:[0,1], camera:[1,0,0,0] },
      { kind:"close", rows:[1], camera:[1.30,6,-6,0] },
      { kind:"archive", rows:[2,3], camera:[1.11,2,0,8] },
      { kind:"return", rows:[4,5,6], camera:[1.04,0,0,0] }
    ]
  },
  chapter02: {
    layout:"archive", chapter:"第二章", place:"战后欧洲的城市废墟",
    poses:[
      {kind:"opening",rows:[0,1],camera:[1,0,0,0]},
      {kind:"close",rows:[1,2],camera:[1.22,3,-3,0]},
      {kind:"archive",rows:[3,4,5],camera:[1.1,-1,-3,0]},
      {kind:"return",rows:[6,7],camera:[1,0,0,0]}
    ]
  },
  chapter03: {
    layout:"archive", chapter:"第三章", place:"日本近现代街道",
    poses:[
      {kind:"opening",rows:[0,1],camera:[1,0,0,0]},
      {kind:"close",rows:[1,2],camera:[1.25,-4,0,0]},
      {kind:"archive",rows:[3,4,5],camera:[1.08,1,0,0]},
      {kind:"return",rows:[6],camera:[1,0,0,0]}
    ]
  },
  ending: {
    layout:"classroom-reverse", chapter:"尾声", place:"现代教室",
    poses:[
      {kind:"opening",rows:[0],camera:[1.06,0,2,0]},
      {kind:"close",rows:[1,2,3,4],camera:[1.15,-2,2,0]},
      {kind:"plain",rows:[5,6,7],camera:[1.03,0,0,0]},
      {kind:"return",rows:[8],camera:[1,0,0,0]}
    ]
  }
};

function genericNarrative(length, chapterLabel) {
  const poses = [{kind:"opening",rows:length ? [0] : [],camera:[1,0,0,0]}];
  for (let index = 1; index < length; index += 2) {
    poses.push({kind:"plain",rows:[index,index+1],camera:[1,0,0,0]});
  }
  return {layout:"street",chapter:chapterLabel,poses};
}

function narrativeMarkup(profile, sceneData) {
  const {bg,title,rows,action,actionLabel,character,source} = sceneData;
  const poses = profile.poses.flatMap(cue => {
    const indexes = cue.rows.filter(index => index < rows.length);
    return indexes.length || cue.kind === "opening" ? [{...cue,rows:indexes}] : [];
  });
  const accounted = new Set(poses.flatMap(cue => cue.rows));
  const remaining = rows.map((_,i) => i).filter(i => !accounted.has(i));
  if (remaining.length) poses.push({kind:"plain",rows:remaining,camera:[1,0,0,0]});
  const hasReturn = action === "book" || action === "closed";
  const archive = profile.layout === "archive";
  const classroom = character && bg === "classroom";
  if (!archive) poses.push({kind:"end",rows:[],camera:[1,0,0,0]});
  const cueMarkup = (cue,i) => {
    const attrs = `data-shot="${cue.kind}" data-camera="${(classroom?[1,0,0,0]:cue.camera).join(",")}"`;
    const noteIndex = source ? cue.rows.findLast(index => chapter().memoryNotes?.includes(index)) : undefined;
    const copy = cue.rows.map(index => {
      const hasNote = archive ? chapter().memoryNotes?.includes(index) && cue.kind === "archive" : index === noteIndex;
      const note = hasNote ? archive
        ? button("source:" + state.chapter, "〔0" + (chapter().memoryNotes.indexOf(index) + 1) + "〕史实", "margin-link")
        : sourceLabel() : "";
      const tag = cue.kind === "quote" && /^(“|【老师】)/.test(rows[index]) ? "blockquote" : "p";
      return `<${tag}>${safe(rows[index])}${note}</${tag}>`;
    }).join("");
    if (archive) {
      const last = i === poses.length - 1;
      const titleTag = i === 0 ? "h1" : "h2";
      const focus = i === 0 ? ' tabindex="-1" data-focus' : "";
      return `<section class="reading-beat archive-beat ${last ? "scroll-end" : ""}" ${attrs}><article class="reading-copy">
        <div class="archive-year">${safe(chapter().year.replace(/\s+/g,""))}</div>
        <${titleTag} class="archive-title"${focus}>${safe(title)}</${titleTag}>
        ${copy}
        ${last ? button(action,actionLabel,"reading-action") : `<button class="reading-action" type="button" data-reading-step="${i+1}">继续阅读 ↓</button>`}
      </article></section>`;
    }
    if (!i) return `<header class="reading-opening" ${attrs}><div class="reading-copy">
      ${profile.place ? `<p class="reading-location">${safe(profile.place)}${source ? " · " + safe(chapter().year) : ""}</p>` : ""}
      <h1 tabindex="-1" data-focus${classroom?' class="sr-only"':""}>${safe(title)}</h1>${copy}
      ${classroom?'<button type="button" class="reading-action" data-reading-step="1">继续阅读 ↓</button>':""}
      </div></header>`;
    return `<section class="scroll-beat reading-beat ${i === poses.length - 1 ? "scroll-end" : ""}" ${attrs}><div class="reading-copy">
      ${copy}${i === poses.length - 1 ? (source ? sourceLabel() : "") + button(action,actionLabel,"reading-action") : ""}
      </div></section>`;
  };
  return `<div class="scroll-scene directed-reading${classroom?" classroom-editorial":""}" data-layout="${profile.layout}" data-current="opening">
    ${archive ? `<header class="reading-hud"><span>${safe(profile.chapter)} · ${safe(title)}</span><div class="archive-navigation">
      ${button(action,"← 返回笔记本","hud-link")}
      <nav aria-label="当前阅读位置">${poses.map((_,i)=>`<button type="button" data-reading-step="${i}" aria-label="第 ${i+1} 段">${["Ⅰ","Ⅱ","Ⅲ","Ⅳ"][i]}</button>`).join("")}</nav>
    </div></header>` : `<header class="reading-hud"><span>${safe(profile.chapter)}</span><div>${button("history","记录","hud-link")} ${button("pause","设置","hud-link")}</div></header>`}
    <div class="reading-stage" aria-hidden="true">
      <figure class="reading-frame">${art(bg,"reading-image")}${classroom ? '<img class="classroom-judy" src="assets/archive/judy-half.png" alt=""><div class="classroom-desk"></div>' : character ? art("protagonist","reading-person") : ""}</figure>
      ${classroom ? `<div class="classroom-title">${safe(title)}</div>` : ""}
      ${archive ? `<div class="archive-caption">${safe(profile.place)}</div>` : source ? `<div class="reading-reference"><span>史实资料</span><strong>${safe(story.sources[state.chapter].title)}</strong></div>` : ""}
      ${hasReturn ? art(action === "book" ? chapter().paper : "closed","reading-book") : ""}
      <div class="reading-progress"></div>
    </div><div class="reading-track">${poses.map(cueMarkup).join("")}</div></div>`;
}

function mountNarrative(root, motionReduced) {
  const panels = [...root.querySelectorAll("[data-shot]")];
  const poses = panels.map(panel => panel.dataset.camera.split(",").map(Number));
  const steps = [...root.querySelectorAll(".archive-navigation [data-reading-step]")];
  let frame = 0;
  function update() {
    frame = 0;
    const height = window.innerHeight;
    const anchor = height * .52;
    const centers = panels.map(panel => {
      const box = panel.getBoundingClientRect();
      return box.top + box.height * .5;
    });
    const upper = centers.findIndex(center => center > anchor);
    const right = upper < 0 ? centers.length - 1 : upper;
    const left = Math.max(0,right - 1);
    const interval = centers[right] - centers[left];
    const linear = upper < 0 ? 1 : interval ? Math.min(1,Math.max(0,(anchor - centers[left])/interval)) : 0;
    const blend = linear * linear * (3 - 2 * linear);
    const current = blend < .5 ? left : right;
    root.dataset.current = panels[current].dataset.shot;
    root.dataset.activeIndex = current;
    steps.forEach((step,i) => {
      if (i === current) step.setAttribute("aria-current","step");
      else step.removeAttribute("aria-current");
    });
    const t = motionReduced() ? 0 : blend;
    const base = motionReduced() ? [1,0,0,0] : poses[left];
    const next = poses[right];
    const [zoom,x,y,trim] = base.map((value,i) => value + (next[i] - value) * t);
    const weights = kind => (panels[left].dataset.shot === kind ? 1 - blend : 0) + (panels[right].dataset.shot === kind ? blend : 0);
    const set = (prop,value) => root.style.setProperty(prop,String(value));
    set("--shot-zoom",zoom);
    set("--shot-x",x + "%");
    set("--shot-y",y + "%");
    set("--shot-trim",trim + "%");
    set("--reference-progress",motionReduced() ? Number(root.dataset.current === "archive") : weights("archive"));
    set("--book-progress",motionReduced() ? Number(root.dataset.current === "end") : weights("end"));
    const area = root.getBoundingClientRect();
    set("--read-progress",Math.min(1,Math.max(0,-area.top / Math.max(1,area.height - height))));
  }
  function requestUpdate() { if (!frame) frame = requestAnimationFrame(update); }
  function navigateStep(event) {
    const control = event.target.closest("[data-reading-step]");
    if (!control) return;
    panels[Number(control.dataset.readingStep)]?.scrollIntoView({
      behavior: motionReduced() ? "instant" : "smooth", block:"center"
    });
  }
  root.addEventListener("click",navigateStep);
  window.addEventListener("scroll",requestUpdate,{passive:true});
  window.addEventListener("resize",requestUpdate);
  media.addEventListener("change",requestUpdate);
  update();
  return () => {
    root.removeEventListener("click",navigateStep);
    window.removeEventListener("scroll",requestUpdate);
    window.removeEventListener("resize",requestUpdate);
    media.removeEventListener("change",requestUpdate);
    cancelAnimationFrame(frame);
  };
}
