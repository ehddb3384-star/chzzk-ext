(() => {
  "use strict";

  if (window.__chzzkHelperMain) return;
  window.__chzzkHelperMain = true;

  const FAKE_UA =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 OPR/106.0.4998.66";

  const define = (obj, key, value) => {
    try {
      Object.defineProperty(obj, key, {
        configurable: true,
        enumerable: true,
        get: () => value,
      });
      return true;
    } catch {
      return false;
    }
  };

  const isWindowsChromium = () =>
    /Windows NT/i.test(navigator.userAgent) && /Chrom(?:e|ium)\//.test(navigator.userAgent);

  const installGridBypass = () => {
    if (!isWindowsChromium() || navigator.userAgentData?.mobile) return;
    if (!define(navigator, "userAgent", FAKE_UA)) return;
    define(navigator, "appVersion", FAKE_UA.replace(/^Mozilla\//, ""));

    if (!navigator.userAgentData) return;
    const brands = [
      { brand: "Opera", version: "106" },
      { brand: "Chromium", version: "120" },
      { brand: "Not_A Brand", version: "24" },
    ];
    const basic = { brands, mobile: false, platform: "Windows" };
    const extra = {
      architecture: "x86",
      bitness: "64",
      model: "",
      platformVersion: "15.0.0",
      uaFullVersion: "106.0.4998.66",
      wow64: false,
      fullVersionList: [
        { brand: "Opera", version: "106.0.4998.66" },
        { brand: "Chromium", version: "120.0.0.0" },
        { brand: "Not_A Brand", version: "24.0.0.0" },
      ],
    };
    define(navigator, "userAgentData", {
      ...basic,
      getHighEntropyValues: async (hints = []) => {
        const out = { ...basic };
        for (const hint of hints) {
          if (Object.prototype.hasOwnProperty.call(extra, hint)) out[hint] = extra[hint];
        }
        return out;
      },
      toJSON() {
        return { brands: this.brands, mobile: this.mobile, platform: this.platform };
      },
    });
  };

  const stripPlayback = (playback) => {
    if (!playback || typeof playback !== "object") return false;
    let changed = false;
    if (playback.meta && playback.meta.p2p) {
      playback.meta.p2p = false;
      changed = true;
    }
    const media = Array.isArray(playback.media) ? playback.media : [];
    for (const item of media) {
      const tracks = Array.isArray(item?.encodingTrack) ? item.encodingTrack : [];
      for (const track of tracks) {
        if (track && "p2pPath" in track) {
          delete track.p2pPath;
          changed = true;
        }
        if (track && "p2pPathUrlEncoding" in track) {
          delete track.p2pPathUrlEncoding;
          changed = true;
        }
      }
    }
    return changed;
  };

  const rewritePayload = (data) => {
    const content = data?.content;
    if (!content || typeof content !== "object") return false;
    let changed = false;
    if (Array.isArray(content.p2pQuality) && content.p2pQuality.length) {
      content.p2pQuality = [];
      changed = true;
    }
    const flags = content.playerAdDisplayResponse;
    if (flags && typeof flags === "object") {
      if (flags.preRoll === true) {
        flags.preRoll = false;
        changed = true;
      }
      if (flags.midRoll === true) {
        flags.midRoll = false;
        changed = true;
      }
    }
    const raw = content.livePlaybackJson;
    if (typeof raw === "string" && raw.includes("p2p")) {
      try {
        const playback = JSON.parse(raw);
        if (stripPlayback(playback)) {
          content.livePlaybackJson = JSON.stringify(playback);
          changed = true;
        }
      } catch {
        /* keep */
      }
    } else if (raw && typeof raw === "object") {
      if (stripPlayback(raw)) changed = true;
      const keys = Object.keys(raw);
      if (
        keys.length === 2 &&
        typeof raw.liveId === "boolean" &&
        typeof raw.chatChannelId === "boolean" &&
        (raw.liveId || raw.chatChannelId)
      ) {
        raw.liveId = false;
        raw.chatChannelId = false;
        changed = true;
      }
    }
    return changed;
  };

  const patchText = (text) => {
    if (!text || text.length > 2000000 || text[0] !== "{") return null;
    if (
      !text.includes('"playerAdDisplayResponse"') &&
      !text.includes('"p2pQuality"') &&
      !text.includes('"livePlaybackJson"') &&
      !text.includes('"p2pPath"')
    ) return null;
    try {
      const data = JSON.parse(text);
      return rewritePayload(data) ? JSON.stringify(data) : null;
    } catch {
      return null;
    }
  };

  const installBytePatch = () => {
    const Native = window.Uint8Array;
    if (!Native || Native.__chzzkPatched) return;
    const decoder = new TextDecoder("utf-8", { fatal: false });
    const encoder = new TextEncoder();
    const Patched = new Proxy(Native, {
      construct(target, args, newTarget) {
        const bytes = Reflect.construct(target, args, newTarget);
        try {
          if (bytes.byteLength < 40 || bytes.byteLength > 200000 || bytes[0] !== 123 || bytes[1] !== 34) return bytes;
          const next = patchText(decoder.decode(bytes));
          if (!next) return bytes;
          return Reflect.construct(target, [encoder.encode(next)], newTarget);
        } catch {
          return bytes;
        }
      },
    });
    Patched.__chzzkPatched = true;
    window.Uint8Array = Patched;
  };

  const installNetworkPatch = () => {
    const originalFetch = window.fetch;
    if (typeof originalFetch === "function" && !originalFetch.__chzzkPatched) {
      const wrapped = async function (input, init) {
        const response = await originalFetch.call(this, input, init);
        const url = typeof input === "string" ? input : input?.url || "";
        if (!/live-detail|playback|player|vod/i.test(url)) return response;
        try {
          const next = patchText(await response.clone().text());
          if (!next) return response;
          const headers = new Headers(response.headers);
          headers.delete("content-length");
          return new Response(next, { status: response.status, statusText: response.statusText, headers });
        } catch {
          return response;
        }
      };
      wrapped.__chzzkPatched = true;
      window.fetch = wrapped;
    }

    const proto = XMLHttpRequest.prototype;
    if (proto.open && !proto.open.__chzzkPatched) {
      const open = proto.open;
      const send = proto.send;
      proto.open = function (method, url) {
        this.__chzzkUrl = String(url || "");
        return open.apply(this, arguments);
      };
      proto.open.__chzzkPatched = true;
      proto.send = function () {
        this.addEventListener("readystatechange", function () {
          if (this.readyState !== 4) return;
          if (!/live-detail|playback|player|vod/i.test(this.__chzzkUrl || "")) return;
          try {
            const next = patchText(this.responseText);
            if (!next) return;
            Object.defineProperty(this, "responseText", { configurable: true, get: () => next });
            Object.defineProperty(this, "response", { configurable: true, get: () => next });
          } catch {
            /* ignore */
          }
        });
        return send.apply(this, arguments);
      };
    }
  };

  installGridBypass();
  installBytePatch();
  installNetworkPatch();
})();
