/* Linmetra: the working area. Zoom, pan, placing points and moving markups.
   All markup coordinates are kept in photo pixels, so resizing or rotating the screen
   never moves them. */
(function () {
  'use strict';
  const LM = window.LM;
  const BLUE = '#2563EB';
  const PREVIEW_SIDE = 2560;

  class Stage {
    constructor(box, canvas, host) {
      this.box = box;
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.host = host;
      this.view = { s: 1, x: 0, y: 0 };
      this.fitScale = 1;
      this.pointers = new Map();
      this.drag = null;
      this.pinch = null;
      this.placing = null;
      this.cursor = null;
      this.touch = matchMedia('(pointer: coarse)').matches;
      this.space = false;
      this.bind();
      new ResizeObserver(() => this.resize()).observe(box);
    }

    get doc() { return this.host.doc; }

    /* ----- view ----- */
    setDoc() {
      this.cancelPlacing();
      this.preview = null;
      const d = this.doc;
      const side = Math.max(d.width, d.height);
      if (side > 4096) {
        /* a smaller copy used only to draw the zoomed-out screen quickly; export uses the original */
        const k = PREVIEW_SIDE / side;
        const c = document.createElement('canvas');
        c.width = Math.round(d.width * k);
        c.height = Math.round(d.height * k);
        const x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.drawImage(d.image, 0, 0, c.width, c.height);
        this.preview = c;
      }
      this.measure();
      this.fit();
    }

    measure() {
      const r = this.box.getBoundingClientRect();
      this.cw = r.width;
      this.ch = r.height;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const w = Math.round(this.cw * this.dpr);
      const h = Math.round(this.ch * this.dpr);
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
    }

    computeFit() {
      const { W, H } = LM.rotatedSize(this.doc);
      const pad = this.cw < 600 ? 28 : 44;
      return Math.max(0.001, Math.min((this.cw - pad * 2) / W, (this.ch - pad * 2) / H));
    }

    fit() {
      if (!this.doc || !this.cw) return;
      const { W, H } = LM.rotatedSize(this.doc);
      this.fitScale = this.computeFit();
      this.view.s = this.fitScale;
      this.view.x = (this.cw - W * this.view.s) / 2;
      this.view.y = (this.ch - H * this.view.s) / 2;
      this.render();
    }

    resize() {
      if (!this.doc) return;
      const old = { cw: this.cw, ch: this.ch, fit: this.fitScale };
      this.measure();
      if (!this.cw || !this.ch) return;
      if (!old.cw || !old.ch) { this.fit(); return; }
      /* keep the same spot in the middle and the same zoom relative to "fit" */
      const mid = this.toImage(old.cw / 2, old.ch / 2);
      this.fitScale = this.computeFit();
      const rel = this.view.s / old.fit;
      if (Math.abs(rel - 1) < 0.01) { this.fit(); return; }
      this.view.s = this.fitScale * rel;
      this.view.x = this.cw / 2 - mid.x * this.view.s;
      this.view.y = this.ch / 2 - mid.y * this.view.s;
      /* when zoomed in, the markup being edited must not end up off screen */
      const sel = this.host.selectedItem();
      if (sel) {
        const p = this.toScreen({ x: (sel.a.x + sel.b.x) / 2, y: (sel.a.y + sel.b.y) / 2 });
        if (p.x < 30 || p.x > this.cw - 30) this.view.x += this.cw / 2 - p.x;
        if (p.y < 30 || p.y > this.ch - 30) this.view.y += this.ch / 2 - p.y;
      }
      this.clampView();
      this.render();
    }

    zoomAt(factor, sx = this.cw / 2, sy = this.ch / 2) {
      const p = this.toImage(sx, sy);
      const max = Math.max(8, this.fitScale * 12);
      this.view.s = LM.clamp(this.view.s * factor, this.fitScale * 0.5, max);
      this.view.x = sx - p.x * this.view.s;
      this.view.y = sy - p.y * this.view.s;
      this.clampView();
      this.render();
    }

    clampView() {
      const { W, H } = LM.rotatedSize(this.doc);
      const keep = 60;
      this.view.x = LM.clamp(this.view.x, keep - W * this.view.s, this.cw - keep);
      this.view.y = LM.clamp(this.view.y, keep - H * this.view.s, this.ch - keep);
    }

    toImage(sx, sy) { return { x: (sx - this.view.x) / this.view.s, y: (sy - this.view.y) / this.view.s }; }
    toScreen(p) { return { x: this.view.x + p.x * this.view.s, y: this.view.y + p.y * this.view.s }; }
    inside(p) {
      const { W, H } = LM.rotatedSize(this.doc);
      return { x: LM.clamp(p.x, 0, W), y: LM.clamp(p.y, 0, H) };
    }

    /* ----- input ----- */
    bind() {
      const c = this.canvas;
      c.addEventListener('pointerdown', (e) => this.down(e));
      c.addEventListener('pointermove', (e) => this.move(e));
      c.addEventListener('pointerup', (e) => this.up(e));
      c.addEventListener('pointercancel', (e) => this.cancel(e));
      c.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse' && !this.drag) { this.cursor = null; this.render(); }
      });
      c.addEventListener('wheel', (e) => {
        if (!this.doc) return;
        e.preventDefault();
        const r = c.getBoundingClientRect();
        const unit = e.deltaMode === 1 ? 33 : 1;
        this.zoomAt(Math.exp(-e.deltaY * unit * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX - r.left, e.clientY - r.top);
      }, { passive: false });
      c.addEventListener('contextmenu', (e) => e.preventDefault());
      /* stops iOS from zooming the whole page with a pinch over the photo */
      c.addEventListener('gesturestart', (e) => e.preventDefault());
    }

    pos(e) {
      const r = this.canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    abortDrag() {
      const d = this.drag;
      if (d && d.item && d.orig) {
        d.item.a = d.orig.a;
        d.item.b = d.orig.b;
        d.item.shift = d.orig.shift;
      }
      this.drag = null;
    }

    down(e) {
      if (!this.doc) return;
      e.preventDefault();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      try { this.canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic event */ }
      const s = this.pos(e);
      this.pointers.set(e.pointerId, s);
      this.touch = e.pointerType !== 'mouse';
      if (this.pointers.size === 2) {
        this.abortDrag();
        const [a, b] = [...this.pointers.values()];
        this.pinch = {
          d: Math.max(1, LM.dist(a, b)),
          img: this.toImage((a.x + b.x) / 2, (a.y + b.y) / 2),
          s: this.view.s
        };
        this.render();
        return;
      }
      if (this.pointers.size > 2) return;

      const base = { sx: s.x, sy: s.y, vx: this.view.x, vy: this.view.y, moved: false };
      if (e.button === 1 || e.button === 2 || this.space) { this.drag = { ...base, kind: 'pan' }; return; }

      const p = this.inside(this.toImage(s.x, s.y));
      const tool = this.host.tool;
      if (tool) {
        this.drag = { ...base, kind: 'aim', start: p };
        this.cursor = p;
        this.render();
        return;
      }

      const env = this.host.env();
      const raw = this.toImage(s.x, s.y);
      const tol = (this.touch ? 16 : 7) / this.view.s;
      const sel = this.host.selectedItem();
      if (sel) {
        const reach = this.touch ? 26 : 12;
        const handle = LM.handlesOf(sel)
          .map((h) => ({ h, d: LM.dist(this.toScreen(h), s) }))
          .filter((o) => o.d <= reach)
          .sort((m, n) => m.d - n.d)[0];
        const hit = handle ? 'handle' : LM.hitItem(sel, raw, tol, env);
        if (hit) {
          const kind = hit === 'body' || (hit === 'label' && sel.type === 'text') ? 'move' : hit;
          this.drag = {
            ...base, kind, item: sel, from: raw,
            key: handle && handle.h.key,
            grab: handle ? { x: handle.h.x - raw.x, y: handle.h.y - raw.y } : null,
            orig: LM.clone({ a: sel.a, b: sel.b, shift: sel.shift })
          };
          if (kind === 'label') {
            /* where the label is shown now, and where it would sit without any offset */
            const shown = LM.labelBox(sel, env);
            const home = LM.labelBox({ ...sel, shift: { x: 0, y: 0 } }, { ...env, free: true });
            Object.assign(this.drag, {
              at: { x: shown.cx, y: shown.cy },
              ext: { x: shown.ex, y: shown.ey },
              home: { x: home.cx, y: home.cy }
            });
          }
          return;
        }
      }
      const items = this.doc.items;
      /* labels lie on top of all lines, so they are picked first */
      const hits = items.map((it) => ({ id: it.id, part: LM.hitItem(it, raw, tol, env) })).filter((h) => h.part).reverse();
      const found = (hits.find((h) => h.part === 'label') || hits[0] || {}).id || null;
      /* a tap selects; a drag only pans, so markups are never moved by accident */
      this.drag = { ...base, kind: 'tap', id: found };
    }

    snap(p, from, on) {
      if (!on || !from) return p;
      const step = Math.PI / 4;
      const ang = Math.round(Math.atan2(p.y - from.y, p.x - from.x) / step) * step;
      const len = (p.x - from.x) * Math.cos(ang) + (p.y - from.y) * Math.sin(ang);
      return this.inside({ x: from.x + Math.cos(ang) * len, y: from.y + Math.sin(ang) * len });
    }

    move(e) {
      if (!this.doc) return;
      const s = this.pos(e);
      if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, s);

      if (this.pinch) {
        if (this.pointers.size < 2) return;
        const [a, b] = [...this.pointers.values()];
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const max = Math.max(8, this.fitScale * 12);
        this.view.s = LM.clamp((this.pinch.s * LM.dist(a, b)) / this.pinch.d, this.fitScale * 0.5, max);
        this.view.x = mx - this.pinch.img.x * this.view.s;
        this.view.y = my - this.pinch.img.y * this.view.s;
        this.clampView();
        this.render();
        return;
      }

      const d = this.drag;
      const raw = this.toImage(s.x, s.y);
      if (!d) {
        if (e.pointerType !== 'mouse') return;
        if (this.host.tool) {
          this.cursor = this.snap(this.inside(raw), this.placing, e.shiftKey);
          this.canvas.style.cursor = 'crosshair';
          this.render();
        } else {
          this.canvas.style.cursor = this.hoverCursor(s, raw);
        }
        return;
      }

      if (!d.moved && Math.hypot(s.x - d.sx, s.y - d.sy) > (this.touch ? 8 : 4)) d.moved = true;
      if (d.kind === 'aim') {
        const from = this.placing || (this.touch ? null : d.start);
        this.cursor = this.snap(this.inside(raw), from, e.shiftKey);
        this.render();
        return;
      }
      if (!d.moved) return;
      if (d.kind === 'tap') d.kind = 'pan';

      if (d.kind === 'pan') {
        this.view.x = d.vx + s.x - d.sx;
        this.view.y = d.vy + s.y - d.sy;
        this.clampView();
        this.canvas.style.cursor = 'grabbing';
      } else if (d.kind === 'handle') {
        const p = this.inside({ x: raw.x + d.grab.x, y: raw.y + d.grab.y });
        d.item[d.key] = this.snap(p, d.item[d.key === 'a' ? 'b' : 'a'], e.shiftKey);
      } else if (d.kind === 'move') {
        const { W, H } = LM.rotatedSize(this.doc);
        const o = d.orig;
        const dx = LM.clamp(raw.x - d.from.x, -Math.min(o.a.x, o.b.x), W - Math.max(o.a.x, o.b.x));
        const dy = LM.clamp(raw.y - d.from.y, -Math.min(o.a.y, o.b.y), H - Math.max(o.a.y, o.b.y));
        d.item.a = { x: o.a.x + dx, y: o.a.y + dy };
        d.item.b = { x: o.b.x + dx, y: o.b.y + dy };
      } else if (d.kind === 'label') {
        const { W, H } = LM.rotatedSize(this.doc);
        const { from, home, at, ext } = d;
        d.item.shift = {
          x: LM.clamp(at.x + raw.x - from.x, ext.x, Math.max(ext.x, W - ext.x)) - home.x,
          y: LM.clamp(at.y + raw.y - from.y, ext.y, Math.max(ext.y, H - ext.y)) - home.y
        };
      }
      this.render();
    }

    hoverCursor(s, raw) {
      if (this.space) return 'grab';
      const env = this.host.env();
      const tol = 7 / this.view.s;
      const sel = this.host.selectedItem();
      if (sel) {
        if (LM.handlesOf(sel).some((h) => LM.dist(this.toScreen(h), s) <= 12)) return 'pointer';
        if (LM.hitItem(sel, raw, tol, env)) return 'move';
      }
      return this.doc.items.some((it) => LM.hitItem(it, raw, tol, env)) ? 'pointer' : 'default';
    }

    up(e) {
      if (!this.pointers.delete(e.pointerId)) return;
      if (this.pinch) {
        if (this.pointers.size < 2) this.pinch = null;
        this.drag = null;
        return;
      }
      const d = this.drag;
      this.drag = null;
      if (!d) return;
      if (d.kind === 'tap') this.host.select(d.id);
      else if (d.kind === 'aim') this.placePoint(d, e);
      else if (d.item && d.moved) this.host.commit();
      this.canvas.style.cursor = this.host.tool ? 'crosshair' : 'default';
      this.render();
    }

    cancel(e) {
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.pinch = null;
      this.abortDrag();
      this.render();
    }

    placePoint(d, e) {
      const tool = this.host.tool;
      if (!tool) return;
      let p = this.inside(this.toImage(this.pos(e).x, this.pos(e).y));
      const far = (a, b) => LM.dist(a, b) * this.view.s > 8;
      if (tool === 'text') { this.cursor = null; this.host.create('text', p, p); return; }
      if (!this.placing) {
        /* mouse: press, drag and release draws the whole line at once */
        if (!this.touch && d.moved && far(d.start, p)) {
          p = this.snap(p, d.start, e.shiftKey);
          this.cursor = null;
          this.host.create(tool, d.start, p);
          return;
        }
        this.placing = p;
        this.cursor = null;
        this.host.placingChanged();
        return;
      }
      p = this.snap(p, this.placing, e.shiftKey);
      if (!far(this.placing, p)) return;
      const a = this.placing;
      this.placing = null;
      this.cursor = null;
      this.host.create(tool, a, p);
    }

    cancelPlacing() {
      const had = !!this.placing;
      this.placing = null;
      this.cursor = null;
      if (had) this.host.placingChanged();
      this.render();
    }

    /* ----- drawing ----- */
    render() {
      if (this.frame) return;
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.paint();
      });
    }

    scene(ctx, env, scale) {
      const d = this.doc;
      const { W, H } = env;
      ctx.fillStyle = d.matte;
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.clip();
      const small = this.preview && scale * Math.max(d.width, d.height) <= PREVIEW_SIDE;
      ctx.imageSmoothingQuality = 'high';
      LM.drawPhoto(ctx, d, small ? this.preview : null);
      LM.drawItems(ctx, d.items, env);
      const tool = this.host.tool;
      if (tool && tool !== 'text' && this.placing && this.cursor) {
        ctx.globalAlpha = 0.9;
        LM.drawItem(ctx, LM.createItem(tool, this.placing, this.cursor, this.host.style), env);
      }
      ctx.restore();
    }

    paint() {
      const { ctx, dpr } = this;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      if (!this.doc || !this.cw) return;
      const env = this.host.env();
      const { s, x, y } = this.view;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.save();
      ctx.shadowColor = 'rgba(22,33,58,.18)';
      ctx.shadowBlur = 28 * dpr;
      ctx.shadowOffsetY = 8 * dpr;
      ctx.fillStyle = this.doc.matte;
      ctx.fillRect(x, y, env.W * s, env.H * s);
      ctx.restore();

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      this.scene(ctx, env, s * dpr);
      ctx.restore();

      this.rulers(env);
      this.overlay(env);
      this.loupe(env);
      this.host.zoomChanged(s);
    }

    /* the photo's own size, drawn as dimension lines around it */
    rulers(env) {
      const { ctx } = this;
      const { s, x, y } = this.view;
      const w = env.W * s;
      const h = env.H * s;
      const off = this.cw < 600 ? 13 : 20;
      ctx.save();
      ctx.strokeStyle = '#97A1B5';
      ctx.fillStyle = '#5A6478';
      ctx.lineWidth = 1;
      ctx.font = "500 11px 'LM Onest', sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const run = (length, text) => {
        const tw = ctx.measureText(text).width + 14;
        ctx.beginPath();
        if (length > tw + 20) {
          ctx.moveTo(0, 0); ctx.lineTo((length - tw) / 2, 0);
          ctx.moveTo((length + tw) / 2, 0); ctx.lineTo(length, 0);
        }
        ctx.moveTo(0.5, -5); ctx.lineTo(0.5, 5);
        ctx.moveTo(length - 0.5, -5); ctx.lineTo(length - 0.5, 5);
        ctx.stroke();
        ctx.fillText(text, length / 2, 0.5);
      };
      if (y + h + off + 7 < this.ch && w > 70) {
        ctx.save();
        ctx.translate(x, y + h + off);
        run(w, `${env.W} px`);
        ctx.restore();
      }
      if (x - off - 7 > 0 && h > 70) {
        ctx.save();
        ctx.translate(x - off, y + h);
        ctx.rotate(-Math.PI / 2);
        run(h, `${env.H} px`);
        ctx.restore();
      }
      ctx.restore();
    }

    knob(p, r) {
      const { ctx } = this;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = BLUE;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = BLUE;
      ctx.fill();
    }

    overlay(env) {
      const { ctx } = this;
      const sel = this.host.selectedItem();
      const r = this.touch ? 11 : 7.5;
      if (sel) {
        const box = LM.labelBox(sel, env);
        if (box) {
          const c = this.toScreen({ x: box.cx, y: box.cy });
          const w = box.w * this.view.s + 8;
          const h = box.h * this.view.s + 8;
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(box.angle);
          ctx.setLineDash([5, 4]);
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(255,255,255,.9)';
          ctx.strokeRect(-w / 2, -h / 2, w, h);
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = BLUE;
          ctx.strokeRect(-w / 2, -h / 2, w, h);
          ctx.restore();
        }
        LM.handlesOf(sel).forEach((h) => this.knob(this.toScreen(h), r));
      }
      if (this.host.tool && this.placing) this.knob(this.toScreen(this.placing), r);
      if (this.host.tool && this.cursor) {
        const p = this.toScreen(this.cursor);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p.x - 11, p.y); ctx.lineTo(p.x - 3, p.y);
        ctx.moveTo(p.x + 3, p.y); ctx.lineTo(p.x + 11, p.y);
        ctx.moveTo(p.x, p.y - 11); ctx.lineTo(p.x, p.y - 3);
        ctx.moveTo(p.x, p.y + 3); ctx.lineTo(p.x, p.y + 11);
        ctx.lineWidth = 3.5; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
        ctx.lineWidth = 1.5; ctx.strokeStyle = BLUE; ctx.stroke();
        ctx.restore();
      }
    }

    /* a finger hides the exact spot, so show it magnified above */
    loupe(env) {
      const d = this.drag;
      if (!this.touch || !d || (d.kind !== 'aim' && d.kind !== 'handle')) return;
      const point = d.kind === 'aim' ? this.cursor : d.item[d.key];
      if (!point) return;
      const { ctx, dpr } = this;
      const R = 58;
      const at = this.toScreen(point);
      let cx = LM.clamp(at.x, R + 6, this.cw - R - 6);
      let cy = at.y - R - 56;
      const top = this.host.tool ? 72 : 6; // stay clear of the hint bar
      if (cy < R + top) {
        cy = LM.clamp(at.y, R + top, this.ch - R - 6);
        cx = at.x < this.cw / 2 ? at.x + R + 56 : at.x - R - 56;
      }
      const m = Math.max(this.view.s * 2.5, 0.6);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = '#E9EDF3';
      ctx.fill();
      ctx.clip();
      ctx.translate(cx, cy);
      ctx.scale(m, m);
      ctx.translate(-point.x, -point.y);
      this.scene(ctx, env, m * dpr);
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(22,33,58,.35)';
      ctx.shadowBlur = 16 * dpr;
      ctx.stroke();
      ctx.shadowColor = 'transparent';
      ctx.beginPath();
      ctx.moveTo(cx - 16, cy); ctx.lineTo(cx - 4, cy);
      ctx.moveTo(cx + 4, cy); ctx.lineTo(cx + 16, cy);
      ctx.moveTo(cx, cy - 16); ctx.lineTo(cx, cy - 4);
      ctx.moveTo(cx, cy + 4); ctx.lineTo(cx, cy + 16);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = BLUE;
      ctx.stroke();
      ctx.restore();
    }
  }

  LM.Stage = Stage;
})();
