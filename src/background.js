chrome.runtime.onInstalled.addListener(async ({reason,previousVersion}) => {
  if (reason === "install") chrome.runtime.openOptionsPage().catch(console.warn);
  if (reason === "update" && previousVersion !== chrome.runtime.getManifest().version) {
    await chrome.storage.local.set({dpPendingUpdate:chrome.runtime.getManifest().version});
  }
});
chrome.action.onClicked.addListener(()=>chrome.runtime.openOptionsPage().catch(console.warn));
let updateClaim = Promise.resolve();
chrome.runtime.onMessage.addListener((message,sender,reply) => {
  if (message?.type !== "dp-claim-update" || !sender.url?.startsWith("https://discord.com/")) return;
  updateClaim = updateClaim.catch(()=>{}).then(async () => {
    const {dpPendingUpdate} = await chrome.storage.local.get("dpPendingUpdate");
    if (dpPendingUpdate) await chrome.storage.local.remove("dpPendingUpdate");
    reply({version:dpPendingUpdate || null});
  }).catch(()=>reply({version:null}));
  return true;
});
