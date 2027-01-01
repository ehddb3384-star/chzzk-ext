const PLAY =
  "M10 7.75a.75.75 0 0 1 1.142-.638l3.664 2.249a.75.75 0 0 1 0 1.278l-3.664 2.25a.75.75 0 0 1-1.142-.64z";

function drawIcon(size) {
  const canvas = new OffscreenCanvas(size, size);
  const g = canvas.getContext("2d");
  const radius = Math.max(2, size * 0.22);
  g.beginPath();
  g.roundRect(0, 0, size, size, radius);
  g.fillStyle = "#0A0C0B";
  g.fill();
  const pad = size * 0.16;
  const scale = (size - pad * 2) / 24;
  g.save();
  g.translate(pad, pad);
  g.scale(scale, scale);
  g.lineWidth = 2.15;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.strokeStyle = "#F4F7F5";
  g.beginPath();
  g.roundRect(2, 3, 20, 14, 2);
  g.stroke();
  g.strokeStyle = "#39F5A0";
  g.beginPath();
  g.moveTo(12, 17);
  g.lineTo(12, 21);
  g.moveTo(8, 21);
  g.lineTo(16, 21);
  g.stroke();
  g.fillStyle = "#39F5A0";
  g.fill(new Path2D(PLAY));
  g.restore();
  return g.getImageData(0, 0, size, size);
}

function applyIcon() {
  chrome.action.setIcon({
    imageData: { 16: drawIcon(16), 32: drawIcon(32), 48: drawIcon(48), 128: drawIcon(128) },
  });
}

applyIcon();
chrome.runtime.onInstalled.addListener(applyIcon);
chrome.runtime.onStartup.addListener(applyIcon);
