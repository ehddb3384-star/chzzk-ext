(() => {
  "use strict";

  if (window.__chzzkHelperPage) return;
  window.__chzzkHelperPage = true;

  const MAX_HEIGHT = 1080;

  const dismiss = () => {
    const nodes = document.querySelectorAll("div, section, dialog");
    for (const node of nodes) {
      const text = (node.innerText || "").replace(/\s+/g, " ").trim();
      if (!text || text.length > 400) continue;
      const isAdNotice = /광고\s*차단|광고차단 프로그램/.test(text);
      const isGridNotice = /그리드|고화질 라이브|확장 프로그램/.test(text) && /설치|감상할 수 없/.test(text);
      if (!isAdNotice && !isGridNotice) continue;
      const buttons = [...node.querySelectorAll("button")];
      const target =
        buttons.find((b) => /설치\s*없이|일반\s*화질/.test(b.textContent || "")) ||
        buttons.find((b) => (b.textContent || "").trim() === "확인") ||
        buttons.find((b) => /닫기|취소/.test(b.textContent || ""));
      if (target && !target.disabled) target.click();
    }
  };

  const pickQuality = () => {
    const video = document.querySelector("video");
    if (!video || video.readyState < 2 || !video.videoWidth) return;
    const root =
      document.querySelector("#live_player_layout") ||
      document.querySelector("#player_layout");
    if (!root) return;
    const key = Object.keys(root).find((name) => name.startsWith("__reactFiber$"));
    let fiber = key ? root[key] : null;
    for (let depth = 0; fiber && depth < 20; depth += 1, fiber = fiber.return) {
      let hook = fiber.memoizedState;
      for (let i = 0; hook && i < 80; i += 1, hook = hook.next) {
        const owner = hook.memoizedState;
        const tracks = owner?.videoTracks;
        if (!tracks || typeof tracks.length !== "number") continue;
        let best = null;
        for (const track of tracks) {
          if (!track || track.disabled) continue;
          if (/자동|auto|abr/i.test(track.label || "")) continue;
          const height = Math.min(Number(track.height) || 0, Number(track.width) || Infinity);
          if (height <= 0 || height > MAX_HEIGHT) continue;
          const fps = Number(track.videoFrameRate) || 0;
          const bitrate = Number(track.videoBitrate) || 0;
          if (
            !best ||
            height > best.height ||
            (height === best.height && fps > best.fps) ||
            (height === best.height && fps === best.fps && bitrate > best.bitrate)
          ) {
            best = { track, height, fps, bitrate };
          }
        }
        if (best && best.track.selected === false) {
          try {
            best.track.selected = true;
          } catch {
            /* player may reject */
          }
        }
        return;
      }
    }
  };

  const tick = () => {
    dismiss();
    pickQuality();
  };

  const boot = () => {
    tick();
    new MutationObserver(dismiss).observe(document.documentElement, { childList: true, subtree: true });
    setInterval(tick, 2000);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
