/* Linmetra: shared helpers, annotation model and the renderer.
   The same drawing code paints the screen, the start-page demo and the exported JPG. */
(function () {
  'use strict';
  const LM = (window.LM = window.LM || {});

  const INK = '#16213A';
  const COLORS = ['#E6197F', '#FF7A00', '#E5242A', '#FFC400', '#12A150', '#2563EB', INK, '#FFFFFF'];
  const FONTS = {
    onest: "'LM Onest'",
    condensed: "'LM Condensed'",
    serif: "'LM Serif'",
    mono: "'LM Mono'",
    hand: "'LM Hand'"
  };
  const UNITS = ['mm', 'cm', 'm', 'in', 'ft'];

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const uid = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function luminance(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return 0;
    const n = parseInt(m[1], 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  }
  const contrastOn = (hex) => (luminance(hex) > 0.62 ? INK : '#FFFFFF');

  function rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }

  /* Adaptive sizing: with item.auto on, width and text size are relative to the photo's long side. */
  const autoK = (W, H) => Math.max(W, H, 600) / 1000;
  const sizeK = (item, env) => (item.auto ? env.k : 1);

  /* ---------- Style memory ---------- */
  const DEFAULT_STYLE = {
    auto: true,
    unit: 'cm',
    mode: 'size',
    line: { color: COLORS[0], width: 4, opacity: 1, round: true, dashed: false },
    label: {
      color: 'auto', size: 28, bold: true, font: 'onest', along: false,
      bg: true, bgColor: 'auto', bgOpacity: 1, halo: false, haloColor: 'auto'
    },
    types: {
      dim: { capStart: 'arrow', capEnd: 'arrow', place: 'center' },
      arrow: { capStart: 'none', capEnd: 'arrow', place: 'start' },
      rect: { capStart: 'none', capEnd: 'none', place: 'above' },
      ellipse: { capStart: 'none', capEnd: 'none', place: 'above' },
      text: { capStart: 'none', capEnd: 'none', place: 'center' }
    }
  };

  function createItem(type, a, b, style) {
    const t = style.types[type];
    const isNote = type !== 'dim';
    return {
      id: uid(),
      type,
      a: { x: a.x, y: a.y },
      b: { x: b.x, y: b.y },
      shift: { x: 0, y: 0 },
      auto: style.auto,
      line: Object.assign(clone(style.line), { capStart: t.capStart, capEnd: t.capEnd }),
      label: Object.assign(clone(style.label), {
        mode: isNote ? 'text' : style.mode,
        value: '',
        unit: style.unit,
        text: '',
        place: t.place
      })
    };
  }

  function rememberStyle(style, item) {
    style.auto = item.auto;
    if (item.type !== 'text') {
      const { capStart, capEnd, ...line } = item.line;
      Object.assign(style.line, line);
      Object.assign(style.types[item.type], { capStart, capEnd });
    }
    const { mode, value, unit, text, place, ...label } = item.label;
    Object.assign(style.label, label);
    style.types[item.type].place = place;
    if (item.type === 'dim') {
      style.mode = mode;
      style.unit = unit;
    }
  }

  /* ---------- Text ---------- */
  const measureCtx = document.createElement('canvas').getContext('2d');

  function labelString(item, env) {
    const l = item.label;
    if (item.type === 'text' || l.mode === 'text') return l.text.replace(/\s+$/, '');
    const v = l.value.trim();
    return v ? `${v}\u00A0${env.units[l.unit]}` : '';
  }

  const fontSpec = (label, size) => `${label.bold ? 700 : 400} ${size}px ${FONTS[label.font] || FONTS.onest}, sans-serif`;

  /* Where the label box sits, in image pixels. Returns null when there is nothing to write. */
  function labelBox(item, env) {
    let str = labelString(item, env);
    if (!str && item.type === 'text') str = env.textPlaceholder || '…';
    if (!str) return null;
    const l = item.label;
    let size = l.size * sizeK(item, env);
    const lines = str.split('\n');
    measureCtx.font = fontSpec(l, 100);
    const textW = (Math.max(...lines.map((s) => measureCtx.measureText(s).width)) * size) / 100;
    let w = textW + size * 0.9;
    let h = lines.length * size * 1.2 + size * 0.34;

    const { a, b } = item;
    const lw = item.type === 'text' ? 0 : item.line.width * sizeK(item, env);
    const gap = size * 0.22 + lw / 2;
    let cx = (a.x + b.x) / 2;
    let cy = (a.y + b.y) / 2;
    let angle = 0;

    if (item.type === 'text') {
      cx = a.x;
      cy = a.y;
    } else if (item.type === 'rect' || item.type === 'ellipse') {
      if (l.place === 'above') cy = Math.min(a.y, b.y) - h / 2 - gap;
      if (l.place === 'below') cy = Math.max(a.y, b.y) + h / 2 + gap;
    } else {
      let theta = Math.atan2(b.y - a.y, b.x - a.x);
      if (theta > Math.PI / 2 + 1e-6) theta -= Math.PI;
      if (theta <= -Math.PI / 2 + 1e-6) theta += Math.PI;
      if (l.along) angle = theta;
      /* normal that points "up" (or left for vertical lines) */
      let nx = Math.sin(theta);
      let ny = -Math.cos(theta);
      if (ny > 1e-6 || (Math.abs(ny) <= 1e-6 && nx > 0)) { nx = -nx; ny = -ny; }
      const off = l.along ? h / 2 + gap : (Math.abs(nx) * w) / 2 + (Math.abs(ny) * h) / 2 + gap;
      if (l.place === 'above') { cx += nx * off; cy += ny * off; }
      if (l.place === 'below') { cx -= nx * off; cy -= ny * off; }
      if (l.place === 'start') {
        const len = dist(a, b) || 1;
        const ux = (a.x - b.x) / len;
        const uy = (a.y - b.y) / len;
        const reach = l.along
          ? w / 2
          : Math.min(w / 2 / Math.max(Math.abs(ux), 1e-6), h / 2 / Math.max(Math.abs(uy), 1e-6));
        cx = a.x + ux * (reach + gap);
        cy = a.y + uy * (reach + gap);
      }
    }

    cx += item.shift.x;
    cy += item.shift.y;

    /* keep the whole label inside the photo */
    const c = Math.abs(Math.cos(angle));
    const s = Math.abs(Math.sin(angle));
    let ex = (c * w + s * h) / 2;
    let ey = (s * w + c * h) / 2;
    if (!env.free) {
      const shrink = Math.min(1, env.W / (2 * ex), env.H / (2 * ey));
      if (shrink < 1) { size *= shrink; w *= shrink; h *= shrink; ex *= shrink; ey *= shrink; }
      cx = clamp(cx, ex, Math.max(ex, env.W - ex));
      cy = clamp(cy, ey, Math.max(ey, env.H - ey));
    }
    return { cx, cy, w, h, angle, size, lines, ex, ey };
  }

  /* ---------- Drawing ---------- */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawStroke(ctx, item, env) {
    const L = item.line;
    const k = sizeK(item, env);
    const lw = L.width * k;
    const { a, b } = item;
    ctx.save();
    ctx.globalAlpha = L.opacity;
    ctx.strokeStyle = L.color;
    ctx.fillStyle = L.color;
    ctx.lineWidth = lw;
    ctx.lineJoin = L.round ? 'round' : 'miter';
    ctx.lineCap = L.round ? 'round' : 'butt';
    const dash = L.dashed ? (L.round ? [lw * 2, lw * 2.6] : [lw * 3, lw * 2]) : [];

    if (item.type === 'rect' || item.type === 'ellipse') {
      const x = Math.min(a.x, b.x);
      const y = Math.min(a.y, b.y);
      const w = Math.abs(a.x - b.x);
      const h = Math.abs(a.y - b.y);
      ctx.setLineDash(dash);
      ctx.beginPath();
      if (item.type === 'rect') roundRect(ctx, x, y, w, h, L.round ? Math.min(lw * 2, w / 2, h / 2) : 0);
      else ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const len = dist(a, b);
    if (len < 0.5) { ctx.restore(); return; }
    const ux = (b.x - a.x) / len;
    const uy = (b.y - a.y) / len;
    const head = Math.min(lw * 4.2 + 4 * k, len * 0.42);

    /* how far the shaft stops short of each end */
    const inset = (cap) => {
      if (cap === 'arrow') return head * 0.9 + (L.dashed && L.round ? lw / 2 : 0);
      if (cap === 'dot') return Math.min(lw * 1.5, len / 3);
      return L.round && L.dashed ? lw / 2 : 0;
    };
    const s = inset(L.capStart);
    const e = inset(L.capEnd);
    ctx.lineCap = L.dashed && L.round ? 'round' : 'butt';
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(a.x + ux * s, a.y + uy * s);
    ctx.lineTo(b.x - ux * e, b.y - uy * e);
    ctx.stroke();
    ctx.setLineDash([]);

    const drawCap = (p, dx, dy, cap) => {
      /* (dx, dy) points from the shaft out through the end */
      if (cap === 'arrow') {
        const half = head * 0.42;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - dx * head - dy * half, p.y - dy * head + dx * half);
        ctx.lineTo(p.x - dx * head + dy * half, p.y - dy * head - dx * half);
        ctx.closePath();
        ctx.fill();
      } else if (cap === 'dot') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, lw * 1.7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        if (L.round && !L.dashed) {
          const t = Math.atan2(dy, dx);
          ctx.beginPath();
          ctx.arc(p.x, p.y, lw / 2, t - Math.PI / 2, t + Math.PI / 2);
          ctx.fill();
        }
        if (cap === 'tick') {
          const half = lw * 2.2 + 3 * k;
          ctx.lineCap = L.round ? 'round' : 'butt';
          ctx.beginPath();
          ctx.moveTo(p.x - dy * half, p.y + dx * half);
          ctx.lineTo(p.x + dy * half, p.y - dx * half);
          ctx.stroke();
        }
      }
    };
    drawCap(a, -ux, -uy, L.capStart);
    drawCap(b, ux, uy, L.capEnd);
    ctx.restore();
  }

  function drawLabel(ctx, item, env, box) {
    const l = item.label;
    const lineColor = item.type === 'text' ? env.fallbackColor || item.line.color : item.line.color;
    const bgColor = l.bgColor === 'auto' ? lineColor : l.bgColor;
    const color = l.color === 'auto' ? (l.bg && l.bgOpacity > 0.45 ? contrastOn(bgColor) : lineColor) : l.color;
    ctx.save();
    ctx.translate(box.cx, box.cy);
    ctx.rotate(box.angle);
    if (l.bg) {
      ctx.fillStyle = rgba(bgColor, l.bgOpacity);
      roundRect(ctx, -box.w / 2, -box.h / 2, box.w, box.h, box.size * 0.3);
      ctx.fill();
    }
    ctx.font = fontSpec(l, box.size);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const lh = box.size * 1.2;
    const first = -((box.lines.length - 1) * lh) / 2 + box.size * 0.355;
    if (l.halo) {
      ctx.strokeStyle = l.haloColor === 'auto' ? contrastOn(color) : l.haloColor;
      ctx.lineWidth = box.size * 0.2;
      ctx.lineJoin = 'round';
      box.lines.forEach((s, i) => ctx.strokeText(s, 0, first + i * lh));
    }
    ctx.fillStyle = color;
    box.lines.forEach((s, i) => ctx.fillText(s, 0, first + i * lh));
    ctx.restore();
  }

  function drawItem(ctx, item, env, part) {
    const box = labelBox(item, env);
    if (item.type !== 'text' && part !== 'label') {
      /* a centred label without a background interrupts the line, as on a drawing */
      if (box && !item.label.bg) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-env.W, -env.H, env.W * 3, env.H * 3);
        const pad = box.size * 0.05;
        const c = Math.cos(box.angle);
        const s = Math.sin(box.angle);
        const hw = box.w / 2 - box.size * 0.2 + pad;
        const hh = box.h / 2;
        const corners = [[-hw, -hh], [-hw, hh], [hw, hh], [hw, -hh]];
        corners.forEach(([x, y], i) => {
          const px = box.cx + x * c - y * s;
          const py = box.cy + x * s + y * c;
          if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        });
        ctx.closePath();
        ctx.clip('evenodd');
        drawStroke(ctx, item, env);
        ctx.restore();
      } else {
        drawStroke(ctx, item, env);
      }
    }
    if (box && part !== 'stroke') drawLabel(ctx, item, env, box);
  }

  /* All lines first, then all labels, so that no line ever crosses somebody's text. */
  function drawItems(ctx, items, env) {
    items.forEach((it) => drawItem(ctx, it, env, 'stroke'));
    items.forEach((it) => drawItem(ctx, it, env, 'label'));
  }

  /* ---------- Hit testing ---------- */
  function segDist(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy;
    const t = l2 ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1) : 0;
    return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
  }

  function handlesOf(item) {
    if (item.type === 'text') return [];
    return [{ key: 'a', x: item.a.x, y: item.a.y }, { key: 'b', x: item.b.x, y: item.b.y }];
  }

  function hitItem(item, p, tol, env) {
    const box = labelBox(item, env);
    if (box) {
      const c = Math.cos(-box.angle);
      const s = Math.sin(-box.angle);
      const x = (p.x - box.cx) * c - (p.y - box.cy) * s;
      const y = (p.x - box.cx) * s + (p.y - box.cy) * c;
      if (Math.abs(x) <= box.w / 2 + tol * 0.3 && Math.abs(y) <= box.h / 2 + tol * 0.3) return 'label';
    }
    if (item.type === 'text') return null;
    const reach = tol + (item.line.width * sizeK(item, env)) / 2;
    const { a, b } = item;
    if (item.type === 'rect') {
      const c = [{ x: a.x, y: a.y }, { x: b.x, y: a.y }, { x: b.x, y: b.y }, { x: a.x, y: b.y }];
      return c.some((q, i) => segDist(p, q, c[(i + 1) % 4]) <= reach) ? 'body' : null;
    }
    if (item.type === 'ellipse') {
      const rx = Math.abs(a.x - b.x) / 2 || 1;
      const ry = Math.abs(a.y - b.y) / 2 || 1;
      const dx = p.x - (a.x + b.x) / 2;
      const dy = p.y - (a.y + b.y) / 2;
      const r = Math.hypot(dx / rx, dy / ry);
      return Math.abs(r - 1) * Math.min(rx, ry) <= reach ? 'body' : null;
    }
    return segDist(p, a, b) <= reach ? 'body' : null;
  }

  /* ---------- Photo rotation ---------- */
  function rotatedSize(doc) {
    return doc.rotation % 2 ? { W: doc.height, H: doc.width } : { W: doc.width, H: doc.height };
  }

  /* Draws the photo (rotated) into a context whose units are image pixels. */
  function drawPhoto(ctx, doc, source) {
    const { W, H } = rotatedSize(doc);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate((doc.rotation * Math.PI) / 2);
    ctx.drawImage(source || doc.image, -doc.width / 2, -doc.height / 2, doc.width, doc.height);
    ctx.restore();
  }

  function rotateItems(items, W, H, dir) {
    const turn = (p) => (dir > 0 ? { x: H - p.y, y: p.x } : { x: p.y, y: W - p.x });
    items.forEach((it) => {
      it.a = turn(it.a);
      it.b = turn(it.b);
      it.shift = dir > 0 ? { x: -it.shift.y, y: it.shift.x } : { x: it.shift.y, y: -it.shift.x };
    });
  }

  async function loadFonts(items, env) {
    if (!document.fonts) return;
    const jobs = items.map((it) => {
      const s = labelString(it, env);
      return s ? document.fonts.load(fontSpec(it.label, 32), s).catch(() => {}) : null;
    });
    await Promise.all(jobs);
  }

  Object.assign(LM, {
    INK, COLORS, FONTS, UNITS, DEFAULT_STYLE,
    clamp, dist, uid, clone, contrastOn, autoK, sizeK, segDist,
    createItem, rememberStyle, labelString, labelBox, drawItem, drawItems, hitItem, handlesOf,
    rotatedSize, drawPhoto, rotateItems, loadFonts, fontSpec, roundRect
  });
})();
