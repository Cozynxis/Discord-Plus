const uninstallUrl = "https://cozynxis.github.io/Discord-Plus/uninstall/";
chrome.runtime.setUninstallURL(uninstallUrl).catch(console.warn);
chrome.runtime.onInstalled.addListener(async ({reason,previousVersion}) => {
  if (reason === "install") {
    await chrome.storage.local.set({dpPendingUpdate:chrome.runtime.getManifest().version,dpPendingNoticeKind:"install"});
    chrome.runtime.openOptionsPage().catch(console.warn);
  }
  if (reason === "update" && previousVersion !== chrome.runtime.getManifest().version) {
    await chrome.storage.local.set({dpPendingUpdate:chrome.runtime.getManifest().version,dpPendingNoticeKind:"update"});
  }
});
chrome.action.onClicked.addListener(()=>chrome.runtime.openOptionsPage().catch(console.warn));
let updateClaim = Promise.resolve();
chrome.runtime.onMessage.addListener((message,sender,reply) => {
  if (message?.type !== "dp-claim-update" || !sender.url?.startsWith("https://discord.com/")) return;
  updateClaim = updateClaim.catch(()=>{}).then(async () => {
    const {dpPendingUpdate,dpPendingNoticeKind} = await chrome.storage.local.get(["dpPendingUpdate","dpPendingNoticeKind"]);
    if (dpPendingUpdate) await chrome.storage.local.remove(["dpPendingUpdate","dpPendingNoticeKind"]);
    reply({version:dpPendingUpdate || null,kind:dpPendingNoticeKind || "update"});
  }).catch(()=>reply({version:null}));
  return true;
});
