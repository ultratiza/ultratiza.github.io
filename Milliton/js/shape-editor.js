// Milliton - Built-in Custom Shape Creator Modal
// Supports multi-color shapes, fill bucket, filled primitives, symmetry, undo/redo, and keyboard shortcuts.

import { getAllShapes, loadCustomShapes, saveCustomShapes, renderShapeSvg } from './shapes.js?v=20261227ae';

export class ShapeEditorModal {
  constructor(onShapesChanged) {
    this.onShapesChanged = onShapesChanged;
    this.modal = document.getElementById('shape-editor-modal');
    this.canvas = document.getElementById('shape-editor-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.nameInput = document.getElementById('shape-editor-name');
    this.categorySelect = document.getElementById('shape-editor-category');
    this.gridSelect = document.getElementById('shape-editor-grid');
    this.snapCheck = document.getElementById('shape-editor-snap');
    this.mirrorXCheck = document.getElementById('shape-editor-mirror-x');
    this.mirrorYCheck = document.getElementById('shape-editor-mirror-y');
    this.colorInput = document.getElementById('se-color');
    this.multicolorCheck = document.getElementById('se-multicolor');
    this.filledCheck = document.getElementById('se-filled');
    this.listEl = document.getElementById('shape-editor-list');

    this.mode = 'line'; // 'line' | 'freehand' | 'rect' | 'circle' | 'fill'
    this.paths = []; // Array<{ points: Array<[nx, ny]>, color: string|null, filled?: boolean }>
    this.undoStack = [];
    this.redoStack = [];
    this.activePath = null;
    this.dragStart = null;
    this.hoverPt = null;
    this.editingId = null;
    this.editingOrigName = '';
    this.listTab = 'custom'; // 'custom' | 'builtin'

    this.bindEvents();
  }

  isOpen() {
    return !!(this.modal && !this.modal.classList.contains('hidden'));
  }

  setMode(mode) {
    this.finishActivePolyline();
    this.mode = mode;
    this.modal.querySelectorAll('[data-se-mode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.seMode === mode);
    });
    this.render();
  }

  pushUndoSnapshot() {
    this.undoStack.push(JSON.parse(JSON.stringify(this.paths)));
    if (this.undoStack.length > 60) this.undoStack.shift();
    this.redoStack = [];
  }

  undo() {
    if (this.activePath && this.activePath.length > 0) {
      this.activePath.pop();
      if (this.activePath.length === 0) this.activePath = null;
      this.render();
      return;
    }
    if (this.undoStack.length === 0) return;
    this.redoStack.push(JSON.parse(JSON.stringify(this.paths)));
    this.paths = this.undoStack.pop();
    this.render();
  }

  redo() {
    if (this.redoStack.length === 0) return;
    this.undoStack.push(JSON.parse(JSON.stringify(this.paths)));
    this.paths = this.redoStack.pop();
    this.render();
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
    if (e.key === 'Enter') {
      e.preventDefault();
      this.finishActivePolyline();
      return true;
    }
    if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      this.undo();
      return true;
    }
    if (!ctrl && !e.altKey) {
      if (k === 'l') { e.preventDefault(); this.setMode('line'); return true; }
      if (k === 'b') { e.preventDefault(); this.setMode('freehand'); return true; }
      if (k === 'r') { e.preventDefault(); this.setMode('rect'); return true; }
      if (k === 'c') { e.preventDefault(); this.setMode('circle'); return true; }
      if (k === 'f') { e.preventDefault(); this.setMode('fill'); return true; }
    }
    return false;
  }

  bindEvents() {
    document.getElementById('btn-close-shape-editor').addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });

    this.modal.querySelectorAll('[data-se-mode]').forEach((btn) => {
      btn.addEventListener('click', () => this.setMode(btn.dataset.seMode));
    });

    this.colorInput?.addEventListener('input', () => {
      if (this.multicolorCheck && !this.multicolorCheck.checked) {
        this.multicolorCheck.checked = true;
      }
      this.render();
    });

    document.getElementById('se-btn-undo').addEventListener('click', () => this.undo());
    document.getElementById('se-btn-redo')?.addEventListener('click', () => this.redo());

    document.getElementById('se-btn-clear').addEventListener('click', () => {
      if (this.paths.length > 0) this.pushUndoSnapshot();
      this.paths = [];
      this.activePath = null;
      this.editingId = null;
      this.nameInput.value = '';
      this.render();
    });

    document.getElementById('se-btn-save').addEventListener('click', () => this.saveCurrentShape(false));
    document.getElementById('se-btn-save-as-new')?.addEventListener('click', () => this.saveCurrentShape(true));

    this.modal.querySelectorAll('[data-se-list-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        this.listTab = tabBtn.dataset.seListTab;
        this.modal.querySelectorAll('[data-se-list-tab]').forEach((b) => b.classList.toggle('active', b === tabBtn));
        this.refreshSavedList();
      });
    });

    document.getElementById('se-btn-export').addEventListener('click', () => {
      const shapes = loadCustomShapes();
      const blob = new Blob([JSON.stringify(shapes, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'milliton-formas-personalizadas.json';
      a.click();
      URL.revokeObjectURL(url);
    });

    const importInput = document.getElementById('se-import-file');
    document.getElementById('se-btn-import').addEventListener('click', () => importInput.click());
    importInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const imported = JSON.parse(text);
        if (!Array.isArray(imported)) throw new Error('Formato inválido');
        const existing = loadCustomShapes();
        const existingIds = new Set(existing.map((s) => s.id));
        let added = 0;
        for (const item of imported) {
          if (item && item.name && Array.isArray(item.paths) && item.paths.length > 0) {
            const id = existingIds.has(item.id)
              ? `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
              : (item.id || `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
            existing.push({ ...item, id, isCustom: true });
            existingIds.add(id);
            added++;
          }
        }
        saveCustomShapes(existing);
        this.refreshSavedList();
        this.onShapesChanged?.();
        alert(`Se importaron ${added} forma(s) personalizada(s).`);
      } catch (err) {
        alert('Error al importar JSON de formas: ' + err.message);
      }
      importInput.value = '';
    });

    this.gridSelect.addEventListener('change', () => this.render());
    this.mirrorXCheck.addEventListener('change', () => this.render());
    this.mirrorYCheck.addEventListener('change', () => this.render());

    // Canvas pointer interactions
    this.canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    this.canvas.addEventListener('pointermove', (e) => this.onPointerMove(e));
    this.canvas.addEventListener('pointerup', (e) => this.onPointerUp(e));
    this.canvas.addEventListener('dblclick', () => this.finishActivePolyline());
    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.finishActivePolyline();
    });
  }

  normalizeEntry(entry) {
    if (Array.isArray(entry)) return { points: entry, color: null, filled: false };
    return {
      points: entry.points || [],
      color: entry.color || null,
      filled: !!entry.filled,
    };
  }

  open(initialShape = null) {
    this.modal.classList.remove('hidden');
    this.undoStack = [];
    this.redoStack = [];
    if (initialShape && Array.isArray(initialShape.paths) && initialShape.paths.length > 0) {
      if (initialShape.isCustom) {
        this.editingId = initialShape.id;
        this.editingOrigName = initialShape.name || '';
        this.nameInput.value = initialShape.name || '';
        this.categorySelect.value = initialShape.category || 'custom';
      } else {
        // Built-in shape: load into editor ready to remix & save as a new custom shape!
        this.editingId = null;
        this.editingOrigName = '';
        this.nameInput.value = `${initialShape.name || 'Forma'} (2)`;
        this.categorySelect.value = 'custom';
      }
      this.paths = JSON.parse(JSON.stringify(initialShape.paths)).map((p) => this.normalizeEntry(p));
      const hasColor = this.paths.some((p) => !!p.color);
      if (this.multicolorCheck) this.multicolorCheck.checked = hasColor;
    } else {
      this.editingId = null;
      this.editingOrigName = '';
      this.nameInput.value = '';
      this.paths = [];
      if (this.multicolorCheck) this.multicolorCheck.checked = false;
    }
    this.activePath = null;
    this.dragStart = null;
    this.refreshSavedList();
    this.render();
  }

  close() {
    this.finishActivePolyline();
    this.modal.classList.add('hidden');
  }

  getActiveColor() {
    if (this.multicolorCheck && this.multicolorCheck.checked && this.colorInput) {
      return this.colorInput.value || '#f8fafc';
    }
    return null;
  }

  getNormPoint(e, ignoreSnap = false) {
    const rect = this.canvas.getBoundingClientRect();
    let nx = (e.clientX - rect.left) / rect.width;
    let ny = (e.clientY - rect.top) / rect.height;
    nx = Math.max(0.02, Math.min(0.98, nx));
    ny = Math.max(0.02, Math.min(0.98, ny));
    if (!ignoreSnap && this.snapCheck.checked) {
      const divs = parseInt(this.gridSelect.value, 10) || 12;
      nx = Math.round(nx * divs) / divs;
      ny = Math.round(ny * divs) / divs;
    }
    return [Number(nx.toFixed(4)), Number(ny.toFixed(4))];
  }

  pushPathWithSymmetry(pts, filled = false) {
    if (!pts || pts.length < 2) return;
    this.pushUndoSnapshot();
    const color = this.getActiveColor();
    const make = (p) => ({ points: p, color, filled: !!filled });
    this.paths.push(make(pts));
    const mx = this.mirrorXCheck.checked;
    const my = this.mirrorYCheck.checked;
    if (mx) this.paths.push(make(pts.map(([x, y]) => [Number((1 - x).toFixed(4)), y])));
    if (my) this.paths.push(make(pts.map(([x, y]) => [x, Number((1 - y).toFixed(4))])));
    if (mx && my) this.paths.push(make(pts.map(([x, y]) => [Number((1 - x).toFixed(4)), Number((1 - y).toFixed(4))])));
  }

  finishActivePolyline() {
    if (this.mode === 'line' && this.activePath && this.activePath.length >= 2) {
      const first = this.activePath[0];
      const last = this.activePath[this.activePath.length - 1];
      const isClosed = this.activePath.length >= 3 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.03;
      this.pushPathWithSymmetry(this.activePath, isClosed && !!this.filledCheck?.checked);
    }
    this.activePath = null;
    this.dragStart = null;
    this.render();
  }

  bucketFillAtNorm(nx, ny) {
    const size = 180;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d', { willReadFrequently: true });
    octx.fillStyle = '#0f172a';
    octx.fillRect(0, 0, size, size);
    octx.lineWidth = 2.2;
    octx.lineCap = 'round';
    octx.lineJoin = 'round';
    for (const entry of this.paths) {
      const col = entry.color || '#f8fafc';
      octx.strokeStyle = col;
      octx.fillStyle = col;
      this.drawPoly(octx, entry.points, size, size, entry.filled);
    }

    const sx = Math.max(0, Math.min(size - 1, Math.floor(nx * size)));
    const sy = Math.max(0, Math.min(size - 1, Math.floor(ny * size)));
    const data = octx.getImageData(0, 0, size, size).data;
    const i0 = (sy * size + sx) * 4;
    const tr = data[i0], tg = data[i0 + 1], tb = data[i0 + 2];
    const tol = 32;
    const matches = (x, y) => {
      const i = (y * size + x) * 4;
      return Math.abs(data[i] - tr) <= tol && Math.abs(data[i + 1] - tg) <= tol && Math.abs(data[i + 2] - tb) <= tol;
    };

    const visited = new Uint8Array(size * size);
    const stack = [sx, sy];
    let count = 0;
    while (stack.length > 0) {
      const y = stack.pop();
      let x = stack.pop();
      if (y < 0 || y >= size) continue;
      const row = y * size;
      while (x >= 0 && !visited[row + x] && matches(x, y)) x--;
      x++;
      let upOn = false, dnOn = false;
      while (x < size && !visited[row + x] && matches(x, y)) {
        visited[row + x] = 1;
        count++;
        if (y > 0) {
          const u = !visited[(y - 1) * size + x] && matches(x, y - 1);
          if (!upOn && u) { stack.push(x, y - 1); upOn = true; }
          else if (upOn && !u) upOn = false;
        }
        if (y < size - 1) {
          const d = !visited[(y + 1) * size + x] && matches(x, y + 1);
          if (!dnOn && d) { stack.push(x, y + 1); dnOn = true; }
          else if (dnOn && !d) dnOn = false;
        }
        x++;
      }
    }
    if (count < 4 || count > size * size * 0.92) return;

    // Convert filled mask to clean normalized vector scanlines
    this.pushUndoSnapshot();
    const color = this.getActiveColor();
    const step = 2;
    for (let y = 0; y < size; y += step) {
      const row = y * size;
      let x = 0;
      while (x < size) {
        while (x < size && !visited[row + x]) x++;
        if (x >= size) break;
        const x0 = x;
        while (x < size && visited[row + x]) x++;
        const x1 = x - 1;
        if (x1 > x0) {
          const nyVal = Number(((y + 0.5) / size).toFixed(4));
          this.paths.push({
            points: [
              [Number((x0 / size).toFixed(4)), nyVal],
              [Number((x1 / size).toFixed(4)), nyVal],
            ],
            color,
            filled: false,
          });
        }
      }
    }
    this.render();
  }

  applyModifierConstraint(pt, e) {
    if (!(e.ctrlKey || e.shiftKey)) return pt;
    if ((this.mode === 'rect' || this.mode === 'circle') && this.dragStart) {
      const [x0, y0] = this.dragStart;
      const dx = pt[0] - x0;
      const dy = pt[1] - y0;
      const side = Math.max(Math.abs(dx), Math.abs(dy));
      return [
        Number(Math.max(0.02, Math.min(0.98, x0 + (dx >= 0 ? side : -side))).toFixed(4)),
        Number(Math.max(0.02, Math.min(0.98, y0 + (dy >= 0 ? side : -side))).toFixed(4)),
      ];
    }
    if (this.mode === 'line' && this.activePath && this.activePath.length > 0) {
      const [x0, y0] = this.activePath[this.activePath.length - 1];
      const dx = pt[0] - x0;
      const dy = pt[1] - y0;
      const len = Math.hypot(dx, dy);
      const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12);
      return [
        Number(Math.max(0.02, Math.min(0.98, x0 + Math.cos(ang) * len)).toFixed(4)),
        Number(Math.max(0.02, Math.min(0.98, y0 + Math.sin(ang) * len)).toFixed(4)),
      ];
    }
    return pt;
  }

  onPointerDown(e) {
    if (e.button === 2) return;
    if (this.mode === 'fill') {
      const pt = this.getNormPoint(e, true);
      this.bucketFillAtNorm(pt[0], pt[1]);
      return;
    }
    const pt = this.applyModifierConstraint(this.getNormPoint(e), e);
    if (this.mode === 'line') {
      if (!this.activePath) {
        this.activePath = [pt];
      } else {
        const first = this.activePath[0];
        if (this.activePath.length >= 3 && Math.hypot(pt[0] - first[0], pt[1] - first[1]) < 0.035) {
          this.activePath.push([...first]);
          this.finishActivePolyline();
          return;
        }
        this.activePath.push(pt);
      }
      this.render();
    } else if (this.mode === 'freehand') {
      this.canvas.setPointerCapture(e.pointerId);
      this.activePath = [pt];
      this.render();
    } else if (this.mode === 'rect' || this.mode === 'circle') {
      this.canvas.setPointerCapture(e.pointerId);
      this.dragStart = pt;
      this.hoverPt = pt;
      this.render();
    }
  }

  onPointerMove(e) {
    if (this.mode === 'fill') {
      this.hoverPt = this.getNormPoint(e, true);
      this.render();
      return;
    }
    const pt = this.applyModifierConstraint(this.getNormPoint(e), e);
    this.hoverPt = pt;
    if (this.mode === 'freehand' && this.activePath) {
      const last = this.activePath[this.activePath.length - 1];
      if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) > 0.012) {
        this.activePath.push(pt);
      }
    }
    this.render();
  }

  onPointerUp(e) {
    if (this.mode === 'fill') return;
    const pt = this.applyModifierConstraint(this.getNormPoint(e), e);
    if (this.mode === 'freehand' && this.activePath) {
      if (this.activePath.length >= 2) {
        const first = this.activePath[0];
        const last = this.activePath[this.activePath.length - 1];
        const closed = this.activePath.length >= 4 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.05;
        this.pushPathWithSymmetry(this.activePath, closed && !!this.filledCheck?.checked);
      }
      this.activePath = null;
      this.render();
    } else if ((this.mode === 'rect' || this.mode === 'circle') && this.dragStart) {
      const [x0, y0] = this.dragStart;
      const [x1, y1] = pt;
      const isFilled = !!this.filledCheck?.checked;
      if (Math.hypot(x1 - x0, y1 - y0) > 0.01) {
        if (this.mode === 'rect') {
          this.pushPathWithSymmetry([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], isFilled);
        } else {
          const cx = (x0 + x1) / 2;
          const cy = (y0 + y1) / 2;
          const rx = Math.abs(x1 - x0) / 2;
          const ry = Math.abs(y1 - y0) / 2;
          const pts = [];
          for (let i = 0; i <= 36; i++) {
            const a = (i / 36) * Math.PI * 2;
            pts.push([Number((cx + Math.cos(a) * rx).toFixed(4)), Number((cy + Math.sin(a) * ry).toFixed(4))]);
          }
          this.pushPathWithSymmetry(pts, isFilled);
        }
      }
      this.dragStart = null;
      this.render();
    }
  }

  saveCurrentShape(forceAsNew = false) {
    this.finishActivePolyline();
    if (this.paths.length === 0) {
      alert('Dibuja al menos un trazo antes de guardar la forma.');
      return;
    }
    let name = this.nameInput.value.trim() || `Forma ${loadCustomShapes().length + 1}`;
    if (forceAsNew && this.editingId && name === this.editingOrigName) {
      name = `${name} (2)`;
    }
    const category = this.categorySelect.value || 'custom';
    const shapes = loadCustomShapes();

    // Store plain arrays if monochrome & unfilled (compact), or rich objects when colored/filled
    const serializedPaths = this.paths.map((entry) =>
      entry.color || entry.filled
        ? { points: entry.points, color: entry.color || null, filled: !!entry.filled }
        : entry.points
    );

    if (this.editingId && !forceAsNew) {
      const idx = shapes.findIndex((s) => s.id === this.editingId);
      if (idx >= 0) {
        shapes[idx] = { ...shapes[idx], name, category, paths: JSON.parse(JSON.stringify(serializedPaths)) };
      }
    } else {
      shapes.push({
        id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        category,
        isCustom: true,
        paths: JSON.parse(JSON.stringify(serializedPaths)),
        createdAt: Date.now(),
      });
    }

    saveCustomShapes(shapes);
    this.editingId = null;
    this.editingOrigName = '';
    this.nameInput.value = '';
    this.paths = [];
    this.undoStack = [];
    this.redoStack = [];
    this.refreshSavedList();
    this.onShapesChanged?.();
    this.render();
  }

  refreshSavedList() {
    if (this.listTab === 'builtin') {
      const builtins = getAllShapes().filter((s) => !s.isCustom && Array.isArray(s.paths) && s.paths.length > 0);
      this.listEl.innerHTML = builtins
        .map(
          (s) => `
        <div class="se-saved-item" data-id="${s.id}">
          <div class="se-saved-preview">${renderShapeSvg(s, 24)}</div>
          <div class="se-saved-meta">
            <div class="se-saved-name">${s.name}</div>
            <div class="se-saved-cat">${s.category === 'dnd' ? 'D&D' : 'Básicas'}</div>
          </div>
          <button class="icon-btn" data-se-edit-builtin="${s.id}" title="Editar / Guardar como nueva">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
          </button>
        </div>`
        )
        .join('');

      this.listEl.querySelectorAll('[data-se-edit-builtin]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const s = builtins.find((x) => x.id === btn.dataset.seEditBuiltin);
          if (s) this.open(s);
        });
      });
      return;
    }

    const shapes = loadCustomShapes();
    if (shapes.length === 0) {
      this.listEl.innerHTML = '<div class="se-empty">Aún no tienes formas propias. ¡Dibuja una a la izquierda y guárdala!</div>';
      return;
    }
    this.listEl.innerHTML = shapes
      .map(
        (s) => `
      <div class="se-saved-item" data-id="${s.id}">
        <div class="se-saved-preview">${renderShapeSvg(s, 24)}</div>
        <div class="se-saved-meta">
          <div class="se-saved-name">${s.name}</div>
          <div class="se-saved-cat">${s.category === 'dnd' ? 'D&D' : s.category === 'paint' ? 'Básicas' : 'Propias'}</div>
        </div>
        <button class="icon-btn" data-se-edit="${s.id}" title="Editar">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
        </button>
        <button class="icon-btn danger" data-se-del="${s.id}" title="Eliminar">
          <svg width="11" height="11" viewBox="0 0 10 10"><path d="M2 2l6 6M8 2L2 8" stroke="currentColor" stroke-width="1.4"/></svg>
        </button>
      </div>`
      )
      .join('');

    this.listEl.querySelectorAll('[data-se-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = loadCustomShapes().find((x) => x.id === btn.dataset.seEdit);
        if (s) this.open(s);
      });
    });

    this.listEl.querySelectorAll('[data-se-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const remaining = loadCustomShapes().filter((x) => x.id !== btn.dataset.seDel);
        saveCustomShapes(remaining);
        this.refreshSavedList();
        this.onShapesChanged?.();
      });
    });
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Background
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Grid
    const divs = parseInt(this.gridSelect.value, 10) || 12;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < divs; i++) {
      const p = (i / divs) * w;
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
    }
    ctx.stroke();

    // Center symmetry axes
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.35)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Committed paths (supports multicolor & filled)
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const entry of this.paths) {
      const col = entry.color || '#f8fafc';
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      this.drawPoly(ctx, entry.points, w, h, entry.filled);
    }

    const previewColor = this.getActiveColor() || '#38bdf8';

    // Active polyline / freehand
    if (this.activePath && this.activePath.length > 0) {
      ctx.strokeStyle = previewColor;
      this.drawPoly(ctx, this.activePath, w, h, false);
      if (this.mode === 'line' && this.hoverPt) {
        const last = this.activePath[this.activePath.length - 1];
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(last[0] * w, last[1] * h);
        ctx.lineTo(this.hoverPt[0] * w, this.hoverPt[1] * h);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Active rect / circle preview
    if (this.dragStart && this.hoverPt) {
      const [x0, y0] = this.dragStart;
      const [x1, y1] = this.hoverPt;
      ctx.strokeStyle = previewColor;
      ctx.fillStyle = previewColor;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      if (this.mode === 'rect') {
        ctx.rect(x0 * w, y0 * h, (x1 - x0) * w, (y1 - y0) * h);
      } else {
        ctx.ellipse(
          ((x0 + x1) / 2) * w,
          ((y0 + y1) / 2) * h,
          Math.abs(x1 - x0) * w * 0.5,
          Math.abs(y1 - y0) * h * 0.5,
          0, 0, Math.PI * 2
        );
      }
      if (this.filledCheck?.checked) {
        ctx.save();
        ctx.globalAlpha = 0.25;
        ctx.fill();
        ctx.restore();
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Hover snap dot
    if (this.hoverPt) {
      ctx.fillStyle = previewColor;
      ctx.beginPath();
      ctx.arc(this.hoverPt[0] * w, this.hoverPt[1] * h, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPoly(ctx, poly, w, h, filled = false) {
    if (!poly || poly.length === 0) return;
    ctx.beginPath();
    poly.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x * w, y * h);
      else ctx.lineTo(x * w, y * h);
    });
    if (filled) {
      ctx.closePath();
      ctx.fill();
    }
    ctx.stroke();
  }
}
