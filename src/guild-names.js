// Read only guild IDs and names from the rendered Discord React tree.
// Runs in the page world; no credentials, requests or private messages.
(()=>{
  const selector='[data-list-item-id^="guildsnav___"]';
  function nameFor(node,id){
    let element=node;
    for(let depth=0;element&&depth<5;depth++,element=element.parentElement){
      const keys=Object.keys(element).filter(k=>k.startsWith("__reactFiber$")||k.startsWith("__reactProps$"));
      for(const key of keys){
        let fiber=element[key];
        for(let level=0;fiber&&level<18;level++,fiber=fiber.return){
          for(const props of [fiber.memoizedProps,fiber.pendingProps,fiber]){
            if(!props||typeof props!=="object")continue;
            for(const guild of [props.guild,props.server,props.guildData,props.item?.guild,props.children?.props?.guild]){
              if(guild&&String(guild.id)===id&&typeof guild.name==="string"&&guild.name.trim())return guild.name.trim().slice(0,100);
            }
          }
        }
      }
    }
    return "";
  }
  function scan(){
    let changed=false;
    for(const node of document.querySelectorAll(selector)){
      const id=node.getAttribute("data-list-item-id")?.split("___")[1];
      if(!/^\d+$/.test(id||""))continue;
      const name=nameFor(node,id);
      if(name&&node.getAttribute("data-dp-guild-name")!==name){node.setAttribute("data-dp-guild-name",name);changed=true;}
    }
    return changed;
  }
  function publish(){scan();document.dispatchEvent(new Event("dp-server-names-ready"));}
  document.addEventListener("dp-request-server-names",publish);
  let timer;
  new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>{if(scan())document.dispatchEvent(new Event("dp-server-names-ready"));},250);}).observe(document.documentElement,{childList:true,subtree:true});
  publish();
})();
