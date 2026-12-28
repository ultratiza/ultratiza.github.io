// Milliton - Photoshop-style Grouped Flyout Toolbar & Visual Drag-and-Drop Customizer

import { t } from './i18n.js?v=20261227ai';

const TOOLBAR_KEY = 'milliton_toolbar_v2';

export const TOOL_DEFS = {
  pointer: {
    id: 'pointer',
    key: 'V',
    titleKey: 'tool_pointer',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3l14 9-6.5 1.8L9.5 21 5 3Z"/></svg>',
  },
  brush: {
    id: 'brush',
    key: 'B',
    titleKey: 'tool_brush',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>',
  },
  eraser: {
    id: 'eraser',
    key: 'E',
    titleKey: 'tool_eraser',
    group: 'eraser',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg>',
  },
  smudge: {
    id: 'smudge',
    key: 'D',
    titleKey: 'tool_smudge',
    group: 'eraser',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.7 6.3 9.4a7.5 7.5 0 1 0 11.4 0L12 2.7Z"/><path d="M9.5 14.5a3.2 3.2 0 0 0 4.5 1.2" opacity="0.65"/></svg>',
  },
  'select-rect': {
    id: 'select-rect',
    key: 'S',
    titleKey: 'tool_select_rect',
    group: 'selection',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-dasharray="3 2.5"><rect x="3" y="3" width="18" height="18" rx="1"/></svg>',
  },
  'select-lasso': {
    id: 'select-lasso',
    key: 'K',
    titleKey: 'tool_select_lasso',
    group: 'selection',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 22a5 5 0 0 1-2-4"/><path d="M3.3 14A6.8 6.8 0 0 1 2 10c0-4.4 4.5-8 10-8s10 3.6 10 8-4.5 8-10 8a12 12 0 0 1-5-1"/><circle cx="5" cy="16" r="2"/></svg>',
  },
  'select-crop': {
    id: 'select-crop',
    key: 'C',
    titleKey: 'tool_select_crop',
    group: 'selection',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/></svg>',
  },
  shape: {
    id: 'shape',
    key: 'U',
    titleKey: 'tool_shape',
    group: 'shapes',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 21 8.5 21 15.5 12 21 3 15.5 3 8.5 12 3"/></svg>',
  },
  battlegrid: {
    id: 'battlegrid',
    key: 'A',
    titleKey: 'tool_battlegrid',
    group: 'shapes',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="3" width="18" height="18"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>',
  },
  ruler: {
    id: 'ruler',
    key: 'W',
    titleKey: 'tool_ruler',
    group: 'guides',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21.3 8.7 8.7 21.3c-1 1-2.5 1-3.4 0l-2.6-2.6c-1-1-1-2.5 0-3.4L15.3 2.7c1-1 2.5-1 3.4 0l2.6 2.6c1 1 1 2.5 0 3.4Z"/><path d="m7.5 10.5 2 2"/><path d="m10.5 7.5 2 2"/><path d="m13.5 4.5 2 2"/></svg>',
  },
  symmetry: {
    id: 'symmetry',
    key: 'Y',
    titleKey: 'tool_symmetry',
    group: 'guides',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18" stroke-dasharray="2.5 2.5"/><path d="m8 7-5 5 5 5V7Z"/><path d="m16 7 5 5-5 5V7Z"/></svg>',
  },
  bucket: {
    id: 'bucket',
    key: 'F',
    titleKey: 'tool_bucket',
    group: 'fill',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11Z"/><path d="m5 2 5 5"/><path d="M2 13h15"/><path d="M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4Z"/></svg>',
  },
  gradient: {
    id: 'gradient',
    key: 'J',
    titleKey: 'tool_gradient',
    group: 'fill',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><defs><linearGradient id="tg-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="currentColor" stop-opacity="0.9"/><stop offset="100%" stop-color="currentColor" stop-opacity="0.08"/></linearGradient></defs><rect x="3" y="3" width="18" height="18" rx="1.5" fill="url(#tg-grad)"/></svg>',
  },
  text: {
    id: 'text',
    key: 'T',
    titleKey: 'tool_text',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>',
  },
  eyedropper: {
    id: 'eyedropper',
    key: 'I',
    titleKey: 'tool_eyedropper',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/></svg>',
  },
  pan: {
    id: 'pan',
    key: 'H',
    titleKey: 'tool_pan',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.8-5.9-2.4L3.3 16a2 2 0 0 1 2.8-2.8L8 15"/></svg>',
  },
};

const DEFAULT_SLOTS = [
  ['pointer'],
  ['brush'],
  ['eraser', 'smudge'],
  ['select-rect', 'select-lasso', 'select-crop'],
  ['shape', 'battlegrid'],
  ['ruler', 'symmetry'],
  ['text'],
  ['bucket', 'gradient'],
  ['eyedropper'],
  ['pan'],
];

function cloneDefaultConfig() {
  return {
    slots: DEFAULT_SLOTS.map((s) => [...s]),
    hidden: [],
  };
}

function shortToolName(lang, def) {
  const full = t(lang, def.titleKey) || def.id;
  return full.replace(/\s*[—–-].*$/, '').replace(/\s*\([^)]*\)\s*$/, '').trim();
}

export class ToolbarManager {
  constructor(app) {
    this.app = app;
    this.container = document.getElementById('tools-container');
    this.flyout = document.getElementById('tool-flyout');
    this.modal = document.getElementById('toolbar-customize-modal');
    this.config = this.loadConfig();
    this.activeInSlot = {}; // keyed by slotIndex or slot signature
    this.expandedFolderIdx = null;
    this._lastToolClick = { id: null, time: 0 };

    this.bindModal();
    window.addEventListener('pointerdown', (e) => {
      if (!this.flyout.contains(e.target)) this.hideFlyout();
    });
    this.render();
  }

  loadConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(TOOLBAR_KEY) || 'null');
      if (saved && Array.isArray(saved.slots) && Array.isArray(saved.hidden)) {
        const seen = new Set();
        const slots = [];
        for (const s of saved.slots) {
          if (!Array.isArray(s)) continue;
          const clean = s.filter((id) => TOOL_DEFS[id] && !seen.has(id));
          for (const id of clean) seen.add(id);
          if (clean.length > 0) slots.push(clean);
        }
        const hidden = saved.hidden.filter((id) => TOOL_DEFS[id] && !seen.has(id));
        for (const id of hidden) seen.add(id);
        // Append any newly added tools not yet in saved config (group gradient with bucket if bucket exists!)
        for (const id of Object.keys(TOOL_DEFS)) {
          if (!seen.has(id)) {
            if (id === 'gradient') {
              const bSlot = slots.find((s) => s.includes('bucket'));
              if (bSlot) { bSlot.push('gradient'); continue; }
            }
            if (id === 'smudge') {
              const eSlot = slots.find((s) => s.includes('eraser'));
              if (eSlot) { eSlot.push('smudge'); continue; }
            }
            slots.push([id]);
          }
        }
        return { slots, hidden };
      }
    } catch {}
    return cloneDefaultConfig();
  }

  saveConfig() {
    try {
      localStorage.setItem(TOOLBAR_KEY, JSON.stringify(this.config));
    } catch {}
  }

  getSlots() {
    return this.config.slots.filter((s) => s.length > 0);
  }

  getSlotKey(slot) {
    return slot.join(',');
  }

  onToolActivated(toolId) {
    for (const slot of this.getSlots()) {
      if (slot.includes(toolId)) {
        this.activeInSlot[this.getSlotKey(slot)] = toolId;
      }
    }
    this.render();
  }

  hideFlyout() {
    this.flyout.classList.add('hidden');
  }

  showFlyout(anchorBtn, toolIds) {
    const lang = this.app.settings.lang || 'es';
    this.flyout.innerHTML = '';
    for (const id of toolIds) {
      const def = TOOL_DEFS[id];
      if (!def) continue;
      const item = document.createElement('button');
      item.className = `tool-flyout-item${this.app.state.tool === id ? ' active' : ''}`;
      item.innerHTML = `${def.svg}<span>${t(lang, def.titleKey)}</span><span class="fk">${def.key}</span>`;
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        this.hideFlyout();
        this.app.setTool(id);
      });
      this.flyout.appendChild(item);
    }

    const rect = anchorBtn.getBoundingClientRect();
    this.flyout.classList.remove('hidden');
    const fw = this.flyout.offsetWidth || 180;
    const fh = this.flyout.offsetHeight || 90;
    let left = rect.right + 4;
    if (left + fw > window.innerWidth - 6) left = Math.max(6, rect.left - fw - 4);
    let top = rect.top;
    if (top + fh > window.innerHeight - 6) top = Math.max(30, window.innerHeight - fh - 6);
    this.flyout.style.left = `${left}px`;
    this.flyout.style.top = `${top}px`;
  }

  activateSlotByIndex(idx) {
    const slots = this.getSlots();
    if (idx < 0 || idx >= slots.length) return false;
    const slot = slots[idx];
    const key = this.getSlotKey(slot);
    let targetId = slot[0];
    if (slot.length > 1 && slot.includes(this.activeInSlot[key])) {
      targetId = this.activeInSlot[key];
    }
    if (TOOL_DEFS[targetId]) {
      this.app.setTool(targetId);
      return true;
    }
    return false;
  }

  render() {
    if (!this.container) return;
    const lang = this.app.settings.lang || 'es';
    const slots = this.getSlots();
    this.container.innerHTML = '';

    for (const slot of slots) {
      const hasFlyout = slot.length > 1;
      const key = this.getSlotKey(slot);
      let shownId = slot[0];
      if (hasFlyout && slot.includes(this.activeInSlot[key])) {
        shownId = this.activeInSlot[key];
      }
      if (slot.includes(this.app.state.tool)) {
        shownId = this.app.state.tool;
      }

      const def = TOOL_DEFS[shownId];
      if (!def) continue;

      const btn = document.createElement('button');
      const isGuideActive =
        (shownId === 'ruler' && this.app.state.ruler?.active) ||
        (shownId === 'symmetry' && this.app.state.symmetry?.active);
      btn.className = `tool-btn${this.app.state.tool === shownId || isGuideActive ? ' active' : ''}${hasFlyout ? ' has-flyout' : ''}`;
      btn.dataset.tool = shownId;
      btn.title = t(lang, def.titleKey) + (hasFlyout ? ' (Click der. / mantener)' : '');
      btn.innerHTML = def.svg;

      let pressTimer = null;
      let openedByPress = false;

      btn.addEventListener('pointerdown', (e) => {
        if (!hasFlyout || e.button !== 0) return;
        openedByPress = false;
        pressTimer = setTimeout(() => {
          openedByPress = true;
          this.showFlyout(btn, slot);
        }, 320);
      });
      const cancelPress = () => {
        if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
      };
      btn.addEventListener('pointerup', cancelPress);
      btn.addEventListener('pointerleave', cancelPress);

      btn.addEventListener('contextmenu', (e) => {
        if (!hasFlyout) return;
        e.preventDefault();
        this.showFlyout(btn, slot);
      });

      btn.addEventListener('click', (e) => {
        if (openedByPress) { openedByPress = false; return; }
        if (hasFlyout) {
          const r = btn.getBoundingClientRect();
          if (e.clientX > r.right - 10 && e.clientY > r.bottom - 10) {
            this.showFlyout(btn, slot);
            return;
          }
        }
        const now = Date.now();
        const isDbl = this._lastToolClick.id === shownId && now - this._lastToolClick.time < 340;
        this._lastToolClick = { id: shownId, time: now };
        if (isDbl) {
          this._lastToolClick = { id: null, time: 0 };
          if (shownId === 'pan') {
            this.app.resetView();
            return;
          }
          const panelMap = {
            brush: 'panel-brushes',
            eraser: 'panel-brushes',
            smudge: 'panel-brushes',
            shape: 'panel-shapes',
            battlegrid: 'panel-battlegrid',
            gradient: 'panel-gradient',
            text: 'panel-text',
          };
          const pid = panelMap[shownId];
          if (pid) {
            const p = document.getElementById(pid);
            if (p) {
              p.classList.toggle('hidden');
              if (!p.classList.contains('hidden')) this.app.panelManager?.bringToFront(p);
            }
            return;
          }
        }
        this.app.setTool(shownId);
      });

      this.container.appendChild(btn);
    }

    // Customize toolbar button (...)
    const custBtn = document.createElement('button');
    custBtn.className = 'tool-btn';
    custBtn.title = t(lang, 'tb_custom_title');
    custBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
    custBtn.addEventListener('click', () => this.openCustomizeModal());
    this.container.appendChild(custBtn);
  }

  bindModal() {
    document.getElementById('btn-close-tb-custom')?.addEventListener('click', () => this.modal.classList.add('hidden'));
    document.getElementById('btn-tb-custom-done')?.addEventListener('click', () => this.modal.classList.add('hidden'));
    document.getElementById('btn-tb-custom-reset')?.addEventListener('click', () => {
      this.config = cloneDefaultConfig();
      this.expandedFolderIdx = null;
      this.saveConfig();
      this.renderCustomizeList();
      this.render();
    });
  }

  openCustomizeModal() {
    this.expandedFolderIdx = null;
    this.renderCustomizeList();
    this.modal.classList.remove('hidden');
  }

  ungroupFolder(slotIdx) {
    const slot = this.config.slots[slotIdx];
    if (!slot || slot.length <= 1) return;
    const singles = slot.map((id) => [id]);
    this.config.slots.splice(slotIdx, 1, ...singles);
    this.expandedFolderIdx = null;
    this.saveConfig();
    this.renderCustomizeList();
    this.render();
  }

  extractToolFromFolder(slotIdx, toolId) {
    const slot = this.config.slots[slotIdx];
    if (!slot) return;
    const next = slot.filter((id) => id !== toolId);
    if (next.length === 0) {
      this.config.slots.splice(slotIdx, 1, [toolId]);
      this.expandedFolderIdx = null;
    } else {
      this.config.slots[slotIdx] = next;
      this.config.slots.splice(slotIdx + 1, 0, [toolId]);
      if (next.length <= 1) this.expandedFolderIdx = null;
    }
    this.saveConfig();
    this.renderCustomizeList();
    this.render();
  }

  renderCustomizeList() {
    const lang = this.app.settings.lang || 'es';
    const rootEl = document.getElementById('tb-custom-list');
    if (!rootEl) return;
    rootEl.innerHTML = '';

    // Hint bar
    const hint = document.createElement('div');
    hint.className = 'tb-custom-hint';
    hint.textContent = t(lang, 'tb_drag_hint');
    rootEl.appendChild(hint);

    // Active Toolbar Grid
    const activeHeading = document.createElement('div');
    activeHeading.className = 'tb-section-label';
    activeHeading.textContent = t(lang, 'tb_active_section');
    rootEl.appendChild(activeHeading);

    const grid = document.createElement('div');
    grid.className = 'tb-visual-grid';
    grid.id = 'tb-active-grid';

    this.config.slots.forEach((slot, slotIdx) => {
      const isFolder = slot.length > 1;
      const card = document.createElement('div');
      card.className = `tb-tile${isFolder ? ' is-folder' : ''}${this.expandedFolderIdx === slotIdx ? ' is-expanded' : ''}`;
      card.dataset.slotIdx = String(slotIdx);

      // Slot hotkey number (1..9, 0)
      if (slotIdx < 10) {
        const num = document.createElement('span');
        num.className = 'tb-slot-num';
        num.textContent = slotIdx === 9 ? '0' : String(slotIdx + 1);
        card.appendChild(num);
      }

      if (isFolder) {
        const mini = document.createElement('div');
        mini.className = 'tb-folder-icons';
        for (const id of slot.slice(0, 4)) {
          const d = TOOL_DEFS[id];
          if (!d) continue;
          const ic = document.createElement('span');
          ic.className = 'tb-mini-ic';
          ic.innerHTML = d.svg;
          mini.appendChild(ic);
        }
        const badge = document.createElement('span');
        badge.className = 'tb-folder-count';
        badge.textContent = String(slot.length);
        const lbl = document.createElement('span');
        lbl.className = 'tb-tile-name';
        lbl.textContent = t(lang, 'tb_folder_label');
        card.append(badge, mini, lbl);
        card.title = slot.map((id) => shortToolName(lang, TOOL_DEFS[id])).join(' · ');
      } else {
        const def = TOOL_DEFS[slot[0]];
        const ic = document.createElement('div');
        ic.className = 'tb-tile-icon';
        ic.innerHTML = def.svg;
        const lbl = document.createElement('span');
        lbl.className = 'tb-tile-name';
        lbl.textContent = shortToolName(lang, def);
        const hk = document.createElement('span');
        hk.className = 'tb-tile-key';
        hk.textContent = def.key;
        card.append(hk, ic, lbl);
        card.title = t(lang, def.titleKey);
      }

      this.attachTileDrag(card, { kind: 'slot', slotIdx, toolIds: [...slot] }, () => {
        if (isFolder) {
          this.expandedFolderIdx = this.expandedFolderIdx === slotIdx ? null : slotIdx;
          this.renderCustomizeList();
        }
      });

      grid.appendChild(card);
    });
    rootEl.appendChild(grid);

    // Expanded Folder Drawer (shows tools inside the clicked folder so you can drag them out or ungroup)
    if (this.expandedFolderIdx != null && this.config.slots[this.expandedFolderIdx]?.length > 1) {
      const fIdx = this.expandedFolderIdx;
      const folderTools = this.config.slots[fIdx];
      const drawer = document.createElement('div');
      drawer.className = 'tb-folder-drawer';

      const dHead = document.createElement('div');
      dHead.className = 'tb-folder-drawer-head';
      const dTitle = document.createElement('span');
      dTitle.textContent = `${t(lang, 'tb_folder_contents')} (${folderTools.length})`;
      const btnUngroup = document.createElement('button');
      btnUngroup.type = 'button';
      btnUngroup.className = 'flat-btn xs';
      btnUngroup.textContent = t(lang, 'tb_ungroup_folder');
      btnUngroup.addEventListener('click', () => this.ungroupFolder(fIdx));
      dHead.append(dTitle, btnUngroup);
      drawer.appendChild(dHead);

      const dGrid = document.createElement('div');
      dGrid.className = 'tb-visual-grid compact';
      for (const tid of folderTools) {
        const def = TOOL_DEFS[tid];
        if (!def) continue;
        const tile = document.createElement('div');
        tile.className = 'tb-tile in-folder';
        tile.innerHTML = `
          <span class="tb-tile-key">${def.key}</span>
          <div class="tb-tile-icon">${def.svg}</div>
          <span class="tb-tile-name">${shortToolName(lang, def)}</span>
        `;
        const popBtn = document.createElement('button');
        popBtn.type = 'button';
        popBtn.className = 'tb-pop-btn';
        popBtn.title = t(lang, 'tb_pop_out');
        popBtn.textContent = '↗';
        popBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
        popBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.extractToolFromFolder(fIdx, tid);
        });
        tile.appendChild(popBtn);

        this.attachTileDrag(tile, { kind: 'folder-item', slotIdx: fIdx, toolId: tid, toolIds: [tid] });
        dGrid.appendChild(tile);
      }
      drawer.appendChild(dGrid);
      rootEl.appendChild(drawer);
    }

    // Hidden / Extra Tools drop zone
    const hidHeading = document.createElement('div');
    hidHeading.className = 'tb-section-label';
    hidHeading.textContent = t(lang, 'tb_hidden_section');
    rootEl.appendChild(hidHeading);

    const hiddenZone = document.createElement('div');
    hiddenZone.className = 'tb-hidden-zone';
    hiddenZone.id = 'tb-hidden-zone';

    if (this.config.hidden.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'tb-hidden-empty';
      empty.textContent = t(lang, 'tb_hidden_empty');
      hiddenZone.appendChild(empty);
    } else {
      for (const tid of this.config.hidden) {
        const def = TOOL_DEFS[tid];
        if (!def) continue;
        const tile = document.createElement('div');
        tile.className = 'tb-tile hidden-tile';
        tile.innerHTML = `
          <span class="tb-tile-key">${def.key}</span>
          <div class="tb-tile-icon">${def.svg}</div>
          <span class="tb-tile-name">${shortToolName(lang, def)}</span>
        `;
        this.attachTileDrag(tile, { kind: 'hidden', toolId: tid, toolIds: [tid] }, () => {
          // Single click restores hidden tool back to toolbar
          this.config.hidden = this.config.hidden.filter((x) => x !== tid);
          this.config.slots.push([tid]);
          this.saveConfig();
          this.renderCustomizeList();
          this.render();
        });
        hiddenZone.appendChild(tile);
      }
    }
    rootEl.appendChild(hiddenZone);
  }

  attachTileDrag(el, source, onClick = null) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (e.target.closest('button')) return;
      e.preventDefault();

      const startX = e.clientX;
      const startY = e.clientY;
      let dragging = false;
      let ghost = null;
      let mergeTimer = null;
      let mergeTargetIdx = null;
      let mergeReadyIdx = null;
      let insertIdx = null;
      let overHidden = false;

      const clearVisualTargets = () => {
        document.querySelectorAll('#tb-active-grid .tb-tile').forEach((n) => {
          n.classList.remove('tb-merge-hover', 'tb-merge-ready', 'tb-insert-before', 'tb-insert-after');
        });
        document.getElementById('tb-hidden-zone')?.classList.remove('drag-over');
      };

      const cancelMergeTimer = () => {
        if (mergeTimer) { clearTimeout(mergeTimer); mergeTimer = null; }
        mergeTargetIdx = null;
        mergeReadyIdx = null;
      };

      const onMove = (ev) => {
        const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
        if (!dragging) {
          if (dist < 6) return;
          dragging = true;
          el.classList.add('is-dragging');
          ghost = el.cloneNode(true);
          ghost.className = 'tb-tile tb-drag-ghost';
          ghost.style.width = `${el.offsetWidth}px`;
          ghost.style.height = `${el.offsetHeight}px`;
          document.body.appendChild(ghost);
        }

        ghost.style.left = `${ev.clientX - el.offsetWidth / 2}px`;
        ghost.style.top = `${ev.clientY - el.offsetHeight / 2}px`;

        clearVisualTargets();
        overHidden = false;
        insertIdx = null;

        // Check hidden zone
        const hidZone = document.getElementById('tb-hidden-zone');
        if (hidZone) {
          const hr = hidZone.getBoundingClientRect();
          if (ev.clientX >= hr.left && ev.clientX <= hr.right && ev.clientY >= hr.top && ev.clientY <= hr.bottom) {
            cancelMergeTimer();
            overHidden = true;
            hidZone.classList.add('drag-over');
            return;
          }
        }

        // Check active toolbar tiles
        const gridEl = document.getElementById('tb-active-grid');
        if (!gridEl) return;
        const tiles = Array.from(gridEl.querySelectorAll('.tb-tile'));
        let hitTile = null;
        let hitIdx = -1;
        for (const tile of tiles) {
          const r = tile.getBoundingClientRect();
          if (ev.clientX >= r.left - 4 && ev.clientX <= r.right + 4 && ev.clientY >= r.top - 4 && ev.clientY <= r.bottom + 4) {
            hitTile = tile;
            hitIdx = parseInt(tile.dataset.slotIdx, 10);
            break;
          }
        }

        if (hitTile && hitIdx >= 0) {
          const isSelf = source.kind === 'slot' && source.slotIdx === hitIdx;
          if (isSelf) {
            cancelMergeTimer();
            return;
          }
          const r = hitTile.getBoundingClientRect();
          const relX = (ev.clientX - r.left) / Math.max(1, r.width);

          // Center 56% of tile -> hold to merge into folder!
          if (relX > 0.22 && relX < 0.78) {
            if (mergeReadyIdx === hitIdx) {
              hitTile.classList.add('tb-merge-ready');
            } else {
              hitTile.classList.add('tb-merge-hover');
              if (mergeTargetIdx !== hitIdx) {
                cancelMergeTimer();
                mergeTargetIdx = hitIdx;
                mergeTimer = setTimeout(() => {
                  mergeReadyIdx = hitIdx;
                  const targetNode = gridEl.querySelector(`.tb-tile[data-slot-idx="${hitIdx}"]`);
                  if (targetNode) {
                    targetNode.classList.remove('tb-merge-hover');
                    targetNode.classList.add('tb-merge-ready');
                  }
                }, 360);
              }
            }
          } else {
            cancelMergeTimer();
            if (relX <= 0.22) {
              hitTile.classList.add('tb-insert-before');
              insertIdx = hitIdx;
            } else {
              hitTile.classList.add('tb-insert-after');
              insertIdx = hitIdx + 1;
            }
          }
        } else {
          cancelMergeTimer();
          // Dropped inside grid empty space -> append to end
          const gr = gridEl.getBoundingClientRect();
          if (ev.clientX >= gr.left && ev.clientX <= gr.right && ev.clientY >= gr.top && ev.clientY <= gr.bottom) {
            insertIdx = this.config.slots.length;
          }
        }
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        el.classList.remove('is-dragging');
        if (ghost) ghost.remove();
        clearVisualTargets();

        if (!dragging) {
          cancelMergeTimer();
          if (onClick) onClick();
          return;
        }

        const finalMergeIdx = mergeReadyIdx;
        cancelMergeTimer();

        const removeSource = () => {
          if (source.kind === 'slot') {
            this.config.slots.splice(source.slotIdx, 1);
          } else if (source.kind === 'folder-item') {
            const s = this.config.slots[source.slotIdx];
            if (s) {
              this.config.slots[source.slotIdx] = s.filter((id) => id !== source.toolId);
              if (this.config.slots[source.slotIdx].length === 0) {
                this.config.slots.splice(source.slotIdx, 1);
              }
            }
          } else if (source.kind === 'hidden') {
            this.config.hidden = this.config.hidden.filter((id) => id !== source.toolId);
          }
        };

        if (overHidden) {
          removeSource();
          for (const id of source.toolIds) {
            if (!this.config.hidden.includes(id)) this.config.hidden.push(id);
          }
          this.expandedFolderIdx = null;
        } else if (finalMergeIdx != null && finalMergeIdx >= 0 && finalMergeIdx < this.config.slots.length) {
          // Merge dragged tool(s) into target folder!
          const targetSlot = this.config.slots[finalMergeIdx];
          if (source.kind === 'slot' && source.slotIdx === finalMergeIdx) return;
          if (source.kind === 'folder-item' && source.slotIdx === finalMergeIdx) return;
          for (const id of source.toolIds) {
            if (!targetSlot.includes(id)) targetSlot.push(id);
          }
          removeSource();
          this.expandedFolderIdx = this.config.slots.indexOf(targetSlot);
        } else if (insertIdx != null) {
          let targetIdx = insertIdx;
          if (source.kind === 'slot' && source.slotIdx < targetIdx) targetIdx -= 1;
          removeSource();
          targetIdx = Math.max(0, Math.min(this.config.slots.length, targetIdx));
          this.config.slots.splice(targetIdx, 0, [...source.toolIds]);
          this.expandedFolderIdx = null;
        }

        this.saveConfig();
        this.renderCustomizeList();
        this.render();
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  }
}
