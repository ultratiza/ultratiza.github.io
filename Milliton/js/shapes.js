// Milliton - Predefined Shapes (Paint + D&D Tactical Markers) & Custom Shape Library
// Every shape outputs normalized polylines in [0..1] x [0..1] (or direct point lists),
// which are converted into real Milton vector strokes so they scale infinitely and save in .mlt!

const CUSTOM_SHAPES_KEY = 'milliton_custom_shapes_v1';

function regularPolygon(sides, startAngle = -Math.PI / 2, rx = 0.48, ry = 0.48, cx = 0.5, cy = 0.5) {
  const pts = [];
  for (let i = 0; i <= sides; i++) {
    const a = startAngle + (i * Math.PI * 2) / sides;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

function ellipsePath(cx = 0.5, cy = 0.5, rx = 0.48, ry = 0.48, segments = 48, start = 0, end = Math.PI * 2) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const a = start + ((end - start) * i) / segments;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

function starPath(points, innerRatio = 0.42, startAngle = -Math.PI / 2) {
  const pts = [];
  const total = points * 2;
  for (let i = 0; i <= total; i++) {
    const r = i % 2 === 0 ? 0.48 : 0.48 * innerRatio;
    const a = startAngle + (i * Math.PI) / points;
    pts.push([0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r]);
  }
  return pts;
}

function roundedRectPath(r = 0.16) {
  const pts = [];
  const x0 = 0.02, y0 = 0.02, x1 = 0.98, y1 = 0.98;
  const corners = [
    [x1 - r, y0 + r, -Math.PI / 2, 0],
    [x1 - r, y1 - r, 0, Math.PI / 2],
    [x0 + r, y1 - r, Math.PI / 2, Math.PI],
    [x0 + r, y0 + r, Math.PI, Math.PI * 1.5],
  ];
  for (const [cx, cy, a0, a1] of corners) {
    for (let i = 0; i <= 8; i++) {
      const a = a0 + ((a1 - a0) * i) / 8;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  pts.push(pts[0]);
  return pts;
}

export const BUILTIN_SHAPES = [
  // ==================== PAINT SHAPES ====================
  {
    id: 'line',
    name: 'Línea',
    category: 'paint',
    directional: true,
    paths: [[[0.05, 0.5], [0.95, 0.5]]],
    generateDirect: (x0, y0, x1, y1) => [[[x0, y0], [x1, y1]]],
  },
  {
    id: 'curve',
    name: 'Curva / Arco',
    category: 'paint',
    isBezierCurve: true,
    paths: [(() => {
      const pts = [];
      for (let i = 0; i <= 28; i++) {
        const t = i / 28;
        const x = 0.05 + 0.9 * t;
        const y = 0.85 - Math.sin(t * Math.PI) * 0.7;
        pts.push([x, y]);
      }
      return pts;
    })()],
  },
  {
    id: 'rect',
    name: 'Rectángulo',
    category: 'paint',
    paths: [[[0.02, 0.02], [0.98, 0.02], [0.98, 0.98], [0.02, 0.98], [0.02, 0.02]]],
  },
  {
    id: 'roundrect',
    name: 'Rect. Redondeado',
    category: 'paint',
    paths: [roundedRectPath(0.18)],
  },
  {
    id: 'ellipse',
    name: 'Elipse / Círculo',
    category: 'paint',
    paths: [ellipsePath(0.5, 0.5, 0.48, 0.48, 48)],
  },
  {
    id: 'polygon_free',
    name: 'Polígono Libre',
    category: 'paint',
    isFreePolygon: true,
    paths: [[[0.15, 0.85], [0.08, 0.35], [0.48, 0.1], [0.92, 0.42], [0.72, 0.88], [0.15, 0.85]]],
  },
  {
    id: 'triangle',
    name: 'Triángulo',
    category: 'paint',
    paths: [[[0.5, 0.04], [0.96, 0.94], [0.04, 0.94], [0.5, 0.04]]],
  },
  {
    id: 'right_triangle',
    name: 'Triángulo Rect.',
    category: 'paint',
    paths: [[[0.06, 0.06], [0.94, 0.94], [0.06, 0.94], [0.06, 0.06]]],
  },
  {
    id: 'diamond',
    name: 'Rombo',
    category: 'paint',
    paths: [[[0.5, 0.03], [0.97, 0.5], [0.5, 0.97], [0.03, 0.5], [0.5, 0.03]]],
  },
  {
    id: 'pentagon',
    name: 'Pentágono',
    category: 'paint',
    paths: [regularPolygon(5, -Math.PI / 2)],
  },
  {
    id: 'hexagon',
    name: 'Hexágono',
    category: 'paint',
    paths: [regularPolygon(6, 0)],
  },
  {
    id: 'arrow_right',
    name: 'Flecha',
    category: 'paint',
    directional: true,
    paths: [[[0.05, 0.5], [0.92, 0.5]], [[0.65, 0.22], [0.94, 0.5], [0.65, 0.78]]],
    generateDirect: (x0, y0, x1, y1) => {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const head = Math.min(len * 0.32, Math.max(len * 0.16, 1));
      const wing = head * 0.55;
      const bx = x1 - ux * head;
      const by = y1 - uy * head;
      return [
        [[x0, y0], [x1, y1]],
        [
          [bx - uy * wing, by + ux * wing],
          [x1, y1],
          [bx + uy * wing, by - ux * wing],
        ],
      ];
    },
  },
  {
    id: 'arrow_block',
    name: 'Flecha Bloque',
    category: 'paint',
    paths: [[
      [0.04, 0.32], [0.55, 0.32], [0.55, 0.12], [0.96, 0.5],
      [0.55, 0.88], [0.55, 0.68], [0.04, 0.68], [0.04, 0.32],
    ]],
  },
  {
    id: 'arrow_double',
    name: 'Flecha Doble',
    category: 'paint',
    directional: true,
    paths: [
      [[0.08, 0.5], [0.92, 0.5]],
      [[0.28, 0.26], [0.06, 0.5], [0.28, 0.74]],
      [[0.72, 0.26], [0.94, 0.5], [0.72, 0.74]],
    ],
    generateDirect: (x0, y0, x1, y1) => {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const head = len * 0.22;
      const wing = head * 0.58;
      const b1x = x1 - ux * head, b1y = y1 - uy * head;
      const b0x = x0 + ux * head, b0y = y0 + uy * head;
      return [
        [[x0, y0], [x1, y1]],
        [[b1x - uy * wing, b1y + ux * wing], [x1, y1], [b1x + uy * wing, b1y - ux * wing]],
        [[b0x - uy * wing, b0y + ux * wing], [x0, y0], [b0x + uy * wing, b0y - ux * wing]],
      ];
    },
  },
  {
    id: 'star4',
    name: 'Estrella 4',
    category: 'paint',
    paths: [starPath(4, 0.32)],
  },
  {
    id: 'star5',
    name: 'Estrella 5',
    category: 'paint',
    paths: [starPath(5, 0.4)],
  },
  {
    id: 'callout_rect',
    name: 'Globo Rect.',
    category: 'paint',
    paths: [[
      [0.05, 0.06], [0.95, 0.06], [0.95, 0.72], [0.45, 0.72],
      [0.2, 0.95], [0.26, 0.72], [0.05, 0.72], [0.05, 0.06],
    ]],
  },
  {
    id: 'callout_oval',
    name: 'Globo Oval',
    category: 'paint',
    paths: [(() => {
      const pts = [];
      for (let i = 0; i <= 36; i++) {
        const a = 2.4 + (i / 36) * (Math.PI * 2 - 0.55);
        pts.push([0.5 + Math.cos(a) * 0.46, 0.42 + Math.sin(a) * 0.34]);
      }
      pts.push([0.16, 0.94]);
      pts.push(pts[0]);
      return pts;
    })()],
  },
  {
    id: 'heart',
    name: 'Corazón',
    category: 'paint',
    paths: [(() => {
      const pts = [];
      for (let i = 0; i <= 48; i++) {
        const t = (i / 48) * Math.PI * 2;
        const x = 16 * Math.pow(Math.sin(t), 3);
        const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        pts.push([0.5 + x / 35, 0.48 + y / 35]);
      }
      return pts;
    })()],
  },
  {
    id: 'lightning',
    name: 'Rayo',
    category: 'paint',
    paths: [[
      [0.58, 0.04], [0.18, 0.52], [0.47, 0.52], [0.36, 0.96],
      [0.82, 0.44], [0.52, 0.44], [0.58, 0.04],
    ]],
  },

  // ==================== D&D TACTICAL MARKERS ====================
  {
    id: 'dnd_cone',
    name: 'Cono Hechizo 5e',
    category: 'dnd',
    directional: true,
    paths: [
      [[0.08, 0.5], [0.88, 0.12]],
      [[0.08, 0.5], [0.88, 0.88]],
      ellipsePath(0.08, 0.5, 0.88, 0.88, 24, -0.46, 0.46),
      ellipsePath(0.08, 0.5, 0.44, 0.44, 16, -0.46, 0.46),
    ],
    generateDirect: (x0, y0, x1, y1) => {
      // D&D 5e cone: width at distance L equals L => half-angle = atan(0.5) ≈ 26.565 deg (53.13 deg total)
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const baseAngle = Math.atan2(dy, dx);
      const halfAngle = Math.atan(0.5);
      const a1 = baseAngle - halfAngle;
      const a2 = baseAngle + halfAngle;
      const arcOuter = [];
      const arcMid = [];
      for (let i = 0; i <= 24; i++) {
        const a = a1 + ((a2 - a1) * i) / 24;
        arcOuter.push([x0 + Math.cos(a) * len, y0 + Math.sin(a) * len]);
        arcMid.push([x0 + Math.cos(a) * len * 0.5, y0 + Math.sin(a) * len * 0.5]);
      }
      return [
        [[x0, y0], arcOuter[0]],
        [[x0, y0], arcOuter[arcOuter.length - 1]],
        arcOuter,
        arcMid,
      ];
    },
  },
  {
    id: 'dnd_sphere',
    name: 'Esfera / Radio AoE',
    category: 'dnd',
    paths: [
      ellipsePath(0.5, 0.5, 0.48, 0.48, 48),
      ellipsePath(0.5, 0.5, 0.24, 0.24, 32),
      [[0.42, 0.5], [0.58, 0.5]],
      [[0.5, 0.42], [0.5, 0.58]],
    ],
  },
  {
    id: 'dnd_cube',
    name: 'Cubo / Área 3×3',
    category: 'dnd',
    paths: [
      [[0.04, 0.04], [0.96, 0.04], [0.96, 0.96], [0.04, 0.96], [0.04, 0.04]],
      [[0.346, 0.04], [0.346, 0.96]],
      [[0.653, 0.04], [0.653, 0.96]],
      [[0.04, 0.346], [0.96, 0.346]],
      [[0.04, 0.653], [0.96, 0.653]],
    ],
  },
  {
    id: 'dnd_line',
    name: 'Línea AoE',
    category: 'dnd',
    directional: true,
    paths: [
      [[0.05, 0.32], [0.95, 0.32], [0.95, 0.68], [0.05, 0.68], [0.05, 0.32]],
      [[0.05, 0.5], [0.95, 0.5]],
    ],
    generateDirect: (x0, y0, x1, y1) => {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const hw = Math.max(len * 0.08, 1);
      const p1 = [x0 + nx * hw, y0 + ny * hw];
      const p2 = [x1 + nx * hw, y1 + ny * hw];
      const p3 = [x1 - nx * hw, y1 - ny * hw];
      const p4 = [x0 - nx * hw, y0 - ny * hw];
      return [
        [p1, p2, p3, p4, p1],
        [[x0, y0], [x1, y1]],
      ];
    },
  },
  {
    id: 'dnd_hex',
    name: 'Hex Táctico',
    category: 'dnd',
    paths: [
      regularPolygon(6, 0, 0.47, 0.47),
      [[0.45, 0.5], [0.55, 0.5]],
      [[0.5, 0.45], [0.5, 0.55]],
    ],
  },
  {
    id: 'dnd_token',
    name: 'Anillo Token',
    category: 'dnd',
    paths: [
      ellipsePath(0.5, 0.54, 0.42, 0.42, 48),
      ellipsePath(0.5, 0.54, 0.34, 0.34, 40),
      [[0.4, 0.14], [0.5, 0.02], [0.6, 0.14]],
    ],
  },
  {
    id: 'dnd_target',
    name: 'Objetivo / Mira',
    category: 'dnd',
    paths: [
      ellipsePath(0.5, 0.5, 0.36, 0.36, 40),
      ellipsePath(0.5, 0.5, 0.16, 0.16, 24),
      [[0.5, 0.02], [0.5, 0.32]],
      [[0.5, 0.68], [0.5, 0.98]],
      [[0.02, 0.5], [0.32, 0.5]],
      [[0.68, 0.5], [0.98, 0.5]],
    ],
  },
  {
    id: 'dnd_skull',
    name: 'Peligro / Calavera',
    category: 'dnd',
    paths: [
      ellipsePath(0.5, 0.42, 0.36, 0.34, 32, Math.PI * 0.78, Math.PI * 2.22),
      [[0.22, 0.62], [0.28, 0.76], [0.28, 0.92], [0.72, 0.92], [0.72, 0.76], [0.78, 0.62]],
      ellipsePath(0.36, 0.44, 0.085, 0.095, 16),
      ellipsePath(0.64, 0.44, 0.085, 0.095, 16),
      [[0.5, 0.54], [0.45, 0.64], [0.55, 0.64], [0.5, 0.54]],
      [[0.38, 0.78], [0.38, 0.92]],
      [[0.5, 0.78], [0.5, 0.92]],
      [[0.62, 0.78], [0.62, 0.92]],
    ],
  },
  {
    id: 'dnd_trap',
    name: 'Trampa',
    category: 'dnd',
    paths: [
      [[0.5, 0.06], [0.95, 0.9], [0.05, 0.9], [0.5, 0.06]],
      [[0.5, 0.3], [0.5, 0.65]],
      ellipsePath(0.5, 0.77, 0.035, 0.035, 12),
    ],
  },
  {
    id: 'dnd_door',
    name: 'Puerta (Mapa)',
    category: 'dnd',
    paths: [
      [[0.04, 0.75], [0.24, 0.75]],
      [[0.76, 0.75], [0.96, 0.75]],
      [[0.24, 0.75], [0.24, 0.22]],
      ellipsePath(0.24, 0.75, 0.52, 0.52, 20, -Math.PI / 2, 0),
    ],
  },
  {
    id: 'dnd_stairs',
    name: 'Escaleras',
    category: 'dnd',
    paths: [
      [[0.12, 0.06], [0.88, 0.06], [0.88, 0.94], [0.12, 0.94], [0.12, 0.06]],
      [[0.12, 0.24], [0.88, 0.24]],
      [[0.12, 0.42], [0.88, 0.42]],
      [[0.12, 0.6], [0.88, 0.6]],
      [[0.12, 0.78], [0.88, 0.78]],
      [[0.5, 0.88], [0.5, 0.14]],
      [[0.36, 0.28], [0.5, 0.14], [0.64, 0.28]],
    ],
  },
  {
    id: 'dnd_chest',
    name: 'Cofre / Tesoro',
    category: 'dnd',
    paths: [
      [[0.08, 0.28], [0.92, 0.28], [0.92, 0.88], [0.08, 0.88], [0.08, 0.28]],
      [[0.08, 0.28], [0.2, 0.12], [0.8, 0.12], [0.92, 0.28]],
      [[0.08, 0.46], [0.92, 0.46]],
      [[0.44, 0.4], [0.56, 0.4], [0.56, 0.58], [0.44, 0.58], [0.44, 0.4]],
    ],
  },
  {
    id: 'dnd_campfire',
    name: 'Fogata',
    category: 'dnd',
    paths: [
      [[0.15, 0.88], [0.85, 0.68]],
      [[0.15, 0.68], [0.85, 0.88]],
      [[0.5, 0.08], [0.3, 0.4], [0.38, 0.65], [0.62, 0.65], [0.7, 0.4], [0.5, 0.08]],
      [[0.5, 0.3], [0.42, 0.52], [0.58, 0.52], [0.5, 0.3]],
    ],
  },
  {
    id: 'dnd_shield',
    name: 'Escudo',
    category: 'dnd',
    paths: [
      [[0.14, 0.12], [0.5, 0.05], [0.86, 0.12], [0.84, 0.54], [0.5, 0.95], [0.16, 0.54], [0.14, 0.12]],
      [[0.5, 0.14], [0.5, 0.84]],
      [[0.22, 0.42], [0.78, 0.42]],
    ],
  },
  {
    id: 'dnd_sword',
    name: 'Espada',
    category: 'dnd',
    paths: [
      [[0.88, 0.12], [0.3, 0.7]],
      [[0.88, 0.12], [0.74, 0.14], [0.22, 0.66]],
      [[0.88, 0.12], [0.86, 0.26], [0.34, 0.78]],
      [[0.16, 0.56], [0.44, 0.84]],
      [[0.26, 0.74], [0.12, 0.88]],
      ellipsePath(0.1, 0.9, 0.045, 0.045, 12),
    ],
  },
  {
    id: 'dnd_compass',
    name: 'Brújula',
    category: 'dnd',
    paths: [
      starPath(4, 0.22),
      ellipsePath(0.5, 0.5, 0.32, 0.32, 32),
      [[0.46, 0.12], [0.5, 0.02], [0.54, 0.12]],
    ],
  },
  {
    id: 'dnd_tree',
    name: 'Árbol (Cenital)',
    category: 'dnd',
    paths: [
      (() => {
        const pts = [];
        for (let i = 0; i <= 48; i++) {
          const a = (i / 48) * Math.PI * 2;
          const r = 0.38 + Math.sin(a * 7) * 0.07 + Math.cos(a * 3) * 0.03;
          pts.push([0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r]);
        }
        return pts;
      })(),
      ellipsePath(0.5, 0.5, 0.08, 0.08, 16),
    ],
  },
  {
    id: 'dnd_pillar',
    name: 'Columna / Pilar',
    category: 'dnd',
    paths: [
      [[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9], [0.1, 0.1]],
      [[0.1, 0.1], [0.9, 0.9]],
      [[0.9, 0.1], [0.1, 0.9]],
    ],
  },
];

// ==================== CUSTOM SHAPES STORAGE ====================

export function loadCustomShapes() {
  try {
    const raw = localStorage.getItem(CUSTOM_SHAPES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((s) => s && s.id && s.name && Array.isArray(s.paths) && s.paths.length > 0);
  } catch {
    return [];
  }
}

export function saveCustomShapes(shapes) {
  try {
    localStorage.setItem(CUSTOM_SHAPES_KEY, JSON.stringify(shapes));
  } catch (err) {
    console.warn('Error guardando formas personalizadas:', err);
  }
}

export function getAllShapes() {
  return [...BUILTIN_SHAPES, ...loadCustomShapes()];
}

export function findShapeById(id) {
  return getAllShapes().find((s) => s.id === id) || BUILTIN_SHAPES[2];
}

export function sampleCubicBezier(p0, c1, c2, p3, segments = 48) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const u = 1 - t;
    const u2 = u * u, u3 = u2 * u;
    const t2 = t * t, t3 = t2 * t;
    pts.push([
      u3 * p0[0] + 3 * u2 * t * c1[0] + 3 * u * t2 * c2[0] + t3 * p3[0],
      u3 * p0[1] + 3 * u2 * t * c1[1] + 3 * u * t2 * c2[1] + t3 * p3[1],
    ]);
  }
  return pts;
}

/**
 * Generate canvas-space polylines for a shape dragged from (x0, y0) to (x1, y1).
 * If constrain (Shift) is true, forces square aspect ratio or 15° snap for directional shapes.
 */
export function generateShapePaths(shape, x0, y0, x1, y1, constrain = false) {
  if (shape.directional && shape.generateDirect) {
    let tx = x1, ty = y1;
    if (constrain) {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12);
      tx = x0 + Math.cos(angle) * len;
      ty = y0 + Math.sin(angle) * len;
    }
    return shape.generateDirect(x0, y0, tx, ty);
  }

  let bx0 = x0, by0 = y0, bx1 = x1, by1 = y1;
  if (constrain) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    bx1 = x0 + (dx >= 0 ? side : -side);
    by1 = y0 + (dy >= 0 ? side : -side);
  }

  const minX = Math.min(bx0, bx1);
  const maxX = Math.max(bx0, bx1);
  const minY = Math.min(by0, by1);
  const maxY = Math.max(by0, by1);
  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);

  return shape.paths.map((entry) => {
    const isObj = !Array.isArray(entry) && entry && Array.isArray(entry.points);
    const poly = isObj ? entry.points : entry;
    const mapped = poly.map(([nx, ny]) => [minX + nx * w, minY + ny * h]);
    if (isObj) {
      return { points: mapped, color: entry.color || null, filled: !!entry.filled };
    }
    return mapped;
  });
}

/**
 * Generates horizontal scanline vector fill paths inside any closed polygon(s),
 * so filled shapes are 100% native Milton vector strokes (infinite zoom + .mlt compatible).
 * Supports both plain point arrays and { points, color, filled } objects.
 */
export function generateFilledShapePaths(outlinePaths, brushRadiusCanvas, onlyMarkedFilled = false) {
  const step = Math.max(1, brushRadiusCanvas * 1.25);
  const fillPaths = [];

  for (const entry of outlinePaths) {
    const isObj = !Array.isArray(entry) && entry && Array.isArray(entry.points);
    if (onlyMarkedFilled && (!isObj || !entry.filled)) continue;
    const poly = isObj ? entry.points : entry;
    if (!poly || poly.length < 3) continue;
    // Check if polygon is closed (or nearly closed)
    const first = poly[0];
    const last = poly[poly.length - 1];
    const isClosed = Math.hypot(first[0] - last[0], first[1] - last[1]) < Math.max(1, step * 4);
    if (!isClosed) continue;

    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < poly.length; i++) {
      if (poly[i][1] < minY) minY = poly[i][1];
      if (poly[i][1] > maxY) maxY = poly[i][1];
    }
    const maxLines = 450;
    const effStep = Math.max(step, (maxY - minY) / maxLines);
    if (effStep <= 0) continue;

    for (let y = minY + effStep * 0.5; y < maxY; y += effStep) {
      const xs = [];
      for (let i = 0; i < poly.length - 1; i++) {
        const [x1, y1] = poly[i];
        const [x2, y2] = poly[i + 1];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
          const t = (y - y1) / (y2 - y1);
          xs.push(x1 + t * (x2 - x1));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        if (xs[k + 1] - xs[k] > 0.5) {
          const seg = [[xs[k], y], [xs[k + 1], y]];
          fillPaths.push(isObj ? { points: seg, color: entry.color || null } : seg);
        }
      }
    }
  }

  return [...fillPaths, ...outlinePaths];
}

/**
 * Convert an array of canvas strokes into a normalized custom shape definition.
 * Preserves per-stroke colors automatically when strokes use multiple colors!
 */
export function strokesToCustomShape(strokes, name, category = 'custom') {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of strokes) {
    for (const [x, y] of s.points) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);
  const size = Math.max(w, h);
  const ox = (size - w) / 2;
  const oy = (size - h) / 2;

  const strokeToHex = (s) => {
    const c = s.brush?.color;
    if (!c) return null;
    const a = c[3] > 1e-4 ? c[3] : (s.brush?.alpha ?? 1);
    const r = Math.round(Math.max(0, Math.min(1, a > 1e-4 && a < 0.9999 ? c[0] / a : c[0])) * 255);
    const g = Math.round(Math.max(0, Math.min(1, a > 1e-4 && a < 0.9999 ? c[1] / a : c[1])) * 255);
    const b = Math.round(Math.max(0, Math.min(1, a > 1e-4 && a < 0.9999 ? c[2] / a : c[2])) * 255);
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  };

  const valid = strokes.filter((s) => s.points && s.points.length >= 2);
  const uniqueColors = new Set(valid.map(strokeToHex).filter(Boolean));
  const keepColors = uniqueColors.size > 1;

  const paths = valid.map((s) => {
    const step = Math.max(1, Math.floor(s.points.length / 80));
    const pts = [];
    for (let i = 0; i < s.points.length; i += step) {
      const [x, y] = s.points[i];
      pts.push([
        Number((0.05 + ((x - minX + ox) / size) * 0.9).toFixed(4)),
        Number((0.05 + ((y - minY + oy) / size) * 0.9).toFixed(4)),
      ]);
    }
    const last = s.points[s.points.length - 1];
    pts.push([
      Number((0.05 + ((last[0] - minX + ox) / size) * 0.9).toFixed(4)),
      Number((0.05 + ((last[1] - minY + oy) / size) * 0.9).toFixed(4)),
    ]);
    return keepColors ? { points: pts, color: strokeToHex(s) } : pts;
  });

  return {
    id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'Mi Forma',
    category,
    isCustom: true,
    paths,
    createdAt: Date.now(),
  };
}

/**
 * Render a crisp inline SVG preview icon for any built-in or custom shape (supports multicolor & filled paths).
 */
export function renderShapeSvg(shape, size = 28) {
  const pathStrings = (shape.paths || []).map((entry) => {
    const isObj = !Array.isArray(entry) && entry && Array.isArray(entry.points);
    const poly = isObj ? entry.points : entry;
    if (!poly || poly.length === 0) return '';
    const d = poly
      .map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'}${(x * 24 + 2).toFixed(1)},${(y * 24 + 2).toFixed(1)}`)
      .join(' ');
    const strokeCol = isObj && entry.color ? entry.color : 'currentColor';
    const fillCol = isObj && entry.filled ? strokeCol : 'none';
    return `<path d="${d}" fill="${fillCol}" stroke="${strokeCol}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
  });
  return `<svg width="${size}" height="${size}" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">${pathStrings.join('')}</svg>`;
}
