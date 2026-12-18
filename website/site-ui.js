(() => {
  function enhance(select) {
    if(select.dataset.customDropdown || select.multiple || select.size>1)return;
    select.dataset.customDropdown="true";
    const wrap=document.createElement("div");
    wrap.className="custom-select";
    const trigger=document.createElement("button");
    trigger.type="button";trigger.className="custom-select-trigger";
    trigger.setAttribute("aria-haspopup","listbox");trigger.setAttribute("aria-expanded","false");
    trigger.setAttribute("aria-label",select.closest("label")?.firstChild?.textContent?.trim()||select.getAttribute("aria-label")||"Select option");
    const menu=document.createElement("div");menu.className="custom-select-menu";menu.setAttribute("role","listbox");menu.hidden=true;
    select.after(wrap);wrap.append(trigger,menu);select.hidden=true;
    function close(){menu.hidden=true;trigger.setAttribute("aria-expanded","false");}
    function sync(){trigger.textContent=select.selectedOptions[0]?.textContent||"Select option";trigger.disabled=select.disabled;menu.replaceChildren();for(const option of select.options){const b=document.createElement("button");b.type="button";b.className="custom-select-option";b.setAttribute("role","option");b.setAttribute("aria-selected",String(option.selected));b.textContent=option.textContent;b.disabled=option.disabled;b.onclick=()=>{select.value=option.value;select.dispatchEvent(new Event("change",{bubbles:true}));close();trigger.focus();};menu.append(b);}}
    trigger.onclick=()=>{if(!menu.hidden){close();return;}document.querySelectorAll(".custom-select-trigger[aria-expanded=true]").forEach(b=>{if(b!==trigger)b.click();});sync();menu.hidden=false;trigger.setAttribute("aria-expanded","true");menu.querySelector('[aria-selected=true]:not(:disabled)')?.focus();};
    wrap.addEventListener("keydown",e=>{if(e.key==="Escape"&&!menu.hidden){e.stopPropagation();close();trigger.focus();}if(["ArrowDown","ArrowUp"].includes(e.key)){e.preventDefault();if(menu.hidden){trigger.click();return;}const items=[...menu.querySelectorAll("button:not(:disabled)")];const i=items.indexOf(document.activeElement);items[(i+(e.key==="ArrowDown"?1:-1)+items.length)%items.length]?.focus();}});
    document.addEventListener("click",e=>{if(!wrap.contains(e.target))close();});
    select.addEventListener("change",sync);select.form?.addEventListener("reset",()=>queueMicrotask(sync));new MutationObserver(sync).observe(select,{childList:true,subtree:true,attributes:true});sync();
  }
  window.discordDropdown=enhance;
  function scan(root){if(root.matches?.("select"))enhance(root);root.querySelectorAll?.("select").forEach(enhance);}
  document.addEventListener("DOMContentLoaded",()=>{scan(document);new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1)scan(n);}).observe(document.body,{childList:true,subtree:true});});
  document.addEventListener("contextmenu",e=>{if(!e.target.closest("input,textarea,[contenteditable=true]"))e.preventDefault();});
  document.addEventListener("keydown",e=>{if(e.key==="F12"||((e.ctrlKey||e.metaKey)&&e.shiftKey&&["i","j","c"].includes(e.key.toLowerCase())))e.preventDefault();});
})();
