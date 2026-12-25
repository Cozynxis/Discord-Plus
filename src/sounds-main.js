/* Replace recognized native HTML audio sounds only. No network or account access. */
(() => {
  "use strict";
  const sounds = new Map();
  const originalPlay = HTMLMediaElement.prototype.play;
  const originalPause = HTMLMediaElement.prototype.pause;
  const originalLoad = HTMLMediaElement.prototype.load;
  const replacements = new WeakMap();
  const ownAudio = new WeakSet();
  const patterns = [
    ["incoming", /^(call[-_]?ringing|incoming[-_]?call|ringtone[-_]?incoming)$/i],
    ["outgoing", /^(call[-_]?calling|outgoing[-_]?call|ringtone[-_]?outgoing)$/i],
    ["mention", /^(mention|message[-_]?mention)$/i],
    ["message", /^(message|message[-_]?notification|notification)$/i],
    ["join", /^(user[-_]?join|voice[-_]?join)$/i],
    ["leave", /^(user[-_]?leave|voice[-_]?leave)$/i]
  ];
  document.addEventListener("dp-sound-config", event => {
    sounds.clear();
    for (const [id, item] of Object.entries(event.detail || {})) {
      if (item?.enabled && typeof item.data === "string" && /^data:audio\\//i.test(item.data) && item.data.length < 1100000) {
        sounds.set(id, {data:item.data, volume:Math.max(0, Math.min(1, Number(item.volume ?? 50)/100))});
      }
    }
  });
  function identify(media) {
    try {
      const url = new URL(media.currentSrc || media.src, location.href);
      if (url.origin !== location.origin && url.hostname !== "cdn.discordapp.com") return;
      const name = decodeURIComponent(url.pathname.split("/").pop()).replace(/\\.(mp3|ogg|wav|m4a|webm)$/i,"");
      return patterns.find(([, pattern]) => pattern.test(name))?.[0];
    } catch {}
  }
  function stop(media) {
    const audio = replacements.get(media);
    if (audio) { originalPause.call(audio); replacements.delete(media); }
  }
  HTMLMediaElement.prototype.play = function (...args) {
    if (!(this instanceof HTMLAudioElement) || ownAudio.has(this)) return originalPlay.apply(this,args);
    const item = sounds.get(identify(this));
    if (!item) { stop(this); return originalPlay.apply(this,args); }
    stop(this);
    const audio = new Audio(item.data);
    ownAudio.add(audio);
    audio.loop = this.loop;
    audio.muted = this.muted;
    audio.volume = item.volume * this.volume;
    replacements.set(this,audio);
    audio.addEventListener("ended", () => { if (replacements.get(this) === audio) replacements.delete(this); }, {once:true});
    return originalPlay.call(audio).catch(() => {
      if (replacements.get(this) !== audio) return;
      replacements.delete(this);
      return originalPlay.apply(this,args);
    });
  };
  HTMLMediaElement.prototype.pause = function (...args) {
    stop(this);
    return originalPause.apply(this,args);
  };
  HTMLMediaElement.prototype.load = function (...args) {
    stop(this);
    return originalLoad.apply(this,args);
  };
  document.dispatchEvent(new Event("dp-sound-ready"));
})();
