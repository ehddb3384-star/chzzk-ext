(() => {
  "use strict";

  if (window.__chzzkHelperPage) return;
  window.__chzzkHelperPage = true;

  const MAX_HEIGHT = 1080;
  const SETTING_SELECTOR = [
    ".pzp-setting-pane",
    ".pzp-pc-setting-home-pane",
    ".pzp-setting-quality-pane",
    "[class*='pzp-setting-pane']",
    "[class*='setting-quality-pane']",
    "ul.pzp-setting-quality-pane__list-container",
  ].join(",");

  let userPickedQuality = false;
  let appliedForSrc = "";

  const settingOpen = () => {
    const node = document.querySelector(SETTING_SELECTOR);
    if (!node) return false;
    const style = getComputedStyle(node);
    return style.display !== "none" && style.visibility !== "hidden";
  };

  document.addEventListener(
    "click",
    (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("ul.pzp-setting-quality-pane__list-container, [class*='setting-quality-pane']")) {
        userPickedQuality = true;
      }
    },
    true,
  );

  const dismiss = () => {
    if (settingOpen()) return;
    const nodes = document.querySelectorAll("[role='dialog'], dialog, [class*='layer'], [class*='Layer'], [class*='modal'], [class*='Modal']");
    for (const node of nodes) {
      if (!(node instanceof HTMLElement)) continue;
      if (node.closest(SETTING_SELECTOR) || node.querySelector(SETTING_SELECTOR)) continue;
      const text = (node.innerText || "").replace(/\s+/g, " ").trim();
      if (!text || text.length > 240) continue;
      const isAdNotice = /광고\s*차단|광고차단 프로그램/.test(text);
      const isGridNotice = /그리드/.test(text) && /설치/.test(text) && /고화질|감상/.test(text);
      if (!isAdNotice && !isGridNotice) continue;
      const buttons = [...node.querySelectorAll("button")].filter(
        (button) => !button.closest("button.pzp-setting-button, [class*='pzp-setting'], [class*='pzp-pc__bottom']"),
      );
      const target = isGridNotice
        ? buttons.find((button) => /설치\s*없이|일반\s*화질/.test(button.textContent || ""))
        : buttons.find((button) => (button.textContent || "").trim() === "확인");
      if (target && !target.disabled) target.click();
    }
  };

  const pickQuality = () => {
    if (userPickedQuality || settingOpen()) return;
    const video = document.querySelector("video");
    if (!video || video.readyState < 2 || !video.videoWidth) return;
    if (appliedForSrc && appliedForSrc === video.currentSrc) return;
    const root = document.querySelector("#live_player_layout") || document.querySelector("#player_layout");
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
            appliedForSrc = video.currentSrc;
          } catch {
            /* player may reject */
          }
        } else if (best) {
          appliedForSrc = video.currentSrc;
        }
        return;
      }
    }
  };

  const boot = () => {
    const tick = () => {
      dismiss();
      pickQuality();
    };
    tick();
    new MutationObserver(() => {
      if (!settingOpen()) dismiss();
    }).observe(document.documentElement, { childList: true, subtree: true });
    setInterval(tick, 2000);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
