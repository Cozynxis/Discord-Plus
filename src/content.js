/* Discord+ — DOM-only, Chrome Web extension. No token, API or message access. */
(() => {
  "use strict";
  if (window.__discordPlusLoaded) return;
  window.__discordPlusLoaded = true;
  const defaults = { enabled: true, compactMessages: false, hideGiftButton: false, reduceMotion: false, roundedCorners: true, accentColor: "#5865f2" };
  const names = {
    compactMessages: ["Compact messages", "Make the spacing between chat messages smaller."],
    hideGiftButton: ["Hide gift button", "Hide the gift button next to the chat composer."],
    reduceMotion: ["Reduce animations", "Reduce transitions and animations in Discord."],
    roundedCorners: ["Rounded interface", "Give menus, panels and dialogs rounder corners."]
  };
  const state = { ...defaults };
  let activeTab = false;
  let section = "Overview";
  const sections = ["Overview","General","Appearance","Chat","Accessibility"];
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
  function makeToggle(key) {
    const row = el("label", "dp-feature-row");
    const detail = el("span", "dp-feature-detail");
    detail.append(el("strong", "", names[key][0]), el("small", "", names[key][1]));
    const toggle = el("input", "dp-toggle");
    toggle.type = "checkbox"; toggle.dataset.key = key; toggle.checked = Boolean(state[key]);
    toggle.addEventListener("change", () => save({ [key]: toggle.checked }));
    row.append(detail, toggle);
    return row;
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
    header.append(el("span", "dp-version", "VERSION 0.1.4"), el("h2", "", section), el("p", "", "Customize your Discord Web experience. Changes are saved automatically."));
    panel.append(header);
    const general = el("section", "dp-section");
    general.append(el("h3", "", "General"));
    const enabled = el("label", "dp-feature-row");
    const description = el("span", "dp-feature-detail");
    description.append(el("strong", "", "Enable Discord+"), el("small", "", "Switch all Discord+ appearance features on or off."));
    const toggle = el("input", "dp-toggle");
    toggle.type = "checkbox"; toggle.dataset.key = "enabled"; toggle.checked = state.enabled;
    toggle.addEventListener("change", () => save({ enabled: toggle.checked }));
    enabled.append(description, toggle);
    general.append(enabled);
    const appearance = el("section", "dp-section");
    appearance.append(el("h3", "", "Appearance"));
    appearance.append(makeToggle("roundedCorners"));
    const accentRow = el("label", "dp-feature-row");
    const accentDetail = el("span", "dp-feature-detail");
    accentDetail.append(el("strong", "", "Accent color"), el("small", "", "The accent used inside Discord+ Settings."));
    const picker = el("input", "dp-color-input");
    picker.type = "color"; picker.value = state.accentColor;
    picker.addEventListener("input", () => save({ accentColor: picker.value }));
    accentRow.append(accentDetail, picker);
    appearance.append(accentRow);
    const chat = el("section", "dp-section");
    chat.append(el("h3", "", "Chat preferences"), makeToggle("compactMessages"), makeToggle("hideGiftButton"));
    const accessibility = el("section", "dp-section");
    accessibility.append(el("h3", "", "Motion"), makeToggle("reduceMotion"));
    const overview = el("section", "dp-section");
    overview.append(el("h3", "", "Welcome to Discord+"), el("p", "", "Choose a category in the sidebar to customize your Discord experience."));
    panel.append(({Overview:overview, General:general, Appearance:appearance, Chat:chat, Accessibility:accessibility})[section], el("footer", "dp-footer", "Discord+ is an independent community extension, not affiliated with Discord."));
    const inner = el("div", "dp-inner");
    inner.append(...panel.children);
    panel.append(inner);
    target.append(panel);
    selectTab(true);
  }
  function applyFeatures() {
    const enabled = state.enabled;
    document.documentElement.classList.toggle("dp-compact", enabled && state.compactMessages);
    document.documentElement.classList.toggle("dp-hide-gifts", enabled && state.hideGiftButton);
    document.documentElement.classList.toggle("dp-reduce-motion", enabled && state.reduceMotion);
    document.documentElement.classList.toggle("dp-rounded", enabled && state.roundedCorners);
    document.documentElement.style.setProperty("--dp-accent", state.accentColor);
  }
  async function save(changes) {
    Object.assign(state, changes);
    applyFeatures();
    try { await chrome.storage.sync.set(changes); }
    catch (err) { console.warn("[Discord+] Could not sync preferences:", err); }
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
    if (!/^#[\da-f]{6}$/i.test(state.accentColor)) state.accentColor = defaults.accentColor;
    applyFeatures();
    observer.observe(document.documentElement, { childList: true, subtree: true });
    patchSettings();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    for (const [key, info] of Object.entries(changes)) if (key in defaults) state[key] = info.newValue ?? defaults[key];
    applyFeatures();
    if (activeTab) { const panel = document.getElementById("dp-settings-panel"); if (panel) { const keys = ["enabled","compactMessages","hideGiftButton","reduceMotion","roundedCorners"]; panel.querySelectorAll(".dp-toggle").forEach((n,i)=>{n.checked=Boolean(state[n.dataset.key]);}); const color=panel.querySelector(".dp-color-input"); if(color && document.activeElement!==color) color.value=state.accentColor; } }
  });
  window.addEventListener("pagehide", () => observer.disconnect(), { once: true });
})();
