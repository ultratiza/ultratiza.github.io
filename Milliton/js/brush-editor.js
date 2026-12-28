// Milliton - Custom Brush Creator Modal (draw tip or import SVG/PNG + live test pad)

import {
  loadCustomBrushes,
  saveCustomBrushes,
  importBrushTipFile,
  mulberry32,
} from './brushes.js?v=20261227aa';

export class BrushEditorModal {
  constructor(onUpdated) {
    this.onUpdated = onUpdated;
    this.modal = document.getElementById('brush-editor-modal');
    this.tipCanvas = document.getElementById('be-tip-canvas');
    this.testCanvas = document.getElementById('be-test-canvas');
    if (!this.modal || !this.tipCanvas) return;

    this.tipCtx = this.tipCanvas.getContext('2d');
    this.testCtx = this.testCanvas ? this.testCanvas.getContext('2d') : null;
    this.mode = 'draw'; // 'draw' | 'erase'
    this.tipBrushSize = 14;
    this.isDrawingTip = false;
    this.lastTipPt = null;
    this.isTesting = false;
    this.lastTestPt = null;
    this.undoStack = [];
    this.redoStack = [];

    this.bindUI();
    this.clearTip(true, false);
  }

  isOpen() {
    return !!(this.modal && !this.modal.classList.contains('hidden'));
  }

  setMode(mode) {
    this.mode = mode;
    this.modal.querySelectorAll('[data-be-mode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.beMode === mode);
    });
  }

  pushUndoSnapshot() {
    const imgData = this.tipCtx.getImageData(0, 0, this.tipCanvas.width, this.tipCanvas.height);
    this.undoStack.push(imgData);
    if (this.undoStack.length > 35) this.undoStack.shift();
    this.redoStack = [];
  }

  undo() {
    if (this.undoStack.length === 0) return;
    this.redoStack.push(this.tipCtx.getImageData(0, 0, this.tipCanvas.width, this.tipCanvas.height));
    const prev = this.undoStack.pop();
    this.tipCtx.putImageData(prev, 0, 0);
  }

  redo() {
    if (this.redoStack.length === 0) return;
    this.undoStack.push(this.tipCtx.getImageData(0, 0, this.tipCanvas.width, this.tipCanvas.height));
    const next = this.redoStack.pop();
    this.tipCtx.putImageData(next, 0, 0);
  }

  handleKeyDown(e) {
    if (!this.isOpen()) return false;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) {
      return false;
    }
    const ctrl = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (ctrl && k === 'z' && !e.shiftKey) {
      e.preventDefault();
      this.undo();
      return true;
    }
    if ((ctrl && k === 'y') || (ctrl && e.shiftKey && k === 'z')) {
      e.preventDefault();
      this.redo();
      return true;
    }
    if (!ctrl && !e.altKey) {
      if (k === 'b') { e.preventDefault(); this.setMode('draw'); return true; }
      if (k === 'e') { e.preventDefault(); this.setMode('erase'); return true; }
      if (e.key === '[') {
        e.preventDefault();
        this.tipBrushSize = Math.max(2, this.tipBrushSize - 3);
        const sl = document.getElementById('be-tip-size');
        if (sl) sl.value = String(this.tipBrushSize);
        return true;
      }
      if (e.key === ']') {
        e.preventDefault();
        this.tipBrushSize = Math.min(48, this.tipBrushSize + 3);
        const sl = document.getElementById('be-tip-size');
        if (sl) sl.value = String(this.tipBrushSize);
        return true;
      }
    }
    return false;
  }

  bindUI() {
    document.getElementById('btn-close-brush-editor')?.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });

    this.modal.querySelectorAll('[data-be-mode]').forEach((btn) => {
      btn.addEventListener('click', () => this.setMode(btn.dataset.beMode));
    });

    document.getElementById('be-btn-undo')?.addEventListener('click', () => this.undo());
    document.getElementById('be-btn-redo')?.addEventListener('click', () => this.redo());
    document.getElementById('be-btn-clear')?.addEventListener('click', () => this.clearTip(false, true));
    document.getElementById('be-tip-size')?.addEventListener('input', (e) => {
      this.tipBrushSize = parseInt(e.target.value, 10) || 14;
    });

    const fileInput = document.getElementById('be-import-svg-file');
    document.getElementById('be-btn-import-svg')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      fileInput.value = '';
      if (!file) return;
      const tipUrl = await importBrushTipFile(file);
      if (!tipUrl) return;
      const img = new Image();
      img.onload = () => {
        this.pushUndoSnapshot();
        this.tipCtx.clearRect(0, 0, this.tipCanvas.width, this.tipCanvas.height);
        this.tipCtx.drawImage(img, 0, 0, this.tipCanvas.width, this.tipCanvas.height);
        const nameInp = document.getElementById('be-name');
        if (nameInp && !nameInp.value.trim()) {
          nameInp.value = file.name.replace(/\.[^.]+$/, '');
        }
        this.clearTestPad();
      };
      img.src = tipUrl;
    });

    document.getElementById('be-btn-save')?.addEventListener('click', () => this.saveCurrentBrush());
    document.getElementById('be-btn-clear-test')?.addEventListener('click', () => this.clearTestPad());

    // Tip drawing events
    const getPos = (canvas, e) => {
      const r = canvas.getBoundingClientRect();
      return [
        ((e.clientX - r.left) / Math.max(1, r.width)) * canvas.width,
        ((e.clientY - r.top) / Math.max(1, r.height)) * canvas.height,
      ];
    };

    this.tipCanvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.pushUndoSnapshot();
      this.isDrawingTip = true;
      this.tipCanvas.setPointerCapture(e.pointerId);
      const pt = getPos(this.tipCanvas, e);
      this.lastTipPt = pt;
      this.drawTipSegment(pt, pt);
    });
    this.tipCanvas.addEventListener('pointermove', (e) => {
      if (!this.isDrawingTip) return;
      const pt = getPos(this.tipCanvas, e);
      this.drawTipSegment(this.lastTipPt || pt, pt);
      this.lastTipPt = pt;
    });
    const endTip = () => {
      this.isDrawingTip = false;
      this.lastTipPt = null;
    };
    this.tipCanvas.addEventListener('pointerup', endTip);
    this.tipCanvas.addEventListener('pointercancel', endTip);

    // Live test pad events
    if (this.testCanvas) {
      this.testCanvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.isTesting = true;
        this.testCanvas.setPointerCapture(e.pointerId);
        const pt = getPos(this.testCanvas, e);
        this.lastTestPt = pt;
        this.stampTestSegment(pt, pt);
      });
      this.testCanvas.addEventListener('pointermove', (e) => {
        if (!this.isTesting) return;
        const pt = getPos(this.testCanvas, e);
        this.stampTestSegment(this.lastTestPt || pt, pt);
        this.lastTestPt = pt;
      });
      const endTest = () => {
        this.isTesting = false;
        this.lastTestPt = null;
      };
      this.testCanvas.addEventListener('pointerup', endTest);
      this.testCanvas.addEventListener('pointercancel', endTest);
    }
  }

  drawTipSegment(a, b) {
    const ctx = this.tipCtx;
    ctx.save();
    ctx.globalCompositeOperation = this.mode === 'erase' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = this.tipBrushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
    ctx.restore();
  }

  stampTestSegment(a, b) {
    if (!this.testCtx) return;
    const spacing = Math.max(0.08, parseFloat(document.getElementById('be-spacing')?.value) || 0.25);
    const scatter = Math.max(0, parseFloat(document.getElementById('be-scatter')?.value) || 0);
    const follow = !!document.getElementById('be-follow')?.checked;
    const size = 26;
    const step = Math.max(2, size * spacing);
    const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(dist / step));
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const rng = mulberry32(Math.floor(a[0] * 31 + b[1] * 97));

    for (let i = 0; i <= steps; i++) {
      const t = steps > 0 ? i / steps : 0;
      const ox = scatter > 0 ? (rng() - 0.5) * size * scatter * 2 : 0;
      const oy = scatter > 0 ? (rng() - 0.5) * size * scatter * 2 : 0;
      const x = a[0] + (b[0] - a[0]) * t + ox;
      const y = a[1] + (b[1] - a[1]) * t + oy;
      this.testCtx.save();
      this.testCtx.translate(x, y);
      if (follow && dist > 1) this.testCtx.rotate(angle);
      this.testCtx.drawImage(this.tipCanvas, -size / 2, -size / 2, size, size);
      this.testCtx.restore();
    }
  }

  clearTip(withDefaultDot = false, recordUndo = true) {
    if (recordUndo) this.pushUndoSnapshot();
    this.tipCtx.clearRect(0, 0, this.tipCanvas.width, this.tipCanvas.height);
    if (withDefaultDot) {
      this.tipCtx.fillStyle = '#ffffff';
      this.tipCtx.beginPath();
      this.tipCtx.arc(this.tipCanvas.width / 2, this.tipCanvas.height / 2, 42, 0, Math.PI * 2);
      this.tipCtx.fill();
    }
    this.clearTestPad();
  }

  clearTestPad() {
    if (!this.testCtx || !this.testCanvas) return;
    this.testCtx.clearRect(0, 0, this.testCanvas.width, this.testCanvas.height);
  }

  open() {
    this.renderSavedList();
    this.clearTestPad();
    this.modal.classList.remove('hidden');
  }

  close() {
    this.modal.classList.add('hidden');
  }

  saveCurrentBrush() {
    const nameEl = document.getElementById('be-name');
    const name = (nameEl?.value || '').trim() || `Brush ${Date.now().toString().slice(-3)}`;
    const spacing = Math.max(0.08, Math.min(2.0, parseFloat(document.getElementById('be-spacing')?.value) || 0.25));
    const scatter = Math.max(0, Math.min(2.5, parseFloat(document.getElementById('be-scatter')?.value) || 0));
    const angleFollow = !!document.getElementById('be-follow')?.checked;

    // Downscale tip to crisp 128x128 PNG
    const out = document.createElement('canvas');
    out.width = 128;
    out.height = 128;
    out.getContext('2d').drawImage(this.tipCanvas, 0, 0, 128, 128);
    const tipDataUrl = out.toDataURL('image/png');

    const list = loadCustomBrushes();
    const brush = {
      id: `custom_brush_${Date.now()}`,
      name,
      kind: 'custom',
      tipDataUrl,
      spacing,
      scatter,
      angleFollow,
    };
    list.push(brush);
    saveCustomBrushes(list);
    if (nameEl) nameEl.value = '';
    this.renderSavedList();
    if (this.onUpdated) this.onUpdated(brush.id);
  }

  renderSavedList() {
    const el = document.getElementById('be-saved-list');
    if (!el) return;
    const list = loadCustomBrushes();
    el.innerHTML = '';
    if (list.length === 0) {
      el.innerHTML = '<div class="hint-text" style="padding:6px;">No custom brushes yet.</div>';
      return;
    }
    for (const b of list) {
      const row = document.createElement('div');
      row.className = 'be-saved-row';
      row.innerHTML = `<img src="${b.tipDataUrl}" class="brush-tip-thumb" alt="" /><span>${b.name}</span>`;
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'flat-btn xs danger';
      del.textContent = '×';
      del.addEventListener('click', () => {
        saveCustomBrushes(loadCustomBrushes().filter((x) => x.id !== b.id));
        this.renderSavedList();
        if (this.onUpdated) this.onUpdated(null);
      });
      row.appendChild(del);
      el.appendChild(row);
    }
  }
}
