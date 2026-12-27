// Milliton - Photoshop-style Grouped Flyout Toolbar & Customizer

import { t } from './i18n.js?v=20261227f';

const TOOLBAR_KEY = 'milliton_toolbar_v1';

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
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg>',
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
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11Z"/><path d="m5 2 5 5"/><path d="M2 13h15"/><path d="M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4Z"/></svg>',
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

const DEFAULT_CONFIG = {
  hidden: [],
  detached: [], // tool IDs pinned as their own standalone button outside their flyout group
};

const DEFAULT_SLOTS = [
  ['pointer'],
  ['brush'],
  ['eraser'],
  ['select-rect', 'select-lasso', 'select-crop'],
  ['shape', 'battlegrid'],
  ['ruler', 'symmetry'],
  ['text'],
  ['bucket'],
  ['eyedropper'],
  ['pan'],
];

export class ToolbarManager {
  constructor(app) {
    this.app = app;
    this.container = document.getElementById('tools-container');
    this.flyout = document.getElementById('tool-flyout');
    this.modal = document.getElementById('toolbar-customize-modal');
    this.config = this.loadConfig();
    this.activeInSlot = {
      selection: 'select-rect',
      shapes: 'shape',
      guides: 'ruler',
    };

    this.bindModal();
    window.addEventListener('pointerdown', (e) => {
      if (!this.flyout.contains(e.target)) this.hideFlyout();
    });
    this.render();
  }

  loadConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(TOOLBAR_KEY) || 'null');
      if (saved && Array.isArray(saved.hidden) && Array.isArray(saved.detached)) return saved;
    } catch {}
    return { hidden: [...DEFAULT_CONFIG.hidden], detached: [...DEFAULT_CONFIG.detached] };
  }

  saveConfig() {
    try {
      localStorage.setItem(TOOLBAR_KEY, JSON.stringify(this.config));
    } catch {}
  }

  getSlots() {
    const hidden = new Set(this.config.hidden);
    const detached = new Set(this.config.detached);
    const slots = [];
    for (const base of DEFAULT_SLOTS) {
      const grouped = [];
      for (const id of base) {
        if (hidden.has(id)) continue;
        if (detached.has(id) && base.length > 1) {
          slots.push([id]);
        } else {
          grouped.push(id);
        }
      }
      if (grouped.length > 0) slots.push(grouped);
    }
    return slots;
  }

  onToolActivated(toolId) {
    const def = TOOL_DEFS[toolId];
    if (def && def.group) {
      this.activeInSlot[def.group] = toolId;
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
    const hasFlyout = slot.length > 1;
    const groupName = TOOL_DEFS[slot[0]]?.group;
    let targetId = slot[0];
    if (hasFlyout && groupName && slot.includes(this.activeInSlot[groupName])) {
      targetId = this.activeInSlot[groupName];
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
      const groupName = TOOL_DEFS[slot[0]]?.group;
      let shownId = slot[0];
      if (hasFlyout && groupName && slot.includes(this.activeInSlot[groupName])) {
        shownId = this.activeInSlot[groupName];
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
        // Clicking the tiny bottom-right corner triangle opens the flyout directly
        if (hasFlyout) {
          const r = btn.getBoundingClientRect();
          if (e.clientX > r.right - 10 && e.clientY > r.bottom - 10) {
            this.showFlyout(btn, slot);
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
      this.config = { hidden: [], detached: [] };
      this.saveConfig();
      this.renderCustomizeList();
      this.render();
    });
  }

  openCustomizeModal() {
    this.renderCustomizeList();
    this.modal.classList.remove('hidden');
  }

  renderCustomizeList() {
    const lang = this.app.settings.lang || 'es';
    const listEl = document.getElementById('tb-custom-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    for (const def of Object.values(TOOL_DEFS)) {
      const row = document.createElement('div');
      row.className = 'tb-custom-row';
      const isVisible = !this.config.hidden.includes(def.id);
      const isDetached = this.config.detached.includes(def.id);

      const left = document.createElement('label');
      left.className = 'chk';
      const chkVis = document.createElement('input');
      chkVis.type = 'checkbox';
      chkVis.checked = isVisible;
      chkVis.addEventListener('change', () => {
        if (chkVis.checked) this.config.hidden = this.config.hidden.filter((x) => x !== def.id);
        else if (!this.config.hidden.includes(def.id)) this.config.hidden.push(def.id);
        this.saveConfig();
        this.render();
      });
      left.append(chkVis);
      const sp = document.createElement('span');
      sp.textContent = t(lang, def.titleKey);
      left.append(sp);

      row.append(left);

      if (def.group) {
        const right = document.createElement('label');
        right.className = 'chk';
        right.style.color = 'var(--text-dim)';
        const chkDet = document.createElement('input');
        chkDet.type = 'checkbox';
        chkDet.checked = isDetached;
        chkDet.addEventListener('change', () => {
          if (chkDet.checked) {
            if (!this.config.detached.includes(def.id)) this.config.detached.push(def.id);
          } else {
            this.config.detached = this.config.detached.filter((x) => x !== def.id);
          }
          this.saveConfig();
          this.render();
        });
        right.append(chkDet);
        const sp2 = document.createElement('span');
        sp2.textContent = lang === 'en' ? 'Separate' : lang === 'pt' ? 'Separar' : 'Separar';
        right.append(sp2);
        row.append(right);
      }

      listEl.appendChild(row);
    }
  }
}
