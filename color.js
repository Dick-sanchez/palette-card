// K-Means color extraction
function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return [r, g, b];
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
}

function luminance(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function saturation(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

function colorDistance(a, b) {
  return Math.sqrt((a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2);
}

function extractColors(imageEl, count = 5) {
  const canvas = document.createElement('canvas');
  canvas.width = 120;
  canvas.height = 120;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(imageEl, 0, 0, 120, 120);
  const data = ctx.getImageData(0, 0, 120, 120).data;

  // Sample ~800 pixels, filter extreme dark/bright
  const pixels = [];
  const total = 120 * 120;
  const step = Math.max(1, Math.floor(total / 800));
  for (let i = 0; i < total; i += step) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    const lum = luminance(r, g, b);
    if (lum > 15 && lum < 240) pixels.push([r, g, b]);
  }

  if (pixels.length < count) return pixels.map(p => rgbToHex(...p));

  // Initialize centroids via k-means++
  const centroids = [pixels[Math.floor(Math.random() * pixels.length)]];
  while (centroids.length < count) {
    const dists = pixels.map(p => Math.min(...centroids.map(c => colorDistance(p, c))));
    const sum = dists.reduce((a, b) => a + b, 0);
    let r = Math.random() * sum;
    for (let i = 0; i < pixels.length; i++) {
      r -= dists[i];
      if (r <= 0) { centroids.push(pixels[i]); break; }
    }
    if (centroids.length < count) centroids.push(pixels[pixels.length - 1]);
  }

  // Iterate K-Means
  for (let iter = 0; iter < 12; iter++) {
    const clusters = Array.from({ length: count }, () => []);
    for (const p of pixels) {
      let minD = Infinity, ci = 0;
      for (let i = 0; i < count; i++) {
        const d = colorDistance(p, centroids[i]);
        if (d < minD) { minD = d; ci = i; }
      }
      clusters[ci].push(p);
    }
    for (let i = 0; i < count; i++) {
      if (clusters[i].length === 0) continue;
      centroids[i] = [
        clusters[i].reduce((s, p) => s + p[0], 0) / clusters[i].length,
        clusters[i].reduce((s, p) => s + p[1], 0) / clusters[i].length,
        clusters[i].reduce((s, p) => s + p[2], 0) / clusters[i].length,
      ];
    }
  }

  // Sort by saturation descending (most vivid first)
  centroids.sort((a, b) => saturation(...b) - saturation(...a));
  return centroids.map(c => rgbToHex(...c));
}

function getLabelColor(hex) {
  const [r, g, b] = hexToRgb(hex);
  return luminance(r, g, b) > 140 ? '#1a1a1a' : '#ffffff';
}
