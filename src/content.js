/* Discord+ — DOM-only, Chrome Web extension. No token, API or message access. */
(() => {
  "use strict";
  if (window.__discordPlusLoaded) return;
  window.__discordPlusLoaded = true;
  const defaults = {};
  const names = {};
  const state = { ...defaults };
  let activeTab = false;
  let section = "Overview";
  const sections = ["Overview"];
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
    if (!activeTab) return;
    const target = getContentParent();
    if (!target) { closePanel(); return; }
    document.getElementById("dp-settings-panel")?.remove();
    if (previousPanel?.title?.isConnected) previousPanel.title.textContent = "Discord+ Settings / " + section;
    const panel = el("section", "dp-panel");
    panel.id = "dp-settings-panel";
    const header = el("header", "dp-hero");
    header.append(el("span", "dp-version", "VERSION " + chrome.runtime.getManifest().version), el("h2", "", section), el("p", "", "Customize your Discord Web experience. Changes are saved automatically."));
    panel.append(header);
    const overview = el("section", "dp-section");
    overview.append(el("h3", "", "Welcome to Discord+"), el("p", "", "New features will appear here as they are added."));
    panel.append(overview);
    const inner = el("div", "dp-inner");
    inner.append(...panel.children);
    panel.append(inner);
    target.append(panel);
    selectTab(true);
  }
  function patchSettings() {
    if (internalUpdate) return;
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
    observer.observe(document.documentElement, { childList: true, subtree: true });
    patchSettings();
  });


  function createBrandLogo() {
    const img = el("img", "dp-brand-logo");
    img.src = chrome.runtime.getURL("assets/icons/icon-128.png");
    img.alt = "Discord+";
    img.width = 96; img.height = 96;
    return img;
  }
  function welcome() {
    if (document.getElementById("dp-welcome")) return;
    const overlay = el("div", "dp-welcome-overlay");
    overlay.id = "dp-welcome";
    const card = el("section", "dp-welcome-card");
    card.setAttribute("role","dialog");
    card.setAttribute("aria-modal","true");
    card.setAttribute("aria-labelledby","dp-welcome-title");
    const close = el("button","dp-welcome-close","×");
    close.type="button"; close.setAttribute("aria-label","Close");
    const mark = createBrandLogo();
    const title = el("h2","","Discord+ installed");
    title.id="dp-welcome-title";
    const version = el("span","dp-welcome-version","VERSION " + chrome.runtime.getManifest().version);
    const description = el("p","","A better Discord experience starts here. Explore your new settings and make Discord your own.");
    const action = el("button","dp-welcome-action","Open Discord+ Settings");
    action.type="button";
    const status = el("p","dp-welcome-status","");
    status.setAttribute("role","status");
    const priorFocus = document.activeElement;
    let closed=false;
    const dismiss=()=>{
      if(closed)return;
      closed=true;
      chrome.storage.local.set({dpWelcomeSeen:true});
      document.removeEventListener("keydown",keys,true);
      overlay.classList.add("dp-welcome-leaving");
      setTimeout(()=>{overlay.remove(); if(priorFocus?.isConnected)priorFocus.focus();},180);
    };
    const keys=e=>{
      if(e.key==="Escape"){e.preventDefault();e.stopPropagation();dismiss();}
      if(e.key==="Tab"){e.preventDefault();(document.activeElement===action?close:action).focus();}
    };
    close.addEventListener("click",dismiss);
    action.addEventListener("click",async()=>{
      action.disabled=true;
      status.textContent="Opening settings…";
      if(!findAccount()){
        const gear=[...document.querySelectorAll('button,[role="button"]')].find(n=>/^(user settings|gebruikersinstellingen|user settings openen)$/i.test((n.getAttribute("aria-label")||n.getAttribute("title")||"").trim()) && n.getClientRects().length);
        gear?.click();
      }
      for(let i=0;i<40&&!closed;i++){
        if(findAccount()&&getContentParent()){
          maybeInject(); section="Overview"; openPanel();
          if(activeTab){dismiss();return;}
        }
        await new Promise(resolve=>setTimeout(resolve,150));
      }
      if(!closed){status.textContent="Open User Settings using the gear icon, then choose Discord+ Settings.";action.disabled=false;}
    });
    card.append(close,mark,version,title,description,action,status);
    overlay.append(card);document.body.append(overlay);
    document.addEventListener("keydown",keys,true);
    action.focus();
  }
  async function checkWelcome(){
    if(!location.pathname.startsWith("/channels/") && location.pathname!=="/app")return;
    const stored=await chrome.storage.local.get("dpWelcomeSeen");
    if(stored.dpWelcomeSeen)return;
    for(let i=0;i<80;i++){
      if(document.querySelector('[aria-label="User Settings"],[aria-label="Gebruikersinstellingen"],[data-list-item-id^="guildsnav___"]')||findAccount()){welcome();return;}
      await new Promise(resolve=>setTimeout(resolve,250));
    }
  }
  checkWelcome().catch(err=>console.warn("[Discord+] Welcome:",err));

  window.addEventListener("pagehide", () => observer.disconnect(), { once: true });
})();
