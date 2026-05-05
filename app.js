const uploadArea = document.getElementById('upload-area');
const fileInput = document.getElementById('file-input');
const card = document.getElementById('card');
const colorZone = document.getElementById('color-zone');
const imageZone = document.getElementById('image-zone');
const cardImage = document.getElementById('card-image');
const colorSwatches = document.getElementById('color-swatches');
const noiseSlider = document.getElementById('noise-slider');
const noiseValue = document.getElementById('noise-value');
const addTextBtn = document.getElementById('add-text-btn');
const textBlock = document.getElementById('text-block');
const textInput = document.getElementById('text-input');
const textColorInput = document.getElementById('text-color');
const exportBtn = document.getElementById('export-btn');

let colors = [];
let textState = { content: '在这里写点什么', x: 50, y: 40, color: '#ffffff' };
let noiseStrength = 60;
let isDragging = false;
let dragOffset = { x: 0, y: 0 };
let currentImageEl = null;

// Upload
uploadArea.addEventListener('click', () => fileInput.click());
uploadArea.addEventListener('dragover', e => { e.preventDefault(); uploadArea.classList.add('drag-over'); });
uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('drag-over'));
uploadArea.addEventListener('drop', e => {
  e.preventDefault();
  uploadArea.classList.remove('drag-over');
  handleFile(e.dataTransfer.files[0]);
});
fileInput.addEventListener('change', () => handleFile(fileInput.files[0]));

// Export dimensions (portrait card, landscape image inside)
const EXPORT_W = 1440;
const EXPORT_H = 1920;
const PREVIEW_W = 560; // card CSS width

function handleFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    alert('请上传图片文件（JPG/PNG/WEBP）');
    return;
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    if (img.width <= img.height) {
      alert('请上传横版图片（宽度 > 高度）');
      URL.revokeObjectURL(url);
      return;
    }

    currentImageEl = img;
    cardImage.src = url;

    // Image zone height preserves original ratio at PREVIEW_W wide
    const imgRatio = img.width / img.height;
    const imgZoneH = Math.round(PREVIEW_W / imgRatio);
    // Color zone fills the rest so total matches EXPORT_H proportionally
    const totalPreviewH = Math.round(PREVIEW_W * EXPORT_H / EXPORT_W);
    const colorZoneH = totalPreviewH - imgZoneH;

    imageZone.style.height = imgZoneH + 'px';
    colorZone.style.height = colorZoneH + 'px';

    colors = extractColors(img, 3);
    renderColorZone();
    uploadArea.style.display = 'none';
    card.style.display = 'flex';
    renderTextBlock();
  };
  img.src = url;
}

// Noise
noiseSlider.addEventListener('input', () => {
  noiseStrength = parseInt(noiseSlider.value);
  noiseValue.textContent = noiseStrength;
  updateNoiseFilter();
});

function updateNoiseFilter() {
  const opacity = noiseStrength / 100 * 0.6;
  document.getElementById('noise-layer').style.opacity = opacity;
}

function renderColorZone() {
  if (colors.length < 2) return;
  colorZone.style.background = `linear-gradient(to bottom, ${colors[0]}, ${colors[1]})`;

  // Swatches
  colorSwatches.innerHTML = '';
  const sizes = [52, 42, 36, 32, 28];
  colors.forEach((hex, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'swatch-wrap';
    const swatch = document.createElement('div');
    swatch.className = 'swatch';
    swatch.style.cssText = `background:${hex};width:${sizes[i]||28}px;height:${sizes[i]||28}px`;
    const label = document.createElement('span');
    label.className = 'hex-label';
    label.textContent = hex.toUpperCase();
    label.style.color = getLabelColor(hex);
    wrap.appendChild(swatch);
    wrap.appendChild(label);
    colorSwatches.appendChild(wrap);
  });

  updateNoiseFilter();
}

// Text block
addTextBtn.addEventListener('click', () => {
  textBlock.style.display = 'block';
  renderTextBlock();
});

textInput.addEventListener('input', () => {
  textState.content = textInput.value;
  textBlock.querySelector('.text-content').textContent = textState.content;
});

textColorInput.addEventListener('input', () => {
  textState.color = textColorInput.value;
  textBlock.querySelector('.text-content').style.color = textState.color;
});

function renderTextBlock() {
  const tc = textBlock.querySelector('.text-content');
  tc.textContent = textState.content;
  tc.style.color = textState.color;
  textBlock.style.left = textState.x + '%';
  textBlock.style.top = textState.y + '%';
  textBlock.style.transform = 'translate(-50%, -50%)';
}

// Drag
textBlock.addEventListener('mousedown', e => {
  if (e.target.classList.contains('delete-btn')) return;
  isDragging = true;
  const tbRect = textBlock.getBoundingClientRect();
  dragOffset.x = e.clientX - tbRect.left - tbRect.width / 2;
  dragOffset.y = e.clientY - tbRect.top - tbRect.height / 2;
  e.preventDefault();
});

document.addEventListener('mousemove', e => {
  if (!isDragging) return;
  const rect = colorZone.getBoundingClientRect();
  let x = ((e.clientX - dragOffset.x - rect.left) / rect.width) * 100;
  let y = ((e.clientY - dragOffset.y - rect.top) / rect.height) * 100;
  x = Math.max(5, Math.min(95, x));
  y = Math.max(5, Math.min(95, y));
  textState.x = x;
  textState.y = y;
  textBlock.style.left = x + '%';
  textBlock.style.top = y + '%';
});

document.addEventListener('mouseup', () => { isDragging = false; });

// Delete text
textBlock.querySelector('.delete-btn').addEventListener('click', () => {
  textBlock.style.display = 'none';
});

// ESC to go back to upload screen
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && card.style.display !== 'none') {
    card.style.display = 'none';
    uploadArea.style.display = 'flex';
    textBlock.style.display = 'none';
    cardImage.src = '';
    imageZone.style.height = '';
    colorZone.style.height = '';
    colors = [];
    currentImageEl = null;
    fileInput.value = '';
  }
});

// Export
exportBtn.addEventListener('click', async () => {
  exportBtn.disabled = true;
  exportBtn.textContent = '导出中...';
  try {
    await document.fonts.ready;
    const deleteBtn = textBlock.querySelector('.delete-btn');
    const dragHint = textBlock.querySelector('.drag-hint');
    deleteBtn.style.display = 'none';
    if (dragHint) dragHint.style.display = 'none';

    const noiseCanvas = await drawNoiseCanvas();

    const scale = EXPORT_W / card.offsetWidth;

    const canvas = await html2canvas(card, {
      scale,
      width: card.offsetWidth,
      height: card.offsetHeight,
      useCORS: true,
      allowTaint: false,
      logging: false,
      onclone: (doc, el) => {
        if (noiseStrength > 0) {
          const cz = el.querySelector('#color-zone');
          const noiseImg = doc.createElement('img');
          noiseImg.src = noiseCanvas.toDataURL();
          noiseImg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;mix-blend-mode:overlay;pointer-events:none;';
          cz.appendChild(noiseImg);
        }
      }
    });

    deleteBtn.style.display = '';
    if (dragHint) dragHint.style.display = '';

    // Stamp to exact 1440×1920
    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = EXPORT_W;
    finalCanvas.height = EXPORT_H;
    finalCanvas.getContext('2d').drawImage(canvas, 0, 0, EXPORT_W, EXPORT_H);

    const link = document.createElement('a');
    link.download = 'palette-card.png';
    link.href = finalCanvas.toDataURL('image/png');
    link.click();
  } catch (err) {
    alert('导出失败：' + err.message);
  }
  exportBtn.disabled = false;
  exportBtn.textContent = '导出 PNG';
});

function drawNoiseCanvas() {
  const rect = colorZone.getBoundingClientRect();
  const w = Math.round(rect.width);
  const h = Math.round(rect.height);
  const nc = document.createElement('canvas');
  nc.width = w;
  nc.height = h;
  const ctx = nc.getContext('2d');
  const imageData = ctx.createImageData(w, h);
  const opacity = noiseStrength / 100;
  for (let i = 0; i < imageData.data.length; i += 4) {
    const v = Math.random() > 0.5 ? 255 : 0;
    imageData.data[i] = v;
    imageData.data[i + 1] = v;
    imageData.data[i + 2] = v;
    imageData.data[i + 3] = Math.round(opacity * 80);
  }
  ctx.putImageData(imageData, 0, 0);
  return Promise.resolve(nc);
}
