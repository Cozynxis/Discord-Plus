/* Discord+ — DOM-only, Chrome Web extension. No token, API or message access. */
(() => {
  "use strict";
  if (window.__discordPlusLoaded) return;
  window.__discordPlusLoaded = true;
  const extensionVersion = chrome.runtime.getManifest().version;
  const defaults = {theme:"Default",accent:"",font:"Default"};
  const names = {};
  const state = { ...defaults };
  let activeTab = false;
  let section = "Overview";
  const sections = ["Overview","Personalization"];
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
      document.getElementById("dp-sidebar-entry")?.remove();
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
    findSidebar()?.classList.add("dp-native-collapsed");
    renderPanel();
    selectTab(true);
  }
  function closePanel() {
    document.getElementById("dp-settings-panel")?.remove();
    if (previousPanel) {
      for (const {node,hidden,display} of previousPanel.children) { node.hidden=hidden; node.style.display=display; }
      if (previousPanel.title?.isConnected) previousPanel.title.textContent = previousPanel.titleText;
      previousPanel.target.closest('[role="dialog"]')?.classList.remove("dp-page-active");
      previousPanel = null;
    }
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
  function renderPanel() {
    if (!activeTab || !chrome.runtime?.id) return;
    const target = getContentParent();
    if (!target) { closePanel(); return; }
    document.getElementById("dp-settings-panel")?.remove();
    if (previousPanel?.title?.isConnected) previousPanel.title.textContent = "Discord+ Settings / " + section;
    const panel = el("section", "dp-panel");
    panel.id = "dp-settings-panel";
    const header = el("header", "dp-hero");
    header.append(el("span", "dp-version", "VERSION " + extensionVersion), el("h2", "", section), el("p", "", "Customize your Discord Web experience. Changes are saved automatically."));
    panel.append(header);
    const overview = el("section", "dp-section");
    overview.append(el("h3", "", "Welcome to Discord+"), el("p", "", "New features will appear here as they are added."));
    if(section==="Personalization") panel.append(personalization()); else panel.append(overview);
    const inner = el("div", "dp-inner");
    inner.append(...panel.children);
    panel.append(inner);
    target.append(panel);
    selectTab(true);
  }
  function patchSettings() {
    if (!chrome.runtime?.id) { observer.disconnect(); closePanel(); document.getElementById("dp-sidebar-entry")?.remove(); return; }
    if (internalUpdate) return;
    if (document.documentElement.classList.contains("dp-custom-theme") !== Boolean(themes[state.theme])) applyPersonalization();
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
    clearTimeout(debounce);
    debounce = setTimeout(patchSettings, 140);
  });
  chrome.storage.sync.get(defaults, stored => {
    for (const [key, value] of Object.entries(defaults)) if (typeof value === typeof stored[key]) state[key] = stored[key];
    for (const cls of ["dp-compact","dp-hide-gifts","dp-reduce-motion","dp-rounded"]) document.documentElement.classList.remove(cls);
    applyPersonalization();
    observer.observe(document.documentElement, { childList: true, subtree: true });
    patchSettings();
  });



  const themes = {"Default":null,"Midnight":["#10111a","#171925","#202335"],"Amethyst":["#21172e","#2b1d3c","#38264c"],"Ocean":["#10232d","#183440","#214552"],"Forest":["#14251e","#1d3329","#294638"],"Graphite":["#171719","#222225","#303034"]};
  const fonts = {"Default":"","Inter":"Inter, system-ui, sans-serif","Arial":"Arial, sans-serif","Verdana":"Verdana, sans-serif","Segoe UI":"Segoe UI, sans-serif","Georgia":"Georgia, serif","Monospace":"Consolas, monospace"};
  function applyPersonalization(){
    const root=document.documentElement;
    const palette=themes[state.theme];
    root.classList.toggle("dp-custom-theme",Boolean(palette));
    ["--dp-bg","--dp-bg2","--dp-bg3"].forEach((k,i)=>palette?root.style.setProperty(k,palette[i]):root.style.removeProperty(k));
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
    const palette=themes[state.theme];
    if(root.classList.contains("dp-custom-theme")!==Boolean(palette)||root.classList.contains("dp-custom-accent")!==Boolean(state.accent)||root.classList.contains("dp-custom-font")!==Boolean(fonts[state.font])||(palette&&root.style.getPropertyValue("--dp-bg")!==palette[0])||(state.accent&&root.style.getPropertyValue("--dp-user-accent")!==state.accent))applyPersonalization();
  });
  appearanceGuard.observe(document.documentElement,{attributes:true,attributeFilter:["class","style"]});
  function savePersonal(key,value){state[key]=value;applyPersonalization();chrome.storage.local.set({dpPersonalization:{theme:state.theme,accent:state.accent,font:state.font}});}
  chrome.storage.local.get("dpPersonalization",({dpPersonalization:p})=>{
    if(p){if(Object.hasOwn(themes,p.theme))state.theme=p.theme;if(Object.hasOwn(fonts,p.font))state.font=p.font;if(typeof p.accent==="string")state.accent=p.accent;applyPersonalization();}
  });
  function personalization(){
    const wrap=el("div","dp-personal");
    const group=(title,desc)=>{const s=el("section","dp-section");s.append(el("h3","",title),el("p","dp-description",desc));wrap.append(s);return s;};
    const t=group("Custom Themes","Choose a local color theme for your Discord interface.");
    const cards=el("div","dp-theme-grid");
    for(const [name,p] of Object.entries(themes)){
      const b=el("button","dp-theme-card");b.type="button";b.setAttribute("aria-pressed",String(state.theme===name));
      const preview=el("div","dp-theme-preview");const colors=p||["#202126","#2b2d31","#383a40"];colors.forEach((v,i)=>preview.style.setProperty("--p"+i,v));
      preview.append(el("i"),el("i"),el("i"));b.append(preview,el("span","",name));b.onclick=()=>{savePersonal("theme",name);cards.querySelectorAll("button").forEach(n=>n.setAttribute("aria-pressed",String(n===b)));};cards.append(b);
    }t.append(cards);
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
    for(const [name,family] of Object.entries(fonts)){const b=el("button","dp-font-option",name);b.type="button";b.style.fontFamily=family;b.onclick=()=>{savePersonal("font",name);trigger.textContent=name+"  ▾";sample.style.fontFamily=family;list.hidden=true;trigger.setAttribute("aria-expanded","false");};list.append(b);}
    menu.append(trigger,list);font.append(menu,sample);
    const resetAll=el("button","dp-native-button","Reset all personalization");resetAll.type="button";resetAll.onclick=()=>{Object.assign(state,defaults);savePersonal("theme","Default");renderPanel();};wrap.append(resetAll);return wrap;
  }

  function createBrandLogo() {
    const img = el("img", "dp-brand-logo");
    img.src = chrome.runtime.getURL("assets/icons/icon-128.png");
    img.alt = "Discord+";
    img.width = 96; img.height = 96;
    return img;
  }
  async function openRequestedSettings(){
    const hash="#discordplus-settings";
    if(location.hash!==hash)return;
    for(let i=0;i<240;i++){
      if(location.hash!==hash)return;
      if(findAccount()&&getContentParent()){
        maybeInject();section="Overview";openPanel();
        if(activeTab){history.replaceState(history.state,"",location.pathname+location.search);return;}
      }
      if(i%12===0&&!findAccount()){
        const gear=[...document.querySelectorAll('button,[role="button"]')].find(n=>/^(user settings|gebruikersinstellingen|user settings openen)$/i.test((n.getAttribute("aria-label")||n.getAttribute("title")||"").trim())&&n.getClientRects().length);
        gear?.click();
      }
      await new Promise(resolve=>setTimeout(resolve,250));
    }
  }
  openRequestedSettings().catch(console.warn);

  function restoreAppearance(){if(!chrome.runtime?.id)return;applyPersonalization();patchSettings();}
  document.addEventListener("visibilitychange",restoreAppearance);
  window.addEventListener("focus",restoreAppearance);
  window.addEventListener("pageshow",()=>{if(!chrome.runtime?.id)return;observer.observe(document.documentElement,{childList:true,subtree:true});restoreAppearance();});
  chrome.storage.onChanged.addListener((changes,area)=>{if(area==="local"&&changes.dpPersonalization){const p=changes.dpPersonalization.newValue||defaults;Object.assign(state,p);applyPersonalization();}});
  window.addEventListener("pagehide", () => observer.disconnect());
})();
