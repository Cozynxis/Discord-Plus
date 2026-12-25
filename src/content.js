/* Discord+ — DOM-only, Chrome Web extension. No token, API or message access. */
(() => {
  "use strict";
  if (window.__discordPlusLoaded) return;
  window.__discordPlusLoaded = true;
  const extensionVersion = chrome.runtime.getManifest().version;
  const extensionVersionName = chrome.runtime.getManifest().version_name || "Beta";
  const defaults = {theme:"Default",accent:"",font:"Default"};
  const names = {};
  const state = { ...defaults };
  const customDefault = {colors:["#21172e","#2b1d3c","#38264c"],end:"#182b46",gradient:false,angle:135,brightness:35};
  let custom = structuredClone(customDefault);
  function validColor(v){return typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v);}
  function normalizeCustom(v){return {colors:customDefault.colors.map((c,i)=>validColor(v?.colors?.[i])?v.colors[i]:c),end:validColor(v?.end)?v.end:customDefault.end,gradient:v?.gradient===true,brightness:Number.isFinite(v?.brightness)?Math.max(0,Math.min(100,v.brightness)):35,angle:Number.isFinite(v?.angle)?Math.max(0,Math.min(360,v.angle)):135};}
  function mixColor(a,b,t){return "#"+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,"0")).join("");}
  function tone(c){return mixColor("#101018",c,custom.gradient?Math.pow(custom.brightness/100,1.45):custom.brightness/100);}
  function gradientPalette(){const a=tone(custom.colors[0]),b=tone(custom.end);return [mixColor(a,b,.5),mixColor(a,b,.35),mixColor(a,b,.65)];}
  function currentPalette(){return state.theme==="Custom"?(custom.gradient?gradientPalette():custom.colors.map(tone)):themes[state.theme];}
  let activeTab = false;
  let section = "Overview";
  const sections = ["Overview","Personalization","Sounds"];
  let previousPanel = null;
  let sidebarNode = null;
  let debounce = 0;
  let internalUpdate = false;
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  function findAccount() {
    const item=document.querySelector('[data-list-item-id="settings-sidebar___account_panel"]');
    const anchor=item?.closest('li');
    return anchor?.parentElement ? {item,anchor,sidebar:anchor.parentElement} : null;
  }
  function findSidebar() { return findAccount()?.sidebar || null; }
  function isSettings() { return Boolean(findAccount()); }
  function maybeInject() {
    if (!isSettings()) { if (activeTab) closePanel(); return; }
    const sidebar = findSidebar();
    if (!sidebar) return;
    if (sidebarNode !== sidebar) {
      sidebarNode = sidebar;
      const existing = document.getElementById("dp-sidebar-entry");
      if (existing && existing.parentElement !== sidebar) sidebar.insertBefore(existing, findAccount().anchor);
    }
    if (document.getElementById("dp-sidebar-entry")) {
      if (activeTab && !document.getElementById("dp-settings-panel")) renderPanel();
      return;
    }
    const group = el("li", "dp-side-group");
    const accountItem = findAccount();
    if (accountItem) group.className += " " + accountItem.anchor.className;
    group.id = "dp-sidebar-entry";
    
    const button = el("button", "dp-side-item", "✦  Discord+ Settings");
    const native = accountItem?.item;
    if(native) { const r=native.getBoundingClientRect(); button.style.height=r.height+"px"; button.style.minHeight=r.height+"px"; }
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(activeTab));
    button.addEventListener("click", () => { if (!activeTab) openPanel(); });
    const sub = el("div", "dp-subnav");
    sub.id = "dp-subnav";
    sub.hidden = !activeTab;
    for (const name of sections) {
      const tab = el("button", "dp-subtab", name);
      tab.type = "button"; tab.dataset.section = name;
      tab.addEventListener("click", () => { section = name; if (!activeTab) openPanel(); else renderPanel(); });
      sub.append(tab);
    }
    group.append(button, sub);
    const account = findAccount();
    if (account && account.sidebar === sidebar) sidebar.insertBefore(group, account.anchor);
    else sidebar.prepend(group);
    if (activeTab) renderPanel();
  }
  function getContentParent() {
    return findAccount()?.item.closest('[role="dialog"]')?.querySelector('[class*="contentBody_"]') || null;
  }
  function openPanel() {
    if (activeTab) return;
    const target = getContentParent();
    if (!target) { console.warn("[Discord+] Settings panel container was not found."); return; }
    activeTab = true;
    previousPanel = { target, children: [...target.children].map(node => ({node, hidden:node.hidden, display:node.style.display})) };
    for (const {node} of previousPanel.children) { node.hidden = true; node.style.display = "none"; }
    const dialog = target.closest('[role="dialog"]');
    const header = dialog?.querySelector('[class*="contentHeader_"]');
    const title = header && [...header.querySelectorAll("h1,h2,h3,span,div")].find(n => n.children.length === 0 && n.textContent.trim());
    if (title) { previousPanel.title = title; previousPanel.titleText = title.textContent; title.textContent = "Discord+ Settings"; }
    dialog?.classList.add("dp-page-active");
    // Only collapse verified nested lists belonging to individual native settings rows.
    const nav=findAccount()?.item.closest("nav")||findSidebar();
    if(nav){
      for(const row of nav.querySelectorAll('[data-list-item-id^="settings-sidebar___"]')){
        if(row.closest("#dp-sidebar-entry"))continue;
        const li=row.closest("li");
        if(!li||li.contains(document.getElementById("dp-sidebar-entry")))continue;
        for(const child of li.children){
          if(child===row||child.contains(row)||child.querySelector("#dp-sidebar-entry"))continue;
          if(!child.matches('ul,[role="group"],[class*="subNav"],[class*="subnav"]'))continue;
          if(!child.querySelector('[data-list-item-id^="settings-sidebar___"]'))continue;
          child.classList.add("dp-native-branch-hidden");
        }
      }
    }

    renderPanel();
    selectTab(true);
  }
  function closePanel() {
    soundPreview?.pause();
    document.getElementById("dp-settings-panel")?.remove();
    if (previousPanel) {
      for (const {node,hidden,display} of previousPanel.children) { node.hidden=hidden; node.style.display=display; }
      if (previousPanel.title?.isConnected) previousPanel.title.textContent = previousPanel.titleText;
      previousPanel.target.closest('[role="dialog"]')?.classList.remove("dp-page-active","dp-collapse-all-native");
      previousPanel = null;
    }
    document.querySelectorAll(".dp-native-branch-hidden").forEach(node=>node.classList.remove("dp-native-branch-hidden"));
    sidebarNode?.classList.remove("dp-native-collapsed");
    activeTab = false;
    selectTab(false);
  }
  function selectTab(selected) {
    const button = document.querySelector("#dp-sidebar-entry button");
    const sub = document.getElementById("dp-subnav");
    if (sub) { sub.hidden = !selected; sub.querySelectorAll("button").forEach(n => { n.classList.toggle("dp-sub-selected", selected && n.dataset.section === section); n.setAttribute("aria-current", selected && n.dataset.section === section ? "page" : "false"); }); }
    if (button) {
      button.classList.toggle("dp-selected", selected);
      button.setAttribute("aria-selected", String(selected));
    }
  }
  const releases = [
    {
      version:extensionVersion,
      name:"Personalization Expanded",
      stage:extensionVersionName,
      description:"More ways to make Discord yours, with new customization tools and a smoother settings experience.",
      groups:[
        {title:"New features",items:[
          "Custom Backgrounds — upload your own image, preview it and apply it across the Discord workspace.",
          "Custom Icons — replace the Home icon and individual server icons with your own images. Crop, drag, zoom and reset each icon independently.",
          "Custom Status Colors — personalize Online, Idle, Do Not Disturb and Offline with individual color pickers, Apply and Reset.",
          "Expanded Fonts — choose from 50 device fonts with searchable categories and live previews.",
          "Community website — share ideas and find support directly from Overview.",
          "Update notifications — open the latest release notes directly from Discord."
        ]},
        {title:"Improvements",items:[
          "Native Light, Ash, Dark and Onyx theme compatibility throughout Discord+ settings.",
          "Smoother color picker popovers, clearer active indicators and redesigned NEW labels.",
          "Searchable server selection with names and icon previews.",
          "Persistent backgrounds and translucent workspace panels."
        ]},
        {title:"Bug fixes",items:[
          "Fixed missing or incorrect server names in the icon picker.",
          "Fixed original Home artwork appearing behind custom icons.",
          "Fixed native settings navigation disappearing when opening Discord+ or release notes.",
          "Improved settings injection and background restoration after navigation and reload."
        ]}
      ]
    },
    {version:"0.1.32",name:"Personalization Beta",stage:"Beta V1.0",description:"The first public test of Discord+. Make Discord Web feel like your own.",groups:[
      {title:"Personalization",items:["Choose from built-in themes or create your own Solid and Gradient themes.","Fine-tune theme brightness and gradient direction.","Customize accent colors and fonts with integrated Discord-style controls."]},
      {title:"Discord+ experience",items:["Integrated settings with automatic saving.","A welcome screen and a dedicated overview with release notes."]}
    ]}
  ];
  function buildOverview(){
    const page=el("section","dp-overview"),hero=el("div","dp-overview-hero");
    const logo=el("img","dp-overview-logo");logo.src=chrome.runtime.getURL("assets/icons/icon-128.png");logo.alt="Discord+ logo";
    const author=el("a","dp-overview-author","Made by Cozynxis");author.href="https://github.com/Cozynxis";author.target="_blank";author.rel="noopener noreferrer";
    const link=el("a","dp-overview-link","View GitHub profile ↗");link.href=author.href;link.target="_blank";link.rel="noopener noreferrer";
    hero.append(logo,el("h1","","Discord+"),author,link,el("p","","Make Discord Web your own with personalized themes, colors and fonts. Your changes are saved automatically and applied locally."),el("span","dp-overview-version","v"+extensionVersion+" · "+extensionVersionName),el("small","dp-overview-note","An independent community extension. Not affiliated with Discord."));
    const ideas=el("div","dp-community-callout");
    ideas.append(el("strong","","Got your own ideas?"),el("span","","Help shape Discord+ by sharing your suggestions."));
    const website=el("a","dp-overview-link","Discord+ Website ↗");
    website.href="https://cozynxis.github.io/Discord-Plus/ideas/";website.target="_blank";website.rel="noopener noreferrer";ideas.append(website);hero.append(ideas);
    const news=el("section","dp-news"),heading=el("h2","","What's New"),nav=el("div","dp-release-nav"),list=el("div","dp-release-list"),prev=el("button","dp-release-arrow","‹"),next=el("button","dp-release-arrow","›"),frame=el("article","dp-release-frame");
    news.id="dp-latest-changelog";
    prev.type=next.type="button";prev.setAttribute("aria-label","Previous versions");next.setAttribute("aria-label","Next versions");list.setAttribute("role","group");list.setAttribute("aria-label","Release versions");
    const sync=()=>{prev.disabled=list.scrollLeft<=1;next.disabled=list.scrollLeft+list.clientWidth>=list.scrollWidth-1;};
    prev.onclick=()=>list.scrollBy({left:-220,behavior:"smooth"});next.onclick=()=>list.scrollBy({left:220,behavior:"smooth"});list.addEventListener("scroll",sync,{passive:true});
    function show(index){const release=releases[index];list.querySelectorAll("button").forEach((b,i)=>b.setAttribute("aria-pressed",String(i===index)));const content=el("div","dp-release-content"),top=el("div","dp-release-top");top.append(el("span","dp-release-number","v"+release.version),el("span","dp-release-stage",release.stage));content.append(top,el("h3","",release.name),el("p","",release.description));for(const group of release.groups){const block=el("section","dp-release-group"),ul=el("ul");for(const item of group.items)ul.append(el("li","",item));block.append(el("h4","",group.title),ul);content.append(block);}frame.replaceChildren(content);}
    releases.forEach((release,index)=>{const b=el("button","dp-release-choice","v"+release.version);b.type="button";b.onclick=()=>show(index);list.append(b);});nav.append(prev,list,next);news.append(heading,el("p","dp-news-sub","Explore the latest improvements and previous releases."),nav,frame);page.append(hero,news);show(0);requestAnimationFrame(sync);return page;
  }
  function renderPanel() {
    soundPreview?.pause();
    if (!activeTab || !chrome.runtime?.id) return;
    const target = getContentParent();
    if (!target) { closePanel(); return; }
    document.getElementById("dp-settings-panel")?.remove();
    if (previousPanel?.title?.isConnected) previousPanel.title.textContent = "Discord+ Settings / " + section;
    const panel = el("section", "dp-panel");
    panel.id = "dp-settings-panel";
    const header = el("header", "dp-hero");
    header.append(el("span", "dp-version", "VERSION " + extensionVersion + " · " + extensionVersionName), el("h2", "", section), el("p", "", "Customize your Discord Web experience. Changes are saved automatically."));
    if(section==="Personalization") panel.append(header,personalization()); else if(section==="Sounds") panel.append(header,soundsSettings()); else panel.append(buildOverview());
    const inner = el("div", "dp-inner");
    inner.append(...panel.children);
    panel.append(inner);
    target.append(panel);
    selectTab(true);
  }
  function patchSettings() {
    if (!chrome.runtime?.id) { observer.disconnect(); closePanel(); document.getElementById("dp-sidebar-entry")?.remove(); return; }
    if (internalUpdate) return;
    if (document.documentElement.classList.contains("dp-custom-theme") !== Boolean(currentPalette())) applyPersonalization();
    internalUpdate = true;
    try {
      if (activeTab) {
        const panel = document.getElementById("dp-settings-panel");
        if (!panel || !getContentParent()?.contains(panel)) closePanel();
      }
      maybeInject();
    } finally { internalUpdate = false; }
  }
  document.addEventListener("click", event => {
    if (!activeTab) return;
    if (event.target instanceof Element && !event.target.closest("#dp-sidebar-entry") && (findAccount()?.item.closest("nav") || findSidebar())?.contains(event.target)) closePanel();
  }, true);
  const observer = new MutationObserver(() => {
    const account = findAccount();
    const entry = document.getElementById("dp-sidebar-entry");
    if (account && (!entry || entry.parentElement !== account.sidebar)) {
      patchSettings();
      return;
    }
    if (!account && activeTab) closePanel();
    if (activeTab && !getContentParent()?.contains(document.getElementById("dp-settings-panel"))) patchSettings();
  });
  chrome.storage.sync.get(defaults, stored => {
    for (const [key, value] of Object.entries(defaults)) if (typeof value === typeof stored[key]) state[key] = stored[key];
    for (const cls of ["dp-compact","dp-hide-gifts","dp-reduce-motion","dp-rounded"]) document.documentElement.classList.remove(cls);
    applyPersonalization();
    observer.observe(document.documentElement, { childList: true, subtree: true });
    patchSettings();
  });



  const themes = {"Default":null,"Midnight":["#10111a","#171925","#202335"],"Amethyst":["#21172e","#2b1d3c","#38264c"],"Ocean":["#10232d","#183440","#214552"],"Forest":["#14251e","#1d3329","#294638"],"Graphite":["#171719","#222225","#303034"]};
  const fonts = {
  "Default": "",
  "Inter": "\"Inter\", sans-serif",
  "Arial": "\"Arial\", sans-serif",
  "Verdana": "\"Verdana\", sans-serif",
  "Segoe UI": "\"Segoe UI\", sans-serif",
  "Tahoma": "\"Tahoma\", sans-serif",
  "Trebuchet MS": "\"Trebuchet MS\", sans-serif",
  "Calibri": "\"Calibri\", sans-serif",
  "Aptos": "\"Aptos\", sans-serif",
  "Helvetica": "\"Helvetica\", sans-serif",
  "Arial Narrow": "\"Arial Narrow\", sans-serif",
  "Century Gothic": "\"Century Gothic\", sans-serif",
  "Gill Sans": "\"Gill Sans\", sans-serif",
  "Franklin Gothic Medium": "\"Franklin Gothic Medium\", sans-serif",
  "Lucida Sans Unicode": "\"Lucida Sans Unicode\", sans-serif",
  "Microsoft Sans Serif": "\"Microsoft Sans Serif\", sans-serif",
  "Corbel": "\"Corbel\", sans-serif",
  "Candara": "\"Candara\", sans-serif",
  "Bahnschrift": "\"Bahnschrift\", sans-serif",
  "Futura": "\"Futura\", sans-serif",
  "Avenir": "\"Avenir\", sans-serif",
  "Optima": "\"Optima\", sans-serif",
  "Georgia": "\"Georgia\", serif",
  "Times New Roman": "\"Times New Roman\", serif",
  "Cambria": "\"Cambria\", serif",
  "Garamond": "\"Garamond\", serif",
  "Palatino Linotype": "\"Palatino Linotype\", serif",
  "Book Antiqua": "\"Book Antiqua\", serif",
  "Constantia": "\"Constantia\", serif",
  "Baskerville": "\"Baskerville\", serif",
  "Bodoni MT": "\"Bodoni MT\", serif",
  "Didot": "\"Didot\", serif",
  "Bookman Old Style": "\"Bookman Old Style\", serif",
  "Century Schoolbook": "\"Century Schoolbook\", serif",
  "Monospace": "Consolas, monospace",
  "Consolas": "\"Consolas\", monospace",
  "Courier New": "\"Courier New\", monospace",
  "Cascadia Code": "\"Cascadia Code\", monospace",
  "Cascadia Mono": "\"Cascadia Mono\", monospace",
  "Lucida Console": "\"Lucida Console\", monospace",
  "Menlo": "\"Menlo\", monospace",
  "Monaco": "\"Monaco\", monospace",
  "DejaVu Sans Mono": "\"DejaVu Sans Mono\", monospace",
  "Comic Sans MS": "\"Comic Sans MS\", cursive",
  "Impact": "\"Impact\", sans-serif",
  "Copperplate Gothic Bold": "\"Copperplate Gothic Bold\", sans-serif",
  "Segoe Print": "\"Segoe Print\", cursive",
  "Segoe Script": "\"Segoe Script\", cursive",
  "Brush Script MT": "\"Brush Script MT\", cursive",
  "Gabriola": "\"Gabriola\", sans-serif",
  "Jokerman": "\"Jokerman\", sans-serif"
};
  const fontGroups = {
  "Sans serif": [
    "Inter",
    "Arial",
    "Verdana",
    "Segoe UI",
    "Tahoma",
    "Trebuchet MS",
    "Calibri",
    "Aptos",
    "Helvetica",
    "Arial Narrow",
    "Century Gothic",
    "Gill Sans",
    "Franklin Gothic Medium",
    "Lucida Sans Unicode",
    "Microsoft Sans Serif",
    "Corbel",
    "Candara",
    "Bahnschrift",
    "Futura",
    "Avenir",
    "Optima"
  ],
  "Serif": [
    "Georgia",
    "Times New Roman",
    "Cambria",
    "Garamond",
    "Palatino Linotype",
    "Book Antiqua",
    "Constantia",
    "Baskerville",
    "Bodoni MT",
    "Didot",
    "Bookman Old Style",
    "Century Schoolbook"
  ],
  "Monospace": [
    "Monospace",
    "Consolas",
    "Courier New",
    "Cascadia Code",
    "Cascadia Mono",
    "Lucida Console",
    "Menlo",
    "Monaco",
    "DejaVu Sans Mono"
  ],
  "Display & handwritten": [
    "Comic Sans MS",
    "Impact",
    "Copperplate Gothic Bold",
    "Segoe Print",
    "Segoe Script",
    "Brush Script MT",
    "Gabriola",
    "Jokerman"
  ]
};
  function applyPersonalization(){
    const root=document.documentElement;
    const palette=currentPalette();
    root.classList.toggle("dp-custom-theme",Boolean(palette));
    ["--dp-bg","--dp-bg2","--dp-bg3"].forEach((k,i)=>palette?root.style.setProperty(k,palette[i]):root.style.removeProperty(k));
    root.classList.toggle("dp-custom-editor-theme",state.theme==="Custom");
    root.classList.toggle("dp-gradient-theme",state.theme==="Custom"&&custom.gradient);
    if(state.theme==="Custom"&&custom.gradient)root.style.setProperty("--dp-gradient",`linear-gradient(${custom.angle}deg, ${tone(custom.colors[0])}, ${tone(custom.end)})`);else root.style.removeProperty("--dp-gradient");
    const accent=/^#[0-9a-f]{6}$/i.test(state.accent)?state.accent:"";
    root.classList.toggle("dp-custom-accent",Boolean(accent));
    if(accent)root.style.setProperty("--dp-user-accent",accent);else root.style.removeProperty("--dp-user-accent");
    const font=fonts[state.font];
    root.classList.toggle("dp-custom-font",Boolean(font));
    if(font)root.style.setProperty("--dp-user-font",font);else root.style.removeProperty("--dp-user-font");
  }
  const appearanceGuard=new MutationObserver(()=>{
    if(!chrome.runtime?.id){appearanceGuard.disconnect();return;}
    const root=document.documentElement;
    const palette=currentPalette();
    if(root.classList.contains("dp-custom-theme")!==Boolean(palette)||root.classList.contains("dp-custom-accent")!==Boolean(state.accent)||root.classList.contains("dp-custom-font")!==Boolean(fonts[state.font])||(palette&&root.style.getPropertyValue("--dp-bg")!==palette[0])||(state.accent&&root.style.getPropertyValue("--dp-user-accent")!==state.accent))applyPersonalization();
  });
  appearanceGuard.observe(document.documentElement,{attributes:true,attributeFilter:["class","style"]});
  function savePersonal(key,value){state[key]=value;applyPersonalization();chrome.storage.local.set({dpPersonalization:{theme:state.theme,accent:state.accent,font:state.font,custom}});}
  chrome.storage.local.get("dpPersonalization",({dpPersonalization:p})=>{
    if(p){custom=normalizeCustom(p.custom);if(p.theme==="Custom"||Object.hasOwn(themes,p.theme))state.theme=p.theme;if(Object.hasOwn(fonts,p.font))state.font=p.font;if(typeof p.accent==="string")state.accent=p.accent;applyPersonalization();}
  });

  function themeEditor(cards){
    const box=el("div","dp-theme-editor");
    const top=el("div","dp-editor-top");top.append(el("strong","","Theme Creator"));
    const reset=el("button","dp-native-button","Reset custom theme");reset.type="button";top.append(reset);box.append(top);
    const modes=el("div","dp-editor-modes");
    const solid=el("button","dp-native-button","Solid"),gradient=el("button","dp-native-button","Gradient");
    solid.type=gradient.type="button";modes.append(solid,gradient);box.append(modes);
    const preview=el("div","dp-editor-preview");preview.append(el("i"),el("i"),el("i"));box.append(preview);
    const fields=el("div","dp-editor-fields");box.append(fields);
    const picker=el("div","dp-picker dp-editor-picker");picker.hidden=true;box.append(picker);
    const sv=el("div","dp-sv"),dot=el("span","dp-picker-dot"),hue=el("div","dp-hue"),hd=el("span","dp-hue-dot");sv.append(dot);hue.append(hd);picker.append(sv,hue);
    const hex=el("input","dp-hex");hex.type="text";hex.maxLength=7;hex.setAttribute("aria-label","Theme HEX color");picker.append(hex);
    const direction=el("div","dp-editor-direction"),label=el("span"),track=el("div","dp-editor-track"),thumb=el("span");track.append(thumb);track.tabIndex=0;track.setAttribute("role","slider");track.setAttribute("aria-label","Gradient direction");track.setAttribute("aria-valuemin","0");track.setAttribute("aria-valuemax","360");direction.append(label,track);box.append(direction);
    const brightness=el("div","dp-editor-direction"),bl=el("span"),bt=el("div","dp-editor-track"),bh=el("span");bt.append(bh);bt.tabIndex=0;bt.setAttribute("role","slider");bt.setAttribute("aria-label","Theme brightness");bt.setAttribute("aria-valuemin","0");bt.setAttribute("aria-valuemax","100");brightness.append(bl,bt);box.append(brightness);
    let selected=0,H=0,S=0,V=0;
    const get=()=>selected===3?custom.end:custom.colors[selected];
    const set=v=>{if(selected===3)custom.end=v;else custom.colors[selected]=v;};
    function read(){const [r,g,b]=get().slice(1).match(/../g).map(x=>parseInt(x,16)/255);const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;V=max;S=max?d/max:0;H=d?60*(max===r?((g-b)/d+6)%6:max===g?(b-r)/d+2:(r-g)/d+4):0;}
    function color(){const f=n=>{const k=(n+H/60)%6;return Math.round(255*(V-V*S*Math.max(0,Math.min(k,4-k,1)))).toString(16).padStart(2,"0");};return "#"+f(5)+f(3)+f(1);}
    const buttons=["Chat","Sidebar","Surfaces","Gradient end"].map((name,i)=>{const b=el("button","dp-editor-color");b.type="button";const sw=el("span","dp-swatch");b.append(sw,el("span","",name));b.onclick=()=>{if(selected===i&&!picker.hidden){picker.hidden=true;draw();return;}selected=i;read();picker.hidden=false;draw();};fields.append(b);return b;});
    function draw(){bl.textContent="Brightness · "+custom.brightness+"%";bh.style.left=custom.brightness+"%";bt.setAttribute("aria-valuenow",String(custom.brightness));solid.setAttribute("aria-pressed",String(!custom.gradient));gradient.setAttribute("aria-pressed",String(custom.gradient));buttons[1].hidden=custom.gradient;buttons[2].hidden=custom.gradient;buttons[0].lastChild.textContent=custom.gradient?"Gradient start":"Chat";buttons[3].hidden=!custom.gradient;direction.hidden=!custom.gradient;buttons.forEach((b,i)=>{b.firstChild.style.background=i===3?custom.end:custom.colors[i];b.setAttribute("aria-pressed",String(!picker.hidden&&selected===i));});preview.style.background=custom.gradient?`linear-gradient(${custom.angle}deg,${tone(custom.colors[0])},${tone(custom.end)})`:tone(custom.colors[0]);preview.children[0].style.background=custom.gradient?"#0003":tone(custom.colors[2]);preview.children[1].style.background=custom.gradient?"#0002":tone(custom.colors[1]);label.textContent="Direction · "+custom.angle+"°";thumb.style.left=custom.angle/360*100+"%";track.setAttribute("aria-valuenow",String(custom.angle));sv.style.backgroundColor="hsl("+H+" 100% 50%)";dot.style.left=S*100+"%";dot.style.top=(1-V)*100+"%";hd.style.left=H/360*100+"%";hex.value=get();}
    function commit(){savePersonal("theme","Custom");}
    function drag(n,fn){const update=e=>{const r=n.getBoundingClientRect();fn(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height)));draw();applyPersonalization();};n.onpointerdown=e=>{n.setPointerCapture(e.pointerId);update(e);};n.onpointermove=e=>{if(n.hasPointerCapture(e.pointerId))update(e);};n.onpointerup=e=>{update(e);commit();};n.onpointercancel=commit;}
    drag(sv,(x,y)=>{S=x;V=1-y;set(color());});drag(hue,x=>{H=x*359.99;set(color());});drag(track,x=>{custom.angle=Math.round(x*360);});drag(bt,x=>{custom.brightness=Math.round(x*100);});bt.onkeydown=e=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;e.preventDefault();custom.brightness=e.key==="Home"?0:e.key==="End"?100:Math.max(0,Math.min(100,custom.brightness+(e.key==="ArrowLeft"?-5:5)));draw();commit();};
    track.onkeydown=e=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;e.preventDefault();custom.angle=e.key==="Home"?0:e.key==="End"?360:Math.max(0,Math.min(360,custom.angle+(e.key==="ArrowLeft"?-5:5)));draw();commit();};
    hex.onchange=()=>{if(validColor(hex.value)){set(hex.value);read();commit();}draw();};
    solid.onclick=()=>{custom.gradient=false;if(selected===3){selected=0;read();}draw();commit();};gradient.onclick=()=>{custom.gradient=true;if(selected===1||selected===2){selected=0;read();}draw();commit();};
    reset.onclick=()=>{custom=structuredClone(customDefault);selected=0;picker.hidden=true;read();draw();commit();};
    box.addEventListener("dp-dismiss",()=>{picker.hidden=true;draw();});read();draw();return box;
  }

  document.addEventListener("pointerdown",e=>{
    const editor=document.querySelector(".dp-theme-editor");
    if(editor&&!e.target.closest(".dp-editor-picker,.dp-editor-color"))editor.dispatchEvent(new Event("dp-dismiss"));
    const menu=document.querySelector(".dp-font-menu");
    if(menu&&!menu.contains(e.target)){menu.querySelector(".dp-font-list").hidden=true;menu.querySelector(".dp-font-trigger").setAttribute("aria-expanded","false");}
  },true);
  document.addEventListener("keydown",e=>{
    if(e.key!=="Escape")return;
    const picker=document.querySelector(".dp-editor-picker:not([hidden])"),list=document.querySelector(".dp-font-list:not([hidden])");
    if(!picker&&!list)return;
    e.preventDefault();e.stopPropagation();
    picker?.closest(".dp-theme-editor")?.dispatchEvent(new Event("dp-dismiss"));
    if(list){list.hidden=true;list.closest(".dp-font-menu")?.querySelector(".dp-font-trigger")?.setAttribute("aria-expanded","false");}
  },true);

  // Independent local wallpaper layer; does not modify the theme palette.
  let wallpaper = "";
  let wallpaperReady = false;
  const validWallpaper = value => typeof value === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value) && value.length < 3000000;
  function restoreWallpaper() {
    if (!wallpaperReady || !chrome.runtime?.id) return;
    const root = document.documentElement;
    const enabled = Boolean(wallpaper);
    if (root.classList.contains("dp-wallpaper") !== enabled) root.classList.toggle("dp-wallpaper", enabled);
    const value = enabled ? 'url("' + wallpaper + '")' : "";
    if (root.style.getPropertyValue("--dp-wallpaper") !== value) {
      if (enabled) root.style.setProperty("--dp-wallpaper", value);
      else root.style.removeProperty("--dp-wallpaper");
    }
  }
  function applyWallpaper(value) {
    wallpaper = validWallpaper(value) ? value : "";
    wallpaperReady = true;
    restoreWallpaper();
  }
  chrome.storage.local.get("dpWallpaper", data => {
    if (chrome.runtime.lastError) { console.warn("[Discord+] Background storage:", chrome.runtime.lastError.message); return; }
    if (!wallpaperReady) applyWallpaper(data.dpWallpaper);
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.dpWallpaper) applyWallpaper(changes.dpWallpaper.newValue);
  });
  const wallpaperGuard = new MutationObserver(restoreWallpaper);
  wallpaperGuard.observe(document.documentElement, {attributes:true,attributeFilter:["class","style"]});
  async function saveWallpaper(value) {
    await chrome.storage.local.set({dpWallpaper: value});
    applyWallpaper(value);
  }
  function wallpaperSettings(section) {
    const row = el("div", "dp-wallpaper-actions");
    const upload = el("button", "dp-native-button", "Upload background");
    const remove = el("button", "dp-native-button", "Remove background");
    const input = el("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp";
    input.hidden = true;
    upload.type = remove.type = "button";
    const status = el("p", "dp-description", wallpaper ? "Custom background active." : "No custom background selected.");
    status.setAttribute("role", "status");
    status.classList.add("dp-wallpaper-status");
    status.classList.toggle("dp-wallpaper-active", Boolean(wallpaper));
    remove.disabled = !wallpaper;
    row.append(upload, remove, input);
    section.append(row, status);
    upload.onclick = () => input.click();
    remove.onclick = async () => {
      try { await saveWallpaper("");await chrome.storage.local.remove("dpCustomIcons"); remove.disabled = true; status.textContent = "Background removed."; status.classList.remove("dp-wallpaper-active"); }
      catch { status.textContent = "Could not remove background."; }
    };
    input.onchange = async () => {
      const file = input.files[0];
      input.value = "";
      if (!file) return;
      if (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size > 20000000) {
        status.textContent = "Choose a PNG, JPEG or WebP image under 20 MB."; return;
      }
      upload.disabled = true;
      try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#202126";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        const value = canvas.toDataURL("image/jpeg", .82);
        if (!validWallpaper(value)) throw Error("Image is too large after compression.");
        const dialog = el("dialog", "dp-wallpaper-dialog");
        const header = el("div", "dp-wallpaper-header");
        const close = el("button", "dp-wallpaper-close", "×");
        close.type = "button"; close.setAttribute("aria-label", "Close preview");
        header.append(el("h3", "", "Preview background"), close);
        const preview = el("div", "dp-wallpaper-preview");
        preview.style.setProperty("--dp-preview-image", 'url("' + value + '")');
        const guilds = el("div", "dp-wallpaper-guilds");
        for (const label of ["D+", "G", "F"]) guilds.append(el("span", "", label));
        const channels = el("div", "dp-wallpaper-channels");
        channels.append(el("strong", "", "Discord+"), el("span", "", "# general"), el("span", "", "# announcements"), el("span", "", "# media"));
        const chat = el("div", "dp-wallpaper-chat");
        chat.append(el("strong", "", "# general"), el("p", "", "Alex · Today"), el("span", "", "Your new background looks great!"), el("div", "dp-wallpaper-compose", "Message #general"));
        const members = el("div", "dp-wallpaper-members");
        members.append(el("strong", "", "ONLINE — 2"), el("span", "", "● Alex"), el("span", "", "● Jamie"));
        preview.append(guilds, channels, chat, members);
        const footer = el("div", "dp-wallpaper-actions");
        const cancel = el("button", "dp-native-button", "Cancel");
        const apply = el("button", "dp-native-button dp-wallpaper-apply", "Apply background");
        cancel.type = apply.type = "button";
        footer.append(cancel, apply);
        dialog.append(header, el("p", "dp-description", "Preview only. Your current background will not change until you apply."), preview, footer);
        document.body.append(dialog);
        dialog.addEventListener("close", () => dialog.remove(), {once:true});
        const dismiss = () => {
          if (dialog.classList.contains("dp-wallpaper-leaving")) return;
          dialog.classList.add("dp-wallpaper-leaving");
          setTimeout(() => { if (dialog.open) dialog.close(); }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 160);
        };
        close.onclick = cancel.onclick = dismiss;
        dialog.addEventListener("cancel", event => { event.preventDefault(); dismiss(); });
        dialog.onclick = event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dismiss(); } };
        apply.onclick = async () => {
          apply.disabled = true;
          try { await saveWallpaper(value); remove.disabled = false; status.textContent = "Custom background active."; status.classList.add("dp-wallpaper-active"); dismiss(); }
          catch { status.textContent = "Could not save background."; apply.disabled = false; dialog.close(); }
        };
        dialog.showModal();
        requestAnimationFrame(() => dialog.classList.add("dp-wallpaper-visible"));
      } catch (error) { status.textContent = error.message || "Could not open image."; }
      finally { upload.disabled = false; }
    };
  }


  // Local sound library. Native Discord audio is not intercepted.
  const soundKey = "dpSoundLibrary";
  const soundGroups = [
    ["Notifications", [["message","Message notification"],["mention","Mention notification"]]],
    ["Calls", [["incoming","Incoming call"],["outgoing","Outgoing ringtone"],["join","Voice channel join"],["leave","Voice channel leave"]]],
    ["Interface", [["click","Button click"]]]
  ];
  let soundLibrary = {};
  let soundMappings = {};
  chrome.storage.local.get("dpSoundMappings").then(result => {
    soundMappings = result.dpSoundMappings || {};
    document.dispatchEvent(new CustomEvent("dp-sound-mappings",{detail:soundMappings}));
  });
  document.addEventListener("dp-sound-learned", event => {
    const {url,id} = event.detail || {};
    if (typeof url !== "string" || !/^https:\/\/(discord\.com|cdn\.discordapp\.com)\/assets\//.test(url) || !soundGroups.some(([,entries]) => entries.some(([key]) => key === id))) return;
    soundMappings[url] = id;
    chrome.storage.local.set({dpSoundMappings:soundMappings}).catch(console.warn);
    document.dispatchEvent(new CustomEvent("dp-sound-mapping-updated",{detail:id}));
  });
  let soundPreview = null;

  let soundContext;
  const decodedSounds = new Map();
  function getSoundContext() {
    if (!soundContext || soundContext.state === "closed") soundContext = new AudioContext();
    return soundContext;
  }
  async function decodeSound(data, context) {
    if (decodedSounds.has(data)) return decodedSounds.get(data);
    const bytes = Uint8Array.from(atob(data.slice(data.indexOf(",")+1)), c => c.charCodeAt(0));
    const buffer = await context.decodeAudioData(bytes.buffer);
    if (decodedSounds.size >= 8) decodedSounds.clear();
    decodedSounds.set(data, buffer);
    return buffer;
  }
  function playLocalSound(item, onEnd = () => {}) {
    const context = getSoundContext();
    const resumed = context.resume();
    let source, stopped = false;
    const gain = context.createGain();
    gain.gain.value = Math.max(0, Math.min(1, (item.volume ?? 50)/100));
    gain.connect(context.destination);
    const player = {
      paused:false,
      pause() {
        if (stopped) return;
        stopped = true;
        this.paused = true;
        try { source?.stop(); } catch {}
        gain.disconnect();
        onEnd();
      },
      setVolume(value) { gain.gain.value = value; }
    };
    player.ready = Promise.all([resumed, decodeSound(item.data,context)]).then(([,buffer]) => {
      if (stopped) return;
      source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      source.onended = () => player.pause();
      source.start();
    }).catch(error => { player.pause(); throw error; });
    return player;
  }

  function syncSounds() {
    document.dispatchEvent(new CustomEvent("dp-sound-config", {detail:soundLibrary}));
  }
  document.addEventListener("dp-sound-ready", syncSounds);
  chrome.storage.local.get(soundKey).then(result => {
    soundLibrary = result[soundKey] || {};
    syncSounds();
  }).catch(console.warn);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[soundKey]) {
      soundLibrary = changes[soundKey].newValue || {};
      syncSounds();
    }
  });
  async function saveSound(id, value) {
    const result = await chrome.storage.local.get(soundKey);
    const next = {...(result[soundKey] || {})};
    if (value) next[id] = value;
    else delete next[id];
    await chrome.storage.local.set({[soundKey]:next});
    soundLibrary = next;
    syncSounds();
  }
  document.addEventListener("click", event => {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    if (event.target.closest("#dp-settings-panel, #dp-sidebar-entry")) return;
    if (!event.target.closest("button, [role=button]")) return;
    const item = soundLibrary.click;
    if (!item?.enabled || !item.data) return;
    playLocalSound(item).ready.catch(console.warn);
  });
  function soundsSettings() {
    const wrap = el("div", "dp-personal dp-sounds");
    wrap.append(el("p", "dp-sounds-description", "Customize notification, call and interface sounds. Audio files are stored locally on this device."));
    const refreshers = [];
    for (const [title, entries] of soundGroups) {
      const group = el("section", "dp-section");
      const descriptions = {
        Notifications: "Choose sounds for messages and mentions.",
        Calls: "Personalize ringtones and voice channel sounds.",
        Interface: "Add feedback when interacting with Discord."
      };
      group.append(el("h3", "", title), el("p", "dp-description dp-sound-group-description", descriptions[title]));
      const rows = el("div", "dp-sound-list");
      group.append(rows);
      for (const [id, label] of entries) {
        const row = el("div", "dp-sound-row");
        const info = el("div", "dp-sound-info");
        const name = el("strong", "", label);
        const status = el("p", "dp-description", "Default sound");
        info.append(name, status);
        const controls = el("div", "dp-sound-controls");
        const file = el("input");
        file.type = "file";
        file.accept = "audio/*,.mp3,.ogg,.wav,.m4a,.aac,.flac,.webm";
        file.hidden = true;
        const upload = el("button", "dp-native-button", "Upload");
        const play = el("button", "dp-native-button", "Preview");
        const reset = el("button", "dp-native-button", "Reset");
        const learn = el("button", "dp-native-button", "Detect original");
        learn.title = "Detect the next native Discord asset sound. Trigger only the sound you want to replace.";
        learn.onclick = () => {
          document.dispatchEvent(new CustomEvent("dp-sound-learn",{detail:id}));
          status.textContent = "Waiting for original sound…";
          setTimeout(() => { document.dispatchEvent(new CustomEvent("dp-sound-learn",{detail:null})); if (status.textContent === "Waiting for original sound…") status.textContent = "No sound detected. Try again."; },20000);
        };
        document.addEventListener("dp-sound-mapping-updated", event => { if (event.detail === id && row.isConnected) status.textContent = "Original sound detected"; });
        const volume = el("input");
        volume.type = "range";
        volume.min = "0";
        volume.max = "100";
        volume.setAttribute("aria-label", label + " volume");
        const volumeLabel = el("span","dp-sound-volume","50%");
        const toggle = el("input");
        toggle.type = "checkbox";
        const toggleLabel = el("label", "dp-sound-toggle", "Enable");
        toggleLabel.prepend(toggle);
        function refresh() {
          const item = soundLibrary[id];
          status.textContent = item ? item.name + (item.duration ? " · " + item.duration.toFixed(1) + "s" : "") : "Default sound";
          row.classList.toggle("dp-sound-active", Boolean(item?.enabled));
          row.classList.toggle("dp-sound-custom", Boolean(item));
          play.disabled = reset.disabled = volume.disabled = !item;
          volume.value = String(item?.volume ?? 50);
          volumeLabel.textContent = volume.value + "%";
          toggle.checked = Boolean(item?.enabled);
          toggle.disabled = !item;
        }
        async function change(value) {
          try { await saveSound(id, value); refresh(); }
          catch { refresh(); status.textContent = "Could not save. Storage may be full."; }
        }
        upload.onclick = () => file.click();
        file.onchange = async () => {
          const selected = file.files?.[0];
          file.value = "";
          if (!selected) return;
          const isCall = id === "incoming" || id === "outgoing";
          const maxBytes = isCall ? 6000000 : 750000;
          const maxDuration = isCall ? 120 : 30;
          if (selected.size > maxBytes) {
            status.textContent = isCall ? "Choose an audio file smaller than 6 MB." : "Choose an audio file smaller than 750 KB.";
            return;
          }
          upload.disabled = true;
          try {
            let data = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = reject;
              reader.readAsDataURL(selected);
            });
            const extension = selected.name.split(".").pop().toLowerCase();
            const mime = {m4a:"audio/mp4",aac:"audio/aac",mp3:"audio/mpeg",ogg:"audio/ogg",wav:"audio/wav",flac:"audio/flac",webm:"audio/webm"}[extension];
            if (mime || !data.startsWith("data:audio/")) data = "data:" + (mime || "audio/mpeg") + ";base64," + data.slice(data.indexOf(",")+1);
            const decoded = await decodeSound(data,getSoundContext());
            if (decoded.duration > maxDuration) throw new Error("Maximum duration: " + maxDuration + " seconds.");
            await change({name:selected.name,data,volume:soundLibrary[id]?.volume ?? 50,enabled:soundLibrary[id]?.enabled ?? false,duration:decoded.duration});
          } catch (error) {
            status.textContent = error.message || "Unsupported audio file.";
          } finally { upload.disabled = false; }
        };
        play.onclick = () => {
          if (soundPreview && !soundPreview.paused && play.dataset.playing === "true") {
            soundPreview.pause(); return;
          }
          soundPreview?.pause();
          const item = soundLibrary[id];
          if (!item) return;
          play.textContent = "Stop";
          play.dataset.playing = "true";
          row.classList.add("dp-sound-playing");
          const finish = () => {
            play.textContent = "Preview";
            play.dataset.playing = "false";
            row.classList.remove("dp-sound-playing");
          };
          try {
            soundPreview = playLocalSound({...item,volume:Number(volume.value)},finish);
            soundPreview.ready.catch(error => {
              status.textContent = "Playback failed: " + (error.message || error.name);
            });
          } catch (error) {
            finish();
            status.textContent = "Playback failed: " + error.message;
          }
        };
        reset.onclick = () => { soundPreview?.pause(); change(null); };
        volume.oninput = () => {
          volumeLabel.textContent = volume.value + "%";
          if (play.dataset.playing === "true") soundPreview?.setVolume(Number(volume.value)/100);
        };
        volume.onchange = () => {
          if (soundLibrary[id]) change({...soundLibrary[id],volume:Number(volume.value)});
        };
        toggle.onchange = () => {
          if (soundLibrary[id]) change({...soundLibrary[id],enabled:toggle.checked});
        };
        const actions = el("div", "dp-sound-actions");
        const level = el("div", "dp-sound-level");
        const top = el("div", "dp-sound-top");
        toggleLabel.lastChild.textContent = "";
        toggle.setAttribute("aria-label", "Enable " + label);
        top.append(info, toggleLabel);
        actions.append(file, upload, play, reset);
        if (id !== "click") actions.append(learn);
        level.append(el("span", "dp-sound-level-label", "Volume"), volume, volumeLabel);
        controls.append(actions, level);
        row.append(top, controls);
        rows.append(row);
        refreshers.push(refresh);
        refresh();
      }
      wrap.append(group);
    }
    chrome.storage.local.get(soundKey).then(result => {
      soundLibrary = result[soundKey] || {};
      refreshers.forEach(refresh => refresh());
    }).catch(console.warn);
    return wrap;
  }

  function personalization(){
    const wrap=el("div","dp-personal");
    const group=(title,desc)=>{const s=el("section","dp-section");s.append(el("h3","",title),el("p","dp-description",desc));wrap.append(s);return s;};
    const t=group("Custom Themes","Choose a local color theme for your Discord interface.");
    const cards=el("div","dp-theme-grid");
    for(const [name,p] of Object.entries({...themes,Custom:custom.colors})){
      const b=el("button","dp-theme-card");b.type="button";b.setAttribute("aria-pressed",String(state.theme===name));
      const preview=el("div","dp-theme-preview");const colors=p||["#202126","#2b2d31","#383a40"];colors.forEach((v,i)=>preview.style.setProperty("--p"+i,v));
      if(name==="Custom"){preview.style.background="linear-gradient(120deg,#ef5350 0%,#36c98b 50%,#4387ff 100%)";["#0004","#0002","transparent"].forEach((v,i)=>preview.style.setProperty("--p"+i,v));}preview.append(el("i"),el("i"),el("i"));b.append(preview,el("span","",name));b.onclick=()=>{savePersonal("theme",name);cards.querySelectorAll("button").forEach(n=>n.setAttribute("aria-pressed",String(n===b)));;editor.hidden=name!=="Custom";};cards.append(b);
    }t.append(cards);
    const editor=themeEditor(cards);editor.hidden=state.theme!=="Custom";t.append(editor);
    const backgroundGroup=group("Custom Background","Upload a local image and preview it before applying.");
    backgroundGroup.querySelector("h3").append(el("span","dp-new-tag","NEW"));
    wallpaperSettings(backgroundGroup);
    const iconsGroup=group("Custom Icons","Personalize your Home icon and individual server icons.");
    iconsGroup.querySelector("h3").append(el("span","dp-new-tag","NEW"));
    iconSettings(iconsGroup);
    const statusGroup=group("Custom Status Colors","Customize the colors of Discord’s four presence indicators.");
    statusGroup.querySelector("h3").append(el("span","dp-new-tag","NEW"));
    statusColorSettings(statusGroup);
    const a=group("Accent Color","Personalize buttons and highlights with your own color.");
    const picker=el("div","dp-picker");const sv=el("div","dp-sv");const dot=el("span","dp-picker-dot");sv.append(dot);const hue=el("div","dp-hue");const hd=el("span","dp-hue-dot");hue.append(hd);
    const row=el("div","dp-picker-row");const hex=el("input","dp-hex");hex.type="text";hex.maxLength=7;hex.setAttribute("aria-label","HEX color");const sw=el("span","dp-swatch");const reset=el("button","dp-native-button","Reset to Original");reset.type="button";row.append(sw,hex,reset);
    let H=235,S=.64,V=.95;
    function fromHex(x){const [r,g,b]=x.slice(1).match(/../g).map(v=>parseInt(v,16)/255);const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;V=max;S=max?d/max:0;H=d?60*(max===r?((g-b)/d+6)%6:max===g?(b-r)/d+2:(r-g)/d+4):0;}
    function toHex(){const f=n=>{const k=(n+H/60)%6;return Math.round(255*(V-V*S*Math.max(0,Math.min(k,4-k,1)))).toString(16).padStart(2,"0");};return "#"+f(5)+f(3)+f(1);}
    function draw(){sv.style.backgroundColor="hsl("+H+" 100% 50%)";dot.style.left=S*100+"%";dot.style.top=(1-V)*100+"%";hd.style.left=H/360*100+"%";hex.value=toHex();sw.style.background=hex.value;}
    function drag(n,fn){const update=e=>{const r=n.getBoundingClientRect();fn(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height)));draw();};n.onpointerdown=e=>{n.setPointerCapture(e.pointerId);update(e);};n.onpointermove=e=>{if(n.hasPointerCapture(e.pointerId))update(e);};n.onpointerup=e=>{update(e);savePersonal("accent",toHex());};}
    drag(sv,(x,y)=>{S=x;V=1-y;});drag(hue,x=>{H=x*359.99;});
    hex.onchange=()=>{if(/^#[0-9a-f]{6}$/i.test(hex.value)){fromHex(hex.value);savePersonal("accent",hex.value);draw();}else draw();};
    reset.onclick=()=>{savePersonal("accent","");fromHex("#5865f2");draw();};
    const presets=el("div","dp-swatches");for(const color of ["#5865f2","#a855f7","#ec4899","#ef4444","#f59e0b","#22c55e","#06b6d4"]){const b=el("button","dp-color-swatch");b.type="button";b.style.background=color;b.setAttribute("aria-label",color);b.onclick=()=>{fromHex(color);savePersonal("accent",color);draw();};presets.append(b);}
    fromHex(/^#[0-9a-f]{6}$/i.test(state.accent)?state.accent:"#5865f2");draw();picker.append(sv,hue,row,presets);a.append(picker);
    const font=group("Custom Font","Choose the typeface used throughout Discord.");
    const menu=el("div","dp-font-menu");const trigger=el("button","dp-font-trigger",state.font+"  ▾");trigger.type="button";trigger.setAttribute("aria-expanded","false");const list=el("div","dp-font-list");list.hidden=true;
    const sample=el("div","dp-font-sample","The quick brown fox jumps over the lazy dog. 0123456789");sample.style.fontFamily=fonts[state.font]||"";
    trigger.onclick=()=>{list.hidden=!list.hidden;trigger.setAttribute("aria-expanded",String(!list.hidden));};
    const search=el("input","dp-font-search");
    search.type="search";search.placeholder="Search fonts";search.setAttribute("aria-label","Search fonts");
    const options=el("div","dp-font-options");
    const note=el("small","dp-font-note","Fonts use your device's installed typefaces. Unavailable fonts use a fallback.");
    function renderFonts(){
      options.replaceChildren();
      const query=search.value.trim().toLowerCase();
      for(const [category,names] of Object.entries({"System":["Default"],...fontGroups})){
        const matches=names.filter(name=>name.toLowerCase().includes(query));
        if(!matches.length)continue;
        options.append(el("div","dp-font-category",category));
        for(const name of matches){
          const family=fonts[name], b=el("button","dp-font-option",name);
          b.type="button";b.style.fontFamily=family;
          b.setAttribute("aria-pressed",String(state.font===name));
          b.onclick=()=>{savePersonal("font",name);trigger.textContent=name+"  ▾";sample.style.fontFamily=family;list.hidden=true;trigger.setAttribute("aria-expanded","false");renderFonts();};
          options.append(b);
        }
      }
      if(!options.children.length)options.append(el("div","dp-font-category","No matching fonts"));
    }
    search.oninput=renderFonts;
    list.append(search,options,note);renderFonts();
    menu.append(trigger,list);font.append(menu,sample);
    const resetAll=el("button","dp-native-button","Reset all personalization");resetAll.type="button";resetAll.onclick=async()=>{try{await saveWallpaper("");}catch{return;}Object.assign(state,defaults);custom=structuredClone(customDefault);savePersonal("theme","Default");renderPanel();};wrap.append(resetAll);return wrap;
  }


  let customIcons = {};
  let serverNames={};
  const serverNameCache="dpVerifiedServerNames";
  chrome.storage.local.get(serverNameCache,d=>{serverNames={...(d[serverNameCache]||{}),...serverNames};});
  document.addEventListener("dp-server-names-ready",()=>{
    for(const n of document.querySelectorAll("[data-dp-guild-name]")){
      const key=iconKey(n),name=n.getAttribute("data-dp-guild-name");
      if(key&&key!=="home"&&name&&name.length<=100)serverNames[key]=name;
    }
    chrome.storage.local.set({[serverNameCache]:serverNames});
    document.querySelectorAll(".dp-server-picker").forEach(n=>n.dispatchEvent(new Event("dp-names-changed")));
  });
  const iconSelector = '[data-list-item-id^="guildsnav___"], a[href="/channels/@me"]';
  function iconKey(node) {
    if(node.matches('a[href="/channels/@me"]'))return "home";
    const id = node.getAttribute("data-list-item-id")?.split("___")[1];
    return id === "@me" || id === "home" ? "home" : /^\d+$/.test(id || "") ? id : null;
  }
  function applyIcons() {
    for (const node of document.querySelectorAll(iconSelector)) {
      const key = iconKey(node), image = customIcons[key];
      const target = node.querySelector('img[class*="icon_"]:not(.dp-custom-icon-overlay),[class*="childWrapper_"],[class*="acronym_"]') || node.querySelector('img:not(.dp-custom-icon-overlay)') || (key==="home"?node.querySelector('svg') : null);
      if (!target) continue;
      const host = target instanceof HTMLImageElement || target instanceof SVGElement ? target.parentElement : target;
      if (!host) continue;
      let overlay = host.querySelector(":scope > .dp-custom-icon-overlay");
      if (!image) { overlay?.remove(); host.classList.remove("dp-icon-replaced"); continue; }
      host.classList.add("dp-icon-replaced");
      if (!overlay) { overlay = el("img","dp-custom-icon-overlay"); overlay.alt=""; host.append(overlay); }
      if (overlay.getAttribute("src") !== image) overlay.src=image;
    }
  }
  chrome.storage.local.get("dpCustomIcons", data => {customIcons=data.dpCustomIcons || {};applyIcons();});
  chrome.storage.onChanged.addListener((changes,area)=>{if(area==="local"&&changes.dpCustomIcons){customIcons=changes.dpCustomIcons.newValue||{};applyIcons();}});
  let iconFrame=0;
  new MutationObserver(()=>{if(!iconFrame)iconFrame=requestAnimationFrame(()=>{iconFrame=0;applyIcons();});}).observe(document.documentElement,{childList:true,subtree:true});
  async function storeIcon(key,image) {
    const next={...customIcons};if(image)next[key]=image;else delete next[key];
    await chrome.storage.local.set({dpCustomIcons:next});customIcons=next;applyIcons();
  }
  function iconSettings(section) {
    const grid=el("div","dp-icon-grid");
    const servers=[...document.querySelectorAll(iconSelector)].filter(n=>/^\d+$/.test(iconKey(n)||""));
    const select=el("div","dp-server-picker");
    const trigger=el("button","dp-native-button dp-server-trigger","Select a server");
    trigger.type="button";trigger.setAttribute("aria-expanded","false");
    const list=el("div","dp-server-options");list.hidden=true;
    const search=el("input","dp-font-search");search.placeholder="Search servers";search.type="search";
    const options=el("div","dp-server-results");
    list.append(search,options);select.append(trigger,list);
    const current=location.pathname.match(/\/channels\/(\d+)/)?.[1];
    select.value=servers.some(n=>iconKey(n)===current)?current:"";
    function serverName(n){
      const key=iconKey(n);
      const verified=n.getAttribute("data-dp-guild-name")||serverNames[key];
      if(verified)return verified;
      const currentId=location.pathname.match(/\/channels\/(\d+)/)?.[1];
      const header=currentId===key?document.querySelector('[class*="sidebar_"] [class*="header_"] [class*="name_"],[class*="sidebar_"] [class*="guildName_"]')?.textContent?.trim():null;
      return header||"Unknown server";
    }
    select.addEventListener("dp-names-changed",()=>{
      const selected=[...document.querySelectorAll(iconSelector)].find(n=>iconKey(n)===select.value);
      if(selected)trigger.textContent=serverName(selected);
      if(!list.hidden)renderServers();
    });
    function renderServers(){
      options.replaceChildren();
      const nodes=[...document.querySelectorAll(iconSelector)].filter(n=>/^\d+$/.test(iconKey(n)||""));
      for(const n of nodes){
        const key=iconKey(n),name=serverName(n);
        if(!name.toLowerCase().includes(search.value.toLowerCase()))continue;
        const button=el("button","dp-server-option");button.type="button";
        const icon=el("span","dp-server-thumb"),src=customIcons[key]||n.querySelector("img:not(.dp-custom-icon-overlay)")?.src;
        if(src){const img=el("img");img.src=src;img.alt="";icon.append(img);}else icon.textContent=name.slice(0,2);
        button.append(icon,el("span","",name));button.setAttribute("aria-pressed",String(select.value===key));
        button.onclick=()=>{select.value=key;trigger.textContent=name;list.hidden=true;trigger.setAttribute("aria-expanded","false");select.onchange?.();};
        options.append(button);
      }
      if(!options.children.length)options.append(el("small","","No servers found. Open your server folders to show more."));
    }
    const selected=servers.find(n=>iconKey(n)===select.value);if(selected)trigger.textContent=serverName(selected);
    trigger.onclick=()=>{list.hidden=!list.hidden;trigger.setAttribute("aria-expanded",String(!list.hidden));if(!list.hidden){renderServers();document.dispatchEvent(new Event("dp-request-server-names"));search.focus();}};
    search.oninput=renderServers;
    function card(label,keyFor,extra) {
      const card=el("div","dp-icon-card"), preview=el("div","dp-icon-sample"), actions=el("div","dp-icon-actions");
      const change=el("button","dp-native-button","Change"),reset=el("button","dp-native-button","Reset"),file=el("input");
      change.type=reset.type="button";file.type="file";file.accept="image/png,image/jpeg,image/webp";file.hidden=true;
      const status=el("small","dp-icon-status");
      function refresh(){const key=keyFor();preview.replaceChildren();const original=[...document.querySelectorAll(iconSelector)].find(n=>iconKey(n)===key)?.querySelector("img:not(.dp-custom-icon-overlay)")?.src;const src=customIcons[key]||original;if(src){const img=el("img");img.src=src;img.alt="";preview.append(img);}else if(key==="home"){
        const home=[...document.querySelectorAll(iconSelector)].find(n=>iconKey(n)==="home");
        const art=home?.querySelector('img:not(.dp-custom-icon-overlay),svg');
        if(art){const copy=art.cloneNode(true);copy.removeAttribute("id");copy.setAttribute("aria-hidden","true");preview.append(copy);}
        else {const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 24 24");const path=document.createElementNS(svg.namespaceURI,"path");path.setAttribute("fill","currentColor");path.setAttribute("d","M19.7 5.2a18 18 0 0 0-4.4-1.4l-.6 1.2a16 16 0 0 0-5.4 0l-.6-1.2a18 18 0 0 0-4.4 1.4C1.5 9.3.8 13.3 1.2 17.2a18 18 0 0 0 5.4 2.8l1.2-2a11 11 0 0 1-1.8-.9l.4-.3a13 13 0 0 0 11.2 0l.4.3-1.8.9 1.2 2a18 18 0 0 0 5.4-2.8c.5-4.5-.8-8.5-3.1-12zM8.5 14.8c-1.1 0-2-1-2-2.2s.9-2.2 2-2.2 2 1 2 2.2-.9 2.2-2 2.2zm7 0c-1.1 0-2-1-2-2.2s.9-2.2 2-2.2 2 1 2 2.2-.9 2.2-2 2.2z");svg.append(path);preview.append(svg);}
      }else preview.textContent="#";change.disabled=!key;reset.disabled=!customIcons[key];}
      change.onclick=()=>file.click();
      reset.onclick=async()=>{try{await storeIcon(keyFor(),"");refresh();}catch(e){status.textContent=e.message;}};
      file.onchange=async()=>{const f=file.files[0];file.value="";if(!f)return;try{if(f.size>8*1024*1024||!["image/png","image/jpeg","image/webp"].includes(f.type))throw Error("Choose a PNG, JPEG or WebP under 8 MB.");const key=keyFor();if(!key)throw Error("Select a server first.");const bitmap=await createImageBitmap(f);editIcon(key,bitmap,refresh);}catch(e){status.textContent=e.message;}};
      card.append(el("strong","",label));if(extra){card.append(extra);extra.onchange=refresh;}card.append(preview,actions,file,status);actions.append(change,reset);refresh();return card;
    }
    grid.append(card("Home Icon",()=>"home"),card("Server Icon",()=>select.value,select));section.append(grid);
  }
  function editIcon(key,bitmap,onSaved) {
    const dialog=el("dialog","dp-icon-dialog"), canvas=el("canvas"), controls=el("div","dp-icon-controls"),actions=el("div","dp-icon-actions");
    canvas.width=canvas.height=256;
    let zoom=1,x=0,y=0;
    const draw=()=>{const ctx=canvas.getContext("2d"),size=canvas.width;ctx.clearRect(0,0,size,size);const scale=Math.max(size/bitmap.width,size/bitmap.height)*zoom;const w=bitmap.width*scale,h=bitmap.height*scale;ctx.drawImage(bitmap,(size-w)/2+x*Math.max(0,w-size)/2,(size-h)/2+y*Math.max(0,h-size)/2,w,h);};
    const range=el("input"),label=el("label","","Zoom");
    range.type="range";range.min=1;range.max=4;range.step=.01;range.value=1;
    const clamp=v=>Math.max(-1,Math.min(1,v));
    function setZoom(v){zoom=Math.max(1,Math.min(4,v));range.value=zoom;draw();}
    range.oninput=()=>setZoom(Number(range.value));label.append(range);controls.append(label);
    canvas.addEventListener("wheel",e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.002));},{passive:false});
    let drag=null;
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY};canvas.classList.add("dragging");};
    canvas.onpointermove=e=>{if(!drag)return;const size=canvas.width,ratio=size/canvas.getBoundingClientRect().width,scale=Math.max(size/bitmap.width,size/bitmap.height)*zoom;const w=bitmap.width*scale,h=bitmap.height*scale;if(w>size)x=clamp(x+2*(e.clientX-drag.x)*ratio/(w-size));if(h>size)y=clamp(y+2*(e.clientY-drag.y)*ratio/(h-size));drag={x:e.clientX,y:e.clientY};draw();};
    canvas.onlostpointercapture=()=>{drag=null;canvas.classList.remove("dragging");};
    const center=el("button","dp-native-button","Reset crop");center.type="button";center.onclick=()=>{x=y=0;setZoom(1);};controls.append(center);
    const cancel=el("button","dp-native-button","Cancel"),save=el("button","dp-native-button dp-wallpaper-apply","Save icon"),status=el("small","dp-icon-status");
    cancel.type=save.type="button";cancel.onclick=()=>dialog.close();save.onclick=async()=>{save.disabled=true;try{await storeIcon(key,canvas.toDataURL("image/png"));onSaved();dialog.close();}catch(e){status.textContent=e.message;save.disabled=false;}};
    actions.append(cancel,save);dialog.append(el("h2","","Preview icon"),el("p","","Drag to reposition. Scroll to zoom."),canvas,controls,status,actions);document.body.append(dialog);dialog.addEventListener("close",()=>{bitmap.close();dialog.remove();},{once:true});dialog.addEventListener("click",e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();}});draw();dialog.showModal();
  }

  const statusDefaults={online:"#23a55a",idle:"#f0b232",dnd:"#f23f43",offline:"#80848e"};
  const statusLabels={online:"Online",idle:"Idle",dnd:"Do Not Disturb",offline:"Offline"};
  let statusColors={};
  function applyStatusColors(){
    let style=document.getElementById("dp-status-colors");
    if(!style){style=el("style");style.id="dp-status-colors";document.head.append(style);}
    style.textContent=Object.entries(statusColors).filter(([key,color])=>key in statusDefaults&&validColor(color)).map(([key,color])=>{
      const names=key==="offline"?["offline","invisible"]:[key];
      const selectors=names.flatMap(name=>[
        'rect[mask*="status-'+name+'"]','circle[mask*="status-'+name+'"]',
        '[class*="status_"] rect[fill="var(--status-'+name+')"]',
        'svg[class*="status_"] [fill="var(--status-'+name+')"]'
      ]);
      return ':root:root{--status-'+key+':'+color+'!important;--status-'+key+'-color:'+color+'!important;'+(key==="offline"?'--status-invisible:'+color+'!important;':'')+'}'+selectors.join(",")+'{fill:'+color+'!important}';
    }).join("\n");
  }
  chrome.storage.local.get("dpStatusColors",d=>{statusColors=d.dpStatusColors||{};applyStatusColors();});
  chrome.storage.onChanged.addListener((changes,area)=>{if(area==="local"&&changes.dpStatusColors){statusColors=changes.dpStatusColors.newValue||{};applyStatusColors();}});
  function statusColorSettings(section){
    const draft={...statusDefaults,...statusColors},grid=el("div","dp-status-grid"),actions=el("div","dp-status-actions"),notice=el("small","dp-status-notice");
    const apply=el("button","dp-native-button dp-wallpaper-apply","Apply colors"),reset=el("button","dp-native-button","Reset to Original");
    apply.type=reset.type="button";notice.setAttribute("role","status");
    const ns="http://www.w3.org/2000/svg";
    function svgNode(tag,attrs){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;}
    let active=null;
    function closePicker(){if(active){active.hidePopover();active=null;}}
    for(const key of Object.keys(statusDefaults)){
      const card=el("div","dp-status-card"),svg=svgNode("svg",{viewBox:"0 0 24 24","aria-hidden":"true"});
      const maskId="dp-status-preview-"+key;
      const mask=svgNode("mask",{id:maskId});mask.append(svgNode("rect",{width:24,height:24,fill:"white"}));
      if(key==="idle")mask.append(svgNode("circle",{cx:7,cy:6,r:8,fill:"black"}));
      if(key==="dnd")mask.append(svgNode("rect",{x:5,y:10,width:14,height:4,rx:2,fill:"black"}));
      if(key==="offline")mask.append(svgNode("circle",{cx:12,cy:12,r:5,fill:"black"}));
      const shape=svgNode("circle",{cx:12,cy:12,r:11,fill:draft[key],mask:"url(#"+maskId+")"});svg.append(mask,shape);
      const trigger=el("button","dp-status-trigger"),sw=el("span","dp-swatch"),value=el("span"),chevron=el("span","","▾");
      trigger.type="button";trigger.append(sw,value,chevron);trigger.setAttribute("aria-expanded","false");
      const picker=el("div","dp-picker dp-status-popover");picker.setAttribute("popover","auto");
      const sv=el("div","dp-sv"),dot=el("span","dp-picker-dot"),hue=el("div","dp-hue"),hd=el("span","dp-hue-dot"),hex=el("input","dp-hex");
      sv.append(dot);hue.append(hd);picker.append(sv,hue,hex);
      hex.maxLength=7;hex.setAttribute("aria-label",statusLabels[key]+" HEX color");
      trigger.onclick=()=>{if(picker.matches(":popover-open")){closePicker();return;}closePicker();const rect=trigger.getBoundingClientRect();picker.style.left=Math.max(8,Math.min(rect.left,innerWidth-240))+"px";picker.style.top=Math.max(8,Math.min(rect.bottom+8,innerHeight-245))+"px";picker.showPopover();active=picker;};
      picker.addEventListener("toggle",()=>{const open=picker.matches(":popover-open");trigger.setAttribute("aria-expanded",String(open));if(!open&&active===picker)active=null;});
      let H=0,S=0,V=1;
      function read(color){const [r,g,b]=color.slice(1).match(/../g).map(x=>parseInt(x,16)/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;V=max;S=max?d/max:0;H=d?60*(max===r?((g-b)/d+6)%6:max===g?(b-r)/d+2:(r-g)/d+4):0;}
      function draw(){const f=n=>{const k=(n+H/60)%6;return Math.round(255*(V-V*S*Math.max(0,Math.min(k,4-k,1)))).toString(16).padStart(2,"0");};draft[key]="#"+f(5)+f(3)+f(1);shape.setAttribute("fill",draft[key]);hex.value=draft[key];sv.style.backgroundColor="hsl("+H+" 100% 50%)";dot.style.left=S*100+"%";dot.style.top=(1-V)*100+"%";hd.style.left=H/360*100+"%";sw.style.background=draft[key];value.textContent=draft[key].toUpperCase();}
      function drag(node,update){const move=e=>{const r=node.getBoundingClientRect();const clamp=v=>Math.max(0,Math.min(1,v));update(clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height));draw();notice.classList.remove("dp-status-active");notice.textContent="Unsaved changes";};node.onpointerdown=e=>{node.setPointerCapture(e.pointerId);move(e);};node.onpointermove=e=>{if(node.hasPointerCapture(e.pointerId))move(e);};}
      drag(sv,(x,y)=>{S=x;V=1-y;});drag(hue,x=>{H=x*360;});
      hex.onchange=()=>{if(validColor(hex.value)){read(hex.value);notice.classList.remove("dp-status-active");notice.textContent="Unsaved changes";}draw();};
      card.addEventListener("dp-status-reset",()=>{read(statusDefaults[key]);draw();});
      read(draft[key]);draw();card.append(svg,el("strong","",statusLabels[key]),trigger,picker);grid.append(card);
    }
    apply.onclick=async()=>{closePicker();apply.disabled=true;try{await chrome.storage.local.set({dpStatusColors:{...draft}});statusColors={...draft};applyStatusColors();notice.classList.add("dp-status-active");notice.textContent="Custom status colors active.";}catch{notice.classList.remove("dp-status-active");notice.textContent="Could not save colors.";}finally{apply.disabled=false;}};
    reset.onclick=async()=>{closePicker();try{await chrome.storage.local.remove("dpStatusColors");statusColors={};applyStatusColors();for(const card of grid.children)card.dispatchEvent(new Event("dp-status-reset"));notice.classList.remove("dp-status-active");notice.textContent="Original colors restored.";}catch{notice.textContent="Could not reset colors.";}};
    if(Object.keys(statusColors).length){notice.classList.add("dp-status-active");notice.textContent="Custom status colors active.";}
    actions.append(reset,apply);section.append(grid,actions,notice);
  }
  function createBrandLogo() {
    const img = el("img", "dp-brand-logo");
    img.src = chrome.runtime.getURL("assets/icons/icon-128.png");
    img.alt = "Discord+";
    img.width = 96; img.height = 96;
    return img;
  }
  async function openRequestedSettings(){
    const hash=location.hash;
    if(!["#discordplus-settings","#discordplus-changes"].includes(hash))return;
    for(let i=0;i<240;i++){
      if(location.hash!==hash)return;
      if(findAccount()&&getContentParent()){
        maybeInject();section="Overview";if(activeTab)renderPanel();else openPanel();
        if(activeTab){history.replaceState(history.state,"",location.pathname+location.search);if(hash==="#discordplus-changes")scrollToChanges();return;}
      }
      if(i%12===0&&!findAccount()){
        const gear=[...document.querySelectorAll('button,[role="button"]')].find(n=>/^(user settings|gebruikersinstellingen|user settings openen)$/i.test((n.getAttribute("aria-label")||n.getAttribute("title")||"").trim())&&n.getClientRects().length);
        gear?.click();
      }
      await new Promise(resolve=>setTimeout(resolve,250));
    }
  }
  function scrollToChanges() {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.getElementById("dp-latest-changelog")?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
    }));
  }
  async function showUpdateNotice() {
    if (document.getElementById("dp-update-notice")) return;
    const result = await chrome.runtime.sendMessage({type:"dp-claim-update"}).catch(() => null);
    if (!result?.version) return;
    const notice = el("aside","dp-update-notice");
    notice.id = "dp-update-notice";
    notice.setAttribute("role","status");
    const logo = createBrandLogo();
    const content = el("div","dp-update-content");
    const top = el("div","dp-update-top");
    top.append(el("span","dp-update-version","VERSION "+result.version));
    content.append(top,el("strong","","Discord+ has been updated!"),el("p","","New features and improvements are ready. See what’s changed."));
    const actions = el("div","dp-update-actions");
    const see = el("button","dp-native-button dp-wallpaper-apply","See changes");
    const close = el("button","dp-native-button","Close");
    see.type = close.type = "button";
    actions.append(see,close);content.append(actions);notice.append(logo,content);
    document.body.append(notice);
    const dismiss = () => {
      notice.classList.add("dp-update-leaving");
      setTimeout(() => notice.remove(),180);
    };
    close.onclick = dismiss;
    see.onclick = () => {
      dismiss();
      if (findAccount() && getContentParent()) {
        section="Overview";if(activeTab)renderPanel();else openPanel();scrollToChanges();
      } else {
        history.replaceState(history.state,"",location.pathname+location.search+"#discordplus-changes");
        openRequestedSettings().catch(console.warn);
      }
    };
  }
  openRequestedSettings().catch(console.warn);
  showUpdateNotice().catch(console.warn);

  function restoreAppearance(){if(!chrome.runtime?.id)return;applyPersonalization();restoreWallpaper();patchSettings();}
  window.addEventListener("popstate",restoreWallpaper);
  window.addEventListener("hashchange",restoreWallpaper);
  document.addEventListener("visibilitychange",restoreAppearance);
  window.addEventListener("focus",restoreAppearance);
  window.addEventListener("pageshow",()=>{if(!chrome.runtime?.id)return;observer.observe(document.documentElement,{childList:true,subtree:true});restoreAppearance();});
  chrome.storage.onChanged.addListener((changes,area)=>{if(area==="local"&&changes.dpPersonalization){const p=changes.dpPersonalization.newValue||defaults;custom=normalizeCustom(p.custom);Object.assign(state,{theme:p.theme==="Custom"||Object.hasOwn(themes,p.theme)?p.theme:"Default",accent:validColor(p.accent)?p.accent:"",font:Object.hasOwn(fonts,p.font)?p.font:"Default"});applyPersonalization();}});
  window.addEventListener("pagehide", () => observer.disconnect());
})();
