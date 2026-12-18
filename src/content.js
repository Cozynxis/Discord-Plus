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
    const labels = [...document.querySelectorAll('button, [role="button"], [role="tab"], [role="treeitem"], [role="menuitem"], a, span, div')];
    for (const node of labels) {
      if (!/^(account|my account|mijn account)$/i.test(node.textContent.trim()) || !node.getClientRects().length) continue;
      const item = node.closest('button,[role="button"],[role="tab"],[role="treeitem"],[role="menuitem"],a,[class*="navItem"],[class*="item"]') || node;
      for(let p=item.parentElement;p && p!==document.body;p=p.parentElement) {
        const t=p.textContent || "";
        if (/data en privacy|data & privacy|data and privacy|privacy & safety|berichtmachtigingen|notifications|meldingen/i.test(t) && /nitro|facturatie|billing|accountinfo|account information/i.test(t) && p.getBoundingClientRect().width < 550) {
          let anchor=item;
          while(anchor.parentElement!==p && anchor.parentElement) anchor=anchor.parentElement;
          return {sidebar:p,anchor};
        }
      }
    }
    return null;
  }
  function findSidebar() {
    return findAccount()?.sidebar || document.querySelector('[class*="standardSidebarView"] [class*="sidebar"]');
  }
  function isSettings() { return Boolean(findSidebar()); }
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
    const group = el("div", "dp-side-group");
    group.id = "dp-sidebar-entry";
    const title = el("div", "dp-side-category", "DISCORD+");
    const button = el("button", "dp-side-item", "✦  Discord+ Settings");
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(activeTab));
    button.addEventListener("click", () => { if (!activeTab) openPanel(); });
    group.append(button);
    const account = findAccount();
    if (account && account.sidebar === sidebar) sidebar.insertBefore(group, account.anchor);
    else sidebar.prepend(group);
    if (activeTab) renderPanel();
  }
  function getContentParent() {
    const sidebar = findSidebar();
    if (!sidebar) return null;
    const old = sidebar.closest('[class*="standardSidebarView"]');
    if (old) return old.querySelector('[class*="contentRegion"]') || old.querySelector('[class*="contentColumn"]')?.parentElement;
    const sr=sidebar.getBoundingClientRect();
    for(let branch=sidebar;branch.parentElement && branch.parentElement!==document.body;branch=branch.parentElement) {
      for(const sibling of branch.parentElement.children) {
        if(sibling===branch) continue;
        const r=sibling.getBoundingClientRect();
        if(r.left>=sr.right-15 && r.width>220 && r.height>180 && Math.abs(r.top-sr.top)<250) return sibling;
      }
    }
    return null;
  }
  function openPanel() {
    if (activeTab) return;
    const target = getContentParent();
    if (!target) { console.warn("[Discord+] Settings panel container was not found."); return; }
    activeTab = true;
    previousPanel = { target, children: [...target.children].map(node => ({node, hidden:node.hidden, display:node.style.display})) };
    for (const {node} of previousPanel.children) { node.hidden = true; node.style.display = "none"; }
    renderPanel();
    selectTab(true);
  }
  function closePanel() {
    document.getElementById("dp-settings-panel")?.remove();
    if (previousPanel) {
      for (const {node,hidden,display} of previousPanel.children) { node.hidden=hidden; node.style.display=display; }
      previousPanel = null;
    }
    activeTab = false;
    selectTab(false);
  }
  function selectTab(selected) {
    const button = document.querySelector("#dp-sidebar-entry button");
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
    toggle.type = "checkbox"; toggle.checked = Boolean(state[key]);
    toggle.addEventListener("change", () => save({ [key]: toggle.checked }));
    row.append(detail, toggle);
    return row;
  }
  function renderPanel() {
    if (!activeTab) return;
    const target = getContentParent();
    if (!target) { closePanel(); return; }
    document.getElementById("dp-settings-panel")?.remove();
    const panel = el("section", "dp-panel");
    panel.id = "dp-settings-panel";
    const header = el("header", "dp-hero");
    header.append(el("span", "dp-version", "VERSION 0.1.1"), el("h2", "", "Discord+ Settings"), el("p", "", "Customize your Discord Web experience. Changes are saved automatically."));
    panel.append(header);
    const general = el("section", "dp-section");
    general.append(el("h3", "", "General"));
    const enabled = el("label", "dp-feature-row");
    const description = el("span", "dp-feature-detail");
    description.append(el("strong", "", "Enable Discord+"), el("small", "", "Switch all Discord+ appearance features on or off."));
    const toggle = el("input", "dp-toggle");
    toggle.type = "checkbox"; toggle.checked = state.enabled;
    toggle.addEventListener("change", () => save({ enabled: toggle.checked }));
    enabled.append(description, toggle);
    general.append(enabled);
    const appearance = el("section", "dp-section");
    appearance.append(el("h3", "", "Appearance"));
    for (const key of ["compactMessages", "hideGiftButton", "reduceMotion", "roundedCorners"]) appearance.append(makeToggle(key));
    const accentRow = el("label", "dp-feature-row");
    const accentDetail = el("span", "dp-feature-detail");
    accentDetail.append(el("strong", "", "Accent color"), el("small", "", "The accent used inside Discord+ Settings."));
    const picker = el("input", "dp-color-input");
    picker.type = "color"; picker.value = state.accentColor;
    picker.addEventListener("input", () => save({ accentColor: picker.value }));
    accentRow.append(accentDetail, picker);
    appearance.append(accentRow);
    panel.append(general, appearance, el("footer", "dp-footer", "Discord+ is an independent community extension, not affiliated with Discord."));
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
    if (event.target instanceof Element && !event.target.closest("#dp-sidebar-entry") && findSidebar()?.contains(event.target)) closePanel();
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
    if (activeTab) renderPanel();
  });
  window.addEventListener("pagehide", () => observer.disconnect(), { once: true });
})();
