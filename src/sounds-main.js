/* Replace recognized native HTML audio sounds only. No network or account access. */
(() => {
  "use strict";
  const sounds = new Map();
  // Known Discord assets, including seasonal packs (2025 archive; winter verified in user logs).
  const known = new Map(Object.entries({
  "incoming": "c2a7111bb44b8da0 574220f72e718dad 82954088613583bc 4261355196740dab 658f9da81f56d3b9 daf6c21d9f92979a",
  "outgoing": "5146737af413d88e ef24e229a3413c8a a07935fe464c324c",
  "mention": "3baf62fc7aebb0a3 e0a0235d2fa32496 260dfacf63b6cb13",
  "message": "3ed22d14f3c30bc4 91f9f6fa8cc9ea5c 4f53c2f31ea0cdd8 7abbc45d8e7b179a 795109c70fe6ea7b 909464bf55b13935 7d8709c9f90d5d1e c269de500ca3cb7b 5aa5ffdc82cb3c74",
  "join": "b135ff6c8e091b43 00b48ea9fc787786 b766ee70384a56ce",
  "leave": "7b9a183742515fc2 c9b6b9d1ef992f1b cf2c36fde50eb05d dd0911025fe00b2e 9b8ef0a59d731dd6 600991ad4560f288"
}).flatMap(([id, hashes]) => hashes.split(" ").map(hash => [hash,id])));
  const learned = new Map();
  let learning = null;
  document.addEventListener("dp-sound-learn", event => {
    learning = patterns.some(([id]) => id === event.detail) ? event.detail : null;
  });
  document.addEventListener("dp-sound-mappings", event => {
    learned.clear();
    for (const [url,id] of Object.entries(event.detail || {})) if (typeof id === "string") learned.set(url,id);
  });
  const originalPlay = HTMLMediaElement.prototype.play;
  const originalPause = HTMLMediaElement.prototype.pause;
  const originalLoad = HTMLMediaElement.prototype.load;
  const replacements = new WeakMap();
  const active = new Map();
  let context;
  const cache = new Map();
  function unlockAudio() {
    if (!sounds.size) return;
    context ||= new AudioContext();
    context.resume().catch(() => {});
  }
  document.addEventListener("pointerdown", unlockAudio, {capture:true,passive:true});
  document.addEventListener("keydown", unlockAudio, {capture:true,passive:true});
  const patterns = [
    ["incoming", /^(call[-_]?ringing|incoming[-_]?call|ringtone[-_]?incoming)$/i],
    ["outgoing", /^(call[-_]?calling|outgoing[-_]?call|ringtone[-_]?outgoing)$/i],
    ["mention", /^(mention|message[-_]?mention)$/i],
    ["message", /^(message|message[-_]?notification|notification)$/i],
    ["join", /^(user[-_]?join|voice[-_]?join)$/i],
    ["leave", /^(user[-_]?leave|voice[-_]?leave)$/i]
  ];
  document.addEventListener("dp-sound-config", event => {
    for (const [media, player] of active) {
      const next = event.detail?.[player.id];
      if (!next?.enabled || next.data !== player.data) stop(media);
    }
    sounds.clear();
    for (const [id, item] of Object.entries(event.detail || {})) {
      if (item?.enabled && typeof item.data === "string" && item.data.startsWith("data:audio/") && item.data.length < 8500000) {
        sounds.set(id, {data:item.data, volume:Math.max(0, Math.min(1, Number(item.volume ?? 50)/100))});
      }
    }
  });
  function identify(media) {
    try {
      const url = new URL(media.src || media.currentSrc, location.href);
      if (!["discord.com","www.discord.com","canary.discord.com","ptb.discord.com","cdn.discordapp.com"].includes(url.hostname) || !/^\/assets\/[a-zA-Z0-9_-]+\.(mp3|ogg|wav|m4a|webm|aac)$/i.test(url.pathname)) return;
      const hash = url.pathname.split("/").pop().split(".")[0];
      if (known.has(hash)) return known.get(hash);
      if (learning && /\.(mp3|ogg|wav|m4a|webm|aac)(?:$)/i.test(url.pathname) && /\/assets\//.test(url.pathname)) {
        const id = learning;
        learning = null;
        learned.set(url.origin + url.pathname,id);
        document.dispatchEvent(new CustomEvent("dp-sound-learned",{detail:{url:url.origin + url.pathname,id}}));
      }
      if (learned.has(url.origin + url.pathname)) return learned.get(url.origin + url.pathname);
      const name = decodeURIComponent(url.pathname.split("/").pop()).replace(/\.(mp3|ogg|wav|m4a|webm)$/i,"");
      return patterns.find(([, pattern]) => pattern.test(name))?.[0];
    } catch {}
  }
  function stop(media) {
    const audio = replacements.get(media);
    if (audio) { audio.stop(); replacements.delete(media); active.delete(media); }
  }
  HTMLMediaElement.prototype.play = function (...args) {
    if (!(this instanceof HTMLAudioElement)) return originalPlay.apply(this,args);
    const id = identify(this);
    const item = sounds.get(id) || (id === "mention" ? sounds.get("message") : null);
    if (!item) { stop(this); return originalPlay.apply(this,args); }
    const existing = replacements.get(this);
    if (existing && existing.id === id && existing.data === item.data && (id === "incoming" || id === "outgoing")) return existing.ready;
    stop(this);
    originalPause.call(this);
    const media = this;
    let source, cancelled = false, gain, timeout;
    const isCall = id === "incoming" || id === "outgoing";
    const player = {id,data:item.data,stop() {
      cancelled = true;
      clearTimeout(timeout);
      try { source?.stop(); } catch {}
      gain?.disconnect();
    }};
    replacements.set(media,player);
    active.set(media,player);
    player.ready = (async () => {
      try {
        context ||= new AudioContext();
        if (context.state !== "running") {
          await Promise.race([context.resume(), new Promise((_, reject) => setTimeout(() => reject(new Error("Audio context not unlocked")), 1500))]);
        }
        let buffer = cache.get(item.data);
        if (!buffer) {
          const bytes = Uint8Array.from(atob(item.data.slice(item.data.indexOf(",")+1)), c => c.charCodeAt(0));
          buffer = await context.decodeAudioData(bytes.buffer);
          if (cache.size >= 8) cache.clear();
          cache.set(item.data,buffer);
        }
        if (cancelled) return;
        source = context.createBufferSource();
        gain = context.createGain();
        source.buffer = buffer;
        source.loop = media.loop || isCall;
        gain.gain.value = media.muted ? 0 : item.volume * media.volume;
        source.connect(gain);
        gain.connect(context.destination);
        source.onended = () => {
          clearTimeout(timeout);
          gain.disconnect();
          if (replacements.get(media) === player) { replacements.delete(media); active.delete(media); }
        };
        source.start();
        if (isCall) timeout = setTimeout(() => stop(media),120000);
      } catch {
        if (cancelled) return;
        replacements.delete(media);
        active.delete(media);
        console.warn("[Discord+] Custom sound unavailable; original suppressed.",id);
      }
    })();
    return player.ready;
  };
  HTMLMediaElement.prototype.pause = function (...args) {
    stop(this);
    return originalPause.apply(this,args);
  };
  HTMLMediaElement.prototype.load = function (...args) {
    stop(this);
    return originalLoad.apply(this,args);
  };
  document.addEventListener("emptied", event => stop(event.target), true);
  window.addEventListener("pagehide", () => { for (const media of active.keys()) stop(media); });
  document.dispatchEvent(new Event("dp-sound-ready"));
})();
