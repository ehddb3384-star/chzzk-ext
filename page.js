(() => {
  "use strict";
  if (window.__chzzkHelperPage) return;
  window.__chzzkHelperPage = true;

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

  const boot = () => {
    dismiss();
    new MutationObserver(dismiss).observe(document.documentElement, { childList: true, subtree: true });
    setInterval(dismiss, 2000);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
