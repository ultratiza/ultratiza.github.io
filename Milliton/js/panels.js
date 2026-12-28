// Milliton - Detachable, Draggable, Resizable Floating Panel Manager

const LAYOUT_KEY = 'milliton_panel_layout_v2';

export class PanelManager {
  constructor() {
    this.zCounter = 25;
    this.panels = Array.from(document.querySelectorAll('.float-panel'));
    this.defaultRects = new Map();

    // Record default CSS positions/sizes/visibility before restoring saved layout
    this.panels.forEach((p) => {
      this.defaultRects.set(p.id, {
        left: p.style.left,
        right: p.style.right,
        top: p.style.top,
        width: p.style.width,
        height: p.style.height,
        transform: p.style.transform,
        hidden: p.classList.contains('hidden'),
      });
    });

    this.restoreLayout();
    this.bindPanels();
    this.bindMenubarDropdowns();
  }

  bringToFront(panel) {
    this.zCounter += 1;
    panel.style.zIndex = String(this.zCounter);
  }

  bindPanels() {
    this.panels.forEach((panel) => {
      panel.addEventListener('pointerdown', () => this.bringToFront(panel));

      const dragHandle = panel.querySelector('[data-drag-handle]');
      if (dragHandle) {
        dragHandle.addEventListener('dblclick', (e) => {
          if (e.target.closest('button')) return;
          if (window.matchMedia('(max-width: 900px)').matches) return;
          panel.classList.toggle('collapsed');
          this.saveLayout();
        });
        dragHandle.addEventListener('pointerdown', (e) => {
          if (e.target.closest('button')) return;
          e.preventDefault();
          this.bringToFront(panel);

          const rect = panel.getBoundingClientRect();
          panel.style.left = `${rect.left}px`;
          panel.style.top = `${rect.top}px`;
          panel.style.right = 'auto';
          panel.style.transform = 'none';

          const startX = e.clientX;
          const startY = e.clientY;
          const origLeft = rect.left;
          const origTop = rect.top;

          const onMove = (ev) => {
            const nx = Math.max(0, Math.min(window.innerWidth - 44, origLeft + (ev.clientX - startX)));
            const ny = Math.max(28, Math.min(window.innerHeight - 26, origTop + (ev.clientY - startY)));
            panel.style.left = `${nx}px`;
            panel.style.top = `${ny}px`;
          };

          const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            this.saveLayout();
          };

          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        });
      }

      const resizeHandle = panel.querySelector('[data-resize-handle]');
      if (resizeHandle) {
        resizeHandle.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.bringToFront(panel);

          const rect = panel.getBoundingClientRect();
          panel.style.left = `${rect.left}px`;
          panel.style.top = `${rect.top}px`;
          panel.style.right = 'auto';
          panel.style.transform = 'none';

          const startX = e.clientX;
          const startY = e.clientY;
          const origW = rect.width;
          const origH = rect.height;
          const minW = panel.id === 'panel-tools' ? 44 : 170;
          const minH = panel.id === 'panel-tools' ? 46 : 110;

          const onMove = (ev) => {
            const nw = Math.max(minW, Math.min(window.innerWidth - rect.left - 4, origW + (ev.clientX - startX)));
            const nh = Math.max(minH, Math.min(window.innerHeight - rect.top - 4, origH + (ev.clientY - startY)));
            panel.style.width = `${nw}px`;
            panel.style.height = `${nh}px`;
          };

          const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            if (panel.id === 'panel-tools') {
              panel.dataset.userResized = '1';
              this.updateToolsScrollFade();
            }
            this.saveLayout();
          };

          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        });
      }

      const collapseBtn = panel.querySelector('[data-collapse]');
      if (collapseBtn) {
        collapseBtn.addEventListener('click', () => {
          panel.classList.toggle('collapsed');
          this.saveLayout();
        });
      }

      const closeBtn = panel.querySelector('[data-close]');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          panel.classList.add('hidden');
          this.saveLayout();
        });
      }
    });

    // Menu window toggles
    document.querySelectorAll('[data-toggle-panel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const panel = document.getElementById(btn.dataset.togglePanel);
        if (!panel) return;
        panel.classList.toggle('hidden');
        if (!panel.classList.contains('hidden')) {
          panel.classList.remove('collapsed');
          this.bringToFront(panel);
        }
        this.saveLayout();
      });
    });

    document.getElementById('btn-reset-layout')?.addEventListener('click', () => this.resetLayout());
    this.bindToolsScrollIndicator();
  }

  updateToolsScrollFade() {
    const panel = document.getElementById('panel-tools');
    const body = document.getElementById('tools-container');
    if (!panel || !body) return;
    const hasMore = body.scrollHeight - body.scrollTop - body.clientHeight > 4;
    panel.classList.toggle('has-scroll-bottom', hasMore);
  }

  bindToolsScrollIndicator() {
    const panel = document.getElementById('panel-tools');
    const body = document.getElementById('tools-container');
    if (!panel || !body) return;
    let scrollTimer = null;
    body.addEventListener('scroll', () => {
      body.classList.add('is-scrolling');
      this.updateToolsScrollFade();
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => body.classList.remove('is-scrolling'), 650);
    }, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => this.updateToolsScrollFade());
      ro.observe(body);
      ro.observe(panel);
    }
    requestAnimationFrame(() => this.updateToolsScrollFade());
  }

  bindMenubarDropdowns() {
    const dropdowns = Array.from(document.querySelectorAll('.menu-dropdown'));
    const closeAll = () => dropdowns.forEach((d) => d.classList.remove('open'));

    dropdowns.forEach((dd) => {
      const trigger = dd.querySelector('.menu-trigger');
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const wasOpen = dd.classList.contains('open');
        closeAll();
        if (!wasOpen) dd.classList.add('open');
      });
      dd.querySelector('.menu-popup')?.addEventListener('click', () => closeAll());
    });

    window.addEventListener('click', closeAll);
  }

  saveLayout() {
    const data = {};
    for (const p of this.panels) {
      if (p.id === 'selection-bar') continue;
      data[p.id] = {
        left: p.style.left,
        right: p.style.right,
        top: p.style.top,
        width: p.style.width,
        height: p.style.height,
        userResized: p.dataset.userResized === '1',
        hidden: p.classList.contains('hidden'),
        collapsed: p.classList.contains('collapsed'),
      };
    }
    try {
      localStorage.setItem(LAYOUT_KEY, JSON.stringify(data));
    } catch {}
  }

  restoreLayout() {
    try {
      const saved = JSON.parse(localStorage.getItem(LAYOUT_KEY) || 'null');
      if (!saved) return;
      for (const p of this.panels) {
        const s = saved[p.id];
        if (!s) continue;
        if (s.left) p.style.left = s.left;
        if (s.right) p.style.right = s.right;
        if (s.top) p.style.top = s.top;
        if (p.id === 'panel-tools') {
          // Keep tools panel auto-sized to fit all tools unless the user explicitly resized it
          if (s.userResized && s.height) {
            p.style.height = s.height;
            p.dataset.userResized = '1';
          } else {
            p.style.height = 'auto';
          }
          if (s.width && parseInt(s.width, 10) >= 52) p.style.width = s.width;
        } else {
          if (s.width) p.style.width = s.width;
          if (s.height) p.style.height = s.height;
        }
        p.classList.toggle('hidden', !!s.hidden);
        p.classList.toggle('collapsed', !!s.collapsed);
      }
    } catch {}
  }

  resetLayout() {
    localStorage.removeItem(LAYOUT_KEY);
    for (const p of this.panels) {
      if (p.id === 'selection-bar') continue;
      const d = this.defaultRects.get(p.id);
      if (!d) continue;
      p.style.left = d.left;
      p.style.right = d.right;
      p.style.top = d.top;
      p.style.width = d.width;
      p.style.height = d.height;
      p.style.transform = d.transform;
      p.classList.toggle('hidden', !!d.hidden);
      p.classList.remove('collapsed');
    }
  }
}
