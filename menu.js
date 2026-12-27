/* 首页的文字、插画位置及功能入口。菜单按钮在同一处定义。 */
window.CityMenu = (() => {
  const assets = {
    city: "assets/menu/menu-city.png",
    tower: "assets/menu/menu-broadcast-tower.png",
    press: "assets/menu/menu-printing-press.png",
    broadcaster: "assets/menu/menu-broadcaster.png",
    crowd: "assets/menu/menu-crowd.png",
    paper: "assets/menu/menu-paper.png"
  };
  const icons = {
    play: '<path d="M8 4L28 16 8 28Z"/>',
    stages: '<path d="M16 2L31 11 16 20 1 11ZM1 17L16 26 31 17 31 21 16 30 1 21Z"/>',
    book: '<path fill-rule="evenodd" d="M1 5Q9 1 16 7Q23 1 31 5V27Q23 23 16 29Q9 23 1 27ZM5 8V22Q10 21 14 24V10Q10 7 5 8ZM18 10V24Q23 21 27 22V8Q23 7 18 10Z"/>',
    settings: '<path fill-rule="evenodd" d="M13 1H19L20 5 24 7 28 5 31 10 28 13V19L31 22 28 27 24 25 20 27 19 31H13L12 27 8 25 4 27 1 22 4 19V13L1 10 4 5 8 7 12 5ZM16 10A6 6 0 1 0 16 22A6 6 0 1 0 16 10Z"/>'
  };
  const items = [
    ["start", "开始游戏", "play"],
    ["chapters", "关卡选择", "stages"],
    ["catalog", "资料图鉴", "book"],
    ["settings", "游戏设置", "settings"]
  ];
  const shape = "46,13 452,2 419,67 5,74";
  function menuButton([action,label,icon]) {
    return '<button class="city-menu-button" type="button" data-action="'+action+'"><span class="city-menu-button-art">'+
      '<svg class="city-button-shape" viewBox="0 0 470 90" preserveAspectRatio="none" aria-hidden="true">'+
      '<polygon class="city-button-shadow" points="'+shape+'" transform="translate(9 9)"/>'+
      '<polygon class="city-button-face" points="'+shape+'"/>'+
      '<polygon class="city-button-stripe" points="49,16 69,15 29,69 10,71"/>'+
      '</svg><span class="city-button-content"><svg viewBox="0 0 32 32" aria-hidden="true">'+icons[icon]+'</svg><span>'+label+'</span></span>'+
      '<span class="city-emphasis" aria-hidden="true"><i></i><i></i><i></i></span></span></button>';
  }
  function background() {
    return '<div class="city-art" aria-hidden="true"><div class="city-blue"></div><div class="city-red-disc"></div><div class="city-halftone"></div>'+
      '<div class="city-signals"><i></i><i></i><i></i><i></i></div>'+
      Object.entries(assets).map(([name,path])=>'<img class="city-illustration city-'+name+'" src="'+path+'" alt="" draggable="false">').join("")+
      '<div class="city-grain"></div></div>';
  }
  function render(root, options) {
    root.innerHTML='<section class="city-menu" aria-label="众声之城主菜单">'+background()+
      '<p class="city-type">A STRATEGY<br>TOWER DEFENSE<br>GAME</p><p class="city-subject">新闻 · 传播 · 舆论 · 认知战</p>'+
      '<header class="city-heading"><h1>众声之城</h1><p class="city-english">The City of Many Voices</p><i class="city-title-rule" aria-hidden="true"></i><p class="city-tagline">在信息的洪流中，守住公共的声音。</p></header>'+
      '<nav class="city-navigation" aria-label="游戏菜单">'+items.map(menuButton).join("")+'</nav>'+
      '<div class="city-tools"><a href="editor.html">策划编辑器</a><a href="narrative-game.html">互动叙事原版</a></div></section>';
    const menu=root.querySelector(".city-menu");
    if(options.genre)menu.querySelector(".city-type").innerHTML=options.genre.map(line=>line.replaceAll("&","&amp;").replaceAll("<","&lt;")).join("<br>");
    if(options.footer){
      const links=options.footer.map(({label,action})=>{
        const link=document.createElement("a");link.href="#";link.textContent=label;
        link.addEventListener("click",event=>{event.preventDefault();action();});return link;
      });
      menu.querySelector(".city-tools").replaceChildren(...links);
    }
    menu.querySelector("h1").textContent=options.title || "众声之城";
    if(options.reduceMotion)menu.classList.add("city-reduced-motion");
    menu.querySelectorAll(".city-menu-button").forEach(button=>{
      const art=button.querySelector(".city-menu-button-art");
      button.addEventListener("pointerenter",()=>{
        art.classList.remove("city-enter");
        if(!options.reduceMotion&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
          void art.offsetWidth;
          art.classList.add("city-enter");
        }
      });
      button.addEventListener("pointerleave",()=>art.classList.remove("city-enter"));
      button.addEventListener("animationend",()=>art.classList.remove("city-enter"));
      button.addEventListener("click",options.actions[button.dataset.action]);
    });
  }
  return {render};
})();

