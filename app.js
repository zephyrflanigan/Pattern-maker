// ── Symbol registry (svg is populated at load time from symbols/) ─────────────
const SYMBOLS = {
  knit:     { label: 'Knit',      cat: 'basic', file: 'knit.svg' },
  purl:     { label: 'Purl',      cat: 'basic', file: 'purl.svg' },
  yo:       { label: 'YO',        cat: 'basic', file: 'yo.svg' },
  slip:     { label: 'Slip',      cat: 'basic', file: 'slip.svg' },
  tbl:      { label: 'K-tbl',     cat: 'basic', file: 'tbl.svg' },
  noStitch: { label: 'No Stitch', cat: 'basic', file: 'no-stitch.svg', noStitch: true },
  k2tog:    { label: 'K2tog',     cat: 'dec',   file: 'k2tog.svg' },
  ssk:      { label: 'SSK',       cat: 'dec',   file: 'ssk.svg' },
  cdd:      { label: 'CDD',       cat: 'dec',   file: 'cdd.svg' },
  kfb:      { label: 'Kfb',       cat: 'dec',   file: 'kfb.svg' },
  m1l:      { label: 'M1L',       cat: 'dec',   file: 'm1l.svg' },
  m1r:      { label: 'M1R',       cat: 'dec',   file: 'm1r.svg' },
  c1r:      { label: '1/1 RC',    cat: 'cable', file: 'c1r.svg' },
  c1l:      { label: '1/1 LC',    cat: 'cable', file: 'c1l.svg' },
  c2r:      { label: '2/2 RC',    cat: 'cable', file: 'c2r.svg' },
  c2l:      { label: '2/2 LC',    cat: 'cable', file: 'c2l.svg' },
  c12r:     { label: '1/2 RC',    cat: 'cable', file: 'c12r.svg' },
  c12l:     { label: '1/2 LC',    cat: 'cable', file: 'c12l.svg' },
  bobble:   { label: 'Bobble',    cat: 'cable', file: 'bobble.svg' },
  nupp:     { label: 'Nupp',      cat: 'cable', file: 'nupp.svg' },
};

const COLORS = [
  '#ffffff','#f8d7da','#fde9c9','#fff3cd','#d4edda',
  '#cce5ff','#e2ccff','#fddde6','#c8e6c9','#b2ebf2',
  '#ffcdd2','#ef9a9a','#ef5350','#e53935','#b71c1c',
  '#90caf9','#42a5f5','#1e88e5','#1565c0','#0d47a1',
  '#a5d6a7','#66bb6a','#43a047','#2e7d32','#1b5e20',
  '#ce93d8','#ab47bc','#8e24aa','#6a1b9a','#4a148c',
  '#ffcc80','#ffa726','#fb8c00','#e65100','#bf360c',
  '#b0bec5','#78909c','#546e7a','#37474f','#1a1a1a',
];

// ── App state ─────────────────────────────────────────────────────────────────
let rows = 20;
let cols = 24;
let cellSize = 36;
let gridData = [];
let selectedMode = 'erase';

// Draw mode
let isPainting = false;
let paintErase = false;

// Selection mode
let isSelectMode = false;
let isSelecting  = false;
let selAnchor    = null;  // { r, c }
let selRect      = null;  // { r1, c1, r2, c2 }

// ── Bootstrap ─────────────────────────────────────────────────────────────────
async function init() {
  try {
    await loadSymbols();
  } catch (e) {
    document.getElementById('loadingOverlay').textContent =
      'Could not load symbols — please open via a local server (e.g. VS Code Live Server), not as a file:// URL.';
    return;
  }

  document.getElementById('loadingOverlay').classList.add('hidden');
  buildLibrary();
  initGridData();
  renderGrid();

  document.addEventListener('mouseup', onDocMouseUp);
  document.addEventListener('contextmenu', e => {
    if (e.target.closest('#gridArea')) e.preventDefault();
  });
  document.addEventListener('keydown', e => {
    if (e.target.matches('input')) return;
    if (e.key === 'Escape') {
      if (selRect) cancelSelection();
      else if (isSelectMode) toggleSelectMode();
    }
    if (e.key === 's' || e.key === 'S') toggleSelectMode();
    if ((e.key === 'Delete' || e.key === 'Backspace') && selRect) {
      applyToSelection('clear');
    }
  });
}

async function loadSymbols() {
  await Promise.all(
    Object.values(SYMBOLS).map(async sym => {
      const res = await fetch(`symbols/${sym.file}`);
      if (!res.ok) throw new Error(`Failed to load ${sym.file}`);
      sym.svg = await res.text();
    })
  );
}

function onDocMouseUp() {
  if (isSelecting) {
    isSelecting = false;
    // selection stays visible; user clicks a library item to apply or presses Delete to clear
  }
  isPainting = false;
}

// ── Grid data ─────────────────────────────────────────────────────────────────
function initGridData(preserve = false) {
  const prev = gridData;
  gridData = [];
  for (let r = 0; r < rows; r++) {
    gridData[r] = [];
    for (let c = 0; c < cols; c++) {
      gridData[r][c] = (preserve && prev[r] && prev[r][c])
        ? prev[r][c]
        : { sym: null, color: null };
    }
  }
}

// ── Library ───────────────────────────────────────────────────────────────────
function buildLibrary() {
  const targets = { basic: 'basicGrid', dec: 'decGrid', cable: 'cableGrid' };
  Object.entries(SYMBOLS).forEach(([key, sym]) => {
    const el = document.createElement('div');
    el.className = 'sym-item';
    el.dataset.mode = key;
    el.innerHTML = `${sym.svg}<span class="sym-label">${sym.label}</span>`;
    el.onclick = () => selectItem(el);
    document.getElementById(targets[sym.cat]).appendChild(el);
  });

  COLORS.forEach(hex => {
    const sw = document.createElement('div');
    sw.className = 'color-swatch';
    sw.style.background = hex;
    sw.dataset.mode = 'color:' + hex;
    sw.title = hex;
    sw.onclick = () => selectItem(sw);
    document.getElementById('colorGrid').appendChild(sw);
  });
}

function selectItem(el) {
  document.querySelectorAll('.sym-item, .color-swatch').forEach(i => i.classList.remove('selected'));
  el.classList.add('selected');
  selectedMode = el.dataset.mode;
  if (selRect) applyToSelection('fill');
}

// ── Grid rendering ────────────────────────────────────────────────────────────
function renderGrid() {
  const area = document.getElementById('gridArea');
  const cs = cellSize;
  let html = '<div class="grid-wrap">';

  // Column numbers
  html += '<div class="grid-top-row"><div class="col-num-spacer"></div><div class="col-nums">';
  for (let c = 0; c < cols; c++) {
    const num = cols - c;
    html += `<div class="col-num${num % 5 === 0 ? ' major' : ''}" style="width:${cs}px">${num % 5 === 0 ? num : ''}</div>`;
  }
  html += '</div></div>';

  // Row numbers + grid
  html += '<div class="grid-rows"><div class="row-nums-left">';
  for (let r = 0; r < rows; r++) {
    const num = rows - r;
    html += `<div class="row-num${num % 5 === 0 ? ' major' : ''}" style="height:${cs}px">${num % 5 === 0 ? num : ''}</div>`;
  }
  html += '</div>';

  html += `<div class="pattern-grid${isSelectMode ? ' select-mode' : ''}" id="patternGrid" style="grid-template-columns:repeat(${cols},${cs}px)">`;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      html += renderCellHTML(r, c);
    }
  }
  html += '<div id="selOverlay"></div>';
  html += '</div></div></div>';

  area.innerHTML = html;

  const grid = document.getElementById('patternGrid');
  grid.addEventListener('mousedown', onGridMouseDown);
  grid.addEventListener('mouseover', onGridMouseOver);

  if (selRect) updateSelOverlay();
}

function renderCellHTML(r, c) {
  const d = gridData[r][c];
  const borderR = (cols - c) % 5 === 0 ? '2px solid #999' : '1px solid #ddd';
  const borderB = (rows - r) % 5 === 0 ? '2px solid #999' : '1px solid #ddd';
  let bg = d.color || '#fff';
  let inner = '';
  if (d.sym && SYMBOLS[d.sym]) {
    if (SYMBOLS[d.sym].noStitch) bg = '#555';
    else inner = SYMBOLS[d.sym].svg;
  }
  return `<div class="cell" data-r="${r}" data-c="${c}" style="width:${cellSize}px;height:${cellSize}px;background:${bg};border-right:${borderR};border-bottom:${borderB};" onmousedown="return false">${inner}</div>`;
}

function patchCell(r, c) {
  const d = gridData[r][c];
  const cell = document.querySelector(`#patternGrid [data-r="${r}"][data-c="${c}"]`);
  if (!cell) return;
  const borderR = (cols - c) % 5 === 0 ? '2px solid #999' : '1px solid #ddd';
  const borderB = (rows - r) % 5 === 0 ? '2px solid #999' : '1px solid #ddd';
  let bg = d.color || '#fff';
  let inner = '';
  if (d.sym && SYMBOLS[d.sym]) {
    if (SYMBOLS[d.sym].noStitch) bg = '#555';
    else inner = SYMBOLS[d.sym].svg;
  }
  cell.style.background = bg;
  cell.style.borderRight = borderR;
  cell.style.borderBottom = borderB;
  cell.innerHTML = inner;
}

// ── Grid interaction ──────────────────────────────────────────────────────────
function onGridMouseDown(e) {
  const cell = e.target.closest('.cell');
  if (!cell) return;
  const r = parseInt(cell.dataset.r);
  const c = parseInt(cell.dataset.c);

  if (isSelectMode) {
    isSelecting = true;
    selAnchor = { r, c };
    selRect = { r1: r, c1: c, r2: r, c2: c };
    hideSelBar();
    updateSelOverlay();
    return;
  }

  isPainting = true;
  paintErase = e.button === 2;
  applyToCell(r, c);
}

function onGridMouseOver(e) {
  const cell = e.target.closest('.cell');
  if (!cell) return;
  const r = parseInt(cell.dataset.r);
  const c = parseInt(cell.dataset.c);

  if (isSelectMode && isSelecting) {
    selRect = {
      r1: Math.min(selAnchor.r, r), c1: Math.min(selAnchor.c, c),
      r2: Math.max(selAnchor.r, r), c2: Math.max(selAnchor.c, c),
    };
    updateSelOverlay();
    return;
  }

  if (isPainting) applyToCell(r, c);
}

function applyToCell(r, c) {
  const d = gridData[r][c];
  if (paintErase || selectedMode === 'erase') {
    if (!d.sym && !d.color) return;
    d.sym = null; d.color = null;
  } else if (selectedMode.startsWith('color:')) {
    const hex = selectedMode.slice(6);
    if (d.color === hex) return;
    d.color = hex;
  } else {
    if (d.sym === selectedMode) return;
    d.sym = selectedMode;
  }
  patchCell(r, c);
}

// ── Select mode ───────────────────────────────────────────────────────────────
function toggleSelectMode() {
  isSelectMode = !isSelectMode;
  const btn  = document.getElementById('selectModeBtn');
  const grid = document.getElementById('patternGrid');

  if (isSelectMode) {
    btn.classList.add('active');
    if (grid) grid.classList.add('select-mode');
    updateHint('Drag to select an area &nbsp;&#x2022;&nbsp; <kbd>Del</kbd> to clear &nbsp;&#x2022;&nbsp; <kbd>Esc</kbd> to cancel &nbsp;&#x2022;&nbsp; <kbd>S</kbd> to exit');
  } else {
    btn.classList.remove('active');
    if (grid) grid.classList.remove('select-mode');
    cancelSelection();
    updateHint('Click to place &nbsp;&#x2022;&nbsp; Drag to paint &nbsp;&#x2022;&nbsp; Right-click to erase &nbsp;&#x2022;&nbsp; <kbd>S</kbd> to select');
  }
}

function updateSelOverlay() {
  const overlay = document.getElementById('selOverlay');
  if (!overlay || !selRect) return;
  const cs = cellSize;
  const { r1, c1, r2, c2 } = selRect;
  overlay.style.display = 'block';
  overlay.style.left   = (c1 * cs) + 'px';
  overlay.style.top    = (r1 * cs) + 'px';
  overlay.style.width  = ((c2 - c1 + 1) * cs) + 'px';
  overlay.style.height = ((r2 - r1 + 1) * cs) + 'px';
}


function cancelSelection() {
  selRect = null;
  selAnchor = null;
  isSelecting = false;
  const overlay = document.getElementById('selOverlay');
  if (overlay) overlay.style.display = 'none';
}

function applyToSelection(action) {
  if (!selRect) return;
  const { r1, c1, r2, c2 } = selRect;
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      const d = gridData[r][c];
      if (action === 'clear') {
        d.sym = null; d.color = null;
      } else {
        if (selectedMode === 'erase') {
          d.sym = null; d.color = null;
        } else if (selectedMode.startsWith('color:')) {
          d.color = selectedMode.slice(6);
        } else {
          d.sym = selectedMode;
        }
      }
      patchCell(r, c);
    }
  }
  cancelSelection();
}

// ── Controls ──────────────────────────────────────────────────────────────────
function resizeGrid() {
  cancelSelection();
  cols = Math.max(2, Math.min(100, parseInt(document.getElementById('colInput').value) || cols));
  rows = Math.max(2, Math.min(100, parseInt(document.getElementById('rowInput').value) || rows));
  initGridData(true);
  renderGrid();
}

function clearGrid() {
  if (!confirm('Clear the entire grid?')) return;
  cancelSelection();
  initGridData(false);
  renderGrid();
}

let hintDismissed = false;

function updateHint(html) {
  if (hintDismissed) return;
  document.getElementById('hintText').innerHTML = html;
}

function dismissHint() {
  hintDismissed = true;
  document.getElementById('hint').classList.add('dismissed');
}

// ── Export PNG ────────────────────────────────────────────────────────────────
async function exportPNG() {
  const CS = 40, PAD = 36;
  const canvas = document.createElement('canvas');
  canvas.width  = cols * CS + PAD + 2;
  canvas.height = rows * CS + PAD + 2;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f4ede8';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff';
  ctx.fillRect(PAD, PAD, cols * CS, rows * CS);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const d = gridData[r][c];
      ctx.fillStyle = d.sym === 'noStitch' ? '#555' : (d.color || '#fff');
      ctx.fillRect(PAD + c * CS, PAD + r * CS, CS, CS);
    }
  }

  for (let r = 0; r <= rows; r++) {
    const y = PAD + r * CS;
    const major = (rows - r) % 5 === 0 || r === 0 || r === rows;
    ctx.strokeStyle = major ? '#666' : '#ddd';
    ctx.lineWidth   = major ? 1.5 : 0.75;
    ctx.beginPath(); ctx.moveTo(PAD, y); ctx.lineTo(PAD + cols * CS, y); ctx.stroke();
  }
  for (let c = 0; c <= cols; c++) {
    const x = PAD + c * CS;
    const major = (cols - c) % 5 === 0 || c === 0 || c === cols;
    ctx.strokeStyle = major ? '#666' : '#ddd';
    ctx.lineWidth   = major ? 1.5 : 0.75;
    ctx.beginPath(); ctx.moveTo(x, PAD); ctx.lineTo(x, PAD + rows * CS); ctx.stroke();
  }

  ctx.fillStyle = '#999';
  ctx.font = '10px -apple-system,sans-serif';
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (let r = 0; r < rows; r++) {
    const num = rows - r;
    if (num % 5 === 0) ctx.fillText(num, PAD - 4, PAD + r * CS + CS / 2);
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  for (let c = 0; c < cols; c++) {
    const num = cols - c;
    if (num % 5 === 0) ctx.fillText(num, PAD + c * CS + CS / 2, PAD - 3);
  }

  const svgJobs = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const d = gridData[r][c];
      if (d.sym && SYMBOLS[d.sym] && !SYMBOLS[d.sym].noStitch) {
        svgJobs.push({ r, c, svgStr: SYMBOLS[d.sym].svg });
      }
    }
  }
  await Promise.all(svgJobs.map(({ r, c, svgStr }) => new Promise(resolve => {
    const img = new Image();
    const blob = new Blob([svgStr], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      const m = 4;
      ctx.drawImage(img, PAD + c * CS + m, PAD + r * CS + m, CS - m * 2, CS - m * 2);
      URL.revokeObjectURL(url);
      resolve();
    };
    img.src = url;
  })));

  canvas.toBlob(blob => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'knitting-pattern.png';
    a.click();
  });
}

// ── Start ─────────────────────────────────────────────────────────────────────
init();
