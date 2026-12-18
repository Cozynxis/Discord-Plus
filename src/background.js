chrome.runtime.onInstalled.addListener(({reason})=>{if(reason==="install")chrome.runtime.openOptionsPage().catch(console.warn);});
chrome.action.onClicked.addListener(()=>chrome.runtime.openOptionsPage().catch(console.warn));
