// Milliton - Scalable Square & Hexagonal Battle Grid Generator + Ink-Saver Edge Filter

/**
 * Generate vector polylines for a scalable square or hexagonal battle grid
 * clipped inside the canvas-space rectangle [minX, minY, maxX, maxY].
 * cellSizeCanvas: width of a square cell (or flat-to-flat diameter of a hex) in canvas units.
 */
export function generateBattleGridPaths(type, x0, y0, x1, y1, cellSizeCanvas, constrainSquare = false) {
  let bx1 = x1, by1 = y1;
  if (constrainSquare) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    bx1 = x0 + (dx >= 0 ? side : -side);
    by1 = y0 + (dy >= 0 ? side : -side);
  }

  const minX = Math.min(x0, bx1);
  const maxX = Math.max(x0, bx1);
  const minY = Math.min(y0, by1);
  const maxY = Math.max(y0, by1);
  const w = maxX - minX;
  const h = maxY - minY;
  if (w < 2 || h < 2) return [];

  const step = Math.max(1, cellSizeCanvas);
  const paths = [];

  if (type === 'hex') {
    // Flat-topped hexagons where flat-to-flat height = step => circumradius r = step / sqrt(3)
    let effStep = step;
    let r = effStep / Math.sqrt(3);
    let dx = r * 1.5;
    let dy = effStep;
    let cols = Math.max(1, Math.ceil(w / dx));
    let rows = Math.max(1, Math.ceil(h / dy));

    // Keep stroke count responsive on extreme zoom-outs without ever canceling the grid
    const maxCells = 3500;
    if (cols * rows > maxCells) {
      const factor = Math.sqrt((cols * rows) / maxCells);
      effStep *= factor;
      r = effStep / Math.sqrt(3);
      dx = r * 1.5;
      dy = effStep;
      cols = Math.max(1, Math.ceil(w / dx));
      rows = Math.max(1, Math.ceil(h / dy));
    }

    // Build shared-edge hex grid using deduplicated segments + continuous zig-zag waves
    const seen = new Set();
    const keyPt = (x, y) => `${Math.round(x * 10)},${Math.round(y * 10)}`;

    for (let col = 0; col < cols; col++) {
      for (let row = 0; row < rows; row++) {
        const cx = minX + r + col * dx;
        const cy = minY + dy * 0.5 + row * dy + (col & 1 ? dy * 0.5 : 0);
        if (cx - r > maxX + 1 || cy - dy * 0.5 > maxY + 1) continue;
        const verts = [];
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          verts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
        }
        for (let i = 0; i < 6; i++) {
          const a = verts[i];
          const b = verts[(i + 1) % 6];
          const ka = keyPt(a[0], a[1]);
          const kb = keyPt(b[0], b[1]);
          const edgeKey = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
          if (!seen.has(edgeKey)) {
            seen.add(edgeKey);
            paths.push([a, b]);
          }
        }
      }
    }
  } else {
    // Square grid (never cancels: automatically caps max lines cleanly if huge)
    let effStep = step;
    let cols = Math.max(1, Math.floor(w / effStep));
    let rows = Math.max(1, Math.floor(h / effStep));
    const maxLines = 200;
    if (cols > maxLines) {
      effStep = w / maxLines;
      cols = maxLines;
      rows = Math.max(1, Math.floor(h / effStep));
    }
    if (rows > maxLines) {
      effStep = h / maxLines;
      rows = maxLines;
      cols = Math.max(1, Math.floor(w / effStep));
    }
    const endX = minX + cols * effStep;
    const endY = minY + rows * effStep;

    for (let c = 0; c <= cols; c++) {
      const x = minX + c * effStep;
      paths.push([[x, minY], [x, endY]]);
    }
    for (let r = 0; r <= rows; r++) {
      const y = minY + r * effStep;
      paths.push([[minX, y], [endX, y]]);
    }
  }

  return paths;
}

/**
 * Draw a crisp pixel-space square or hexagonal battle grid directly onto a 2D canvas context
 * (used for both the A4 print preview and the exported PNG).
 */
export function drawExportBattleGrid(ctx, width, height, opts) {
  const { type, cellPx, color = '#1e293b', lineWidth = 1.5, opacity = 0.55 } = opts;
  if (!type || type === 'none' || !cellPx || cellPx < 4) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = Math.max(0.05, Math.min(1, opacity));
  ctx.lineWidth = Math.max(0.5, lineWidth);
  ctx.beginPath();

  if (type === 'hex') {
    const dy = cellPx; // flat-to-flat distance
    const r = dy / Math.sqrt(3);
    const dx = r * 1.5;
    const cols = Math.ceil(width / dx) + 2;
    const rows = Math.ceil(height / dy) + 2;
    if (cols * rows <= 30000) {
      for (let col = -1; col <= cols; col++) {
        for (let row = -1; row <= rows; row++) {
          const cx = r + col * dx;
          const cy = dy * 0.5 + row * dy + ((col & 1) ? dy * 0.5 : 0);
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3;
            const vx = cx + Math.cos(a) * r;
            const vy = cy + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
        }
      }
    }
  } else {
    for (let x = 0; x <= width; x += cellPx) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += cellPx) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
  }

  ctx.stroke();
  ctx.restore();
}

/**
 * Ink-Saver ("Ahorro de tinta") Sobel edge-detection pass:
 * Converts filled/colored artwork into crisp black-and-white printable outlines on white paper.
 */
export function applyInkSaverFilter(ctx, width, height) {
  const img = ctx.getImageData(0, 0, width, height);
  const src = img.data;
  const total = width * height;
  const lum = new Uint8Array(total);

  for (let i = 0, p = 0; i < total; i++, p += 4) {
    const a = src[p + 3] / 255;
    // Composite over white before computing luminance
    const r = src[p] * a + 255 * (1 - a);
    const g = src[p + 1] * a + 255 * (1 - a);
    const b = src[p + 2] * a + 255 * (1 - a);
    lum[i] = (r * 77 + g * 150 + b * 29) >> 8;
  }

  const out = new Uint8ClampedArray(src.length);
  out.fill(255);

  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const i = row + x;
      const tl = lum[i - width - 1], tc = lum[i - width], tr = lum[i - width + 1];
      const ml = lum[i - 1],                              mr = lum[i + 1];
      const bl = lum[i + width - 1], bc = lum[i + width], br = lum[i + width + 1];

      const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.abs(gx) + Math.abs(gy);

      // Keep crisp outlines (and very dark thin strokes) while whitening solid fills
      let v = 255;
      if (mag > 42) {
        v = Math.max(0, 255 - Math.min(255, (mag - 35) * 1.45));
      } else if (lum[i] < 48 && (tl > 120 || tr > 120 || bl > 120 || br > 120)) {
        v = lum[i];
      }
      const p = i * 4;
      out[p] = v;
      out[p + 1] = v;
      out[p + 2] = v;
      out[p + 3] = 255;
    }
  }

  img.data.set(out);
  ctx.putImageData(img, 0, 0);
}
