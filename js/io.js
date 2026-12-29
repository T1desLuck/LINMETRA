/* Linmetra: opening photos, saving JPG and project files, autosave.
   Everything happens on the device; nothing is sent anywhere. */
(function () {
  'use strict';
  const LM = window.LM;

  /* ---------- Libraries loaded only when a file needs them ---------- */
  const scripts = {};
  function loadScript(src) {
    if (!scripts[src]) {
      scripts[src] = new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.src = src;
        el.onload = resolve;
        el.onerror = () => { delete scripts[src]; el.remove(); reject(new Error('load ' + src)); };
        document.head.appendChild(el);
      });
    }
    return scripts[src];
  }

  /* ---------- Format detection by content, not only by extension ---------- */
  async function sniff(blob) {
    const h = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
    const ascii = (from, len) => String.fromCharCode(...h.subarray(from, from + len));
    if (h[0] === 0xff && h[1] === 0xd8) return 'jpeg';
    if (h[0] === 0x89 && ascii(1, 3) === 'PNG') return 'png';
    if (ascii(0, 3) === 'GIF') return 'gif';
    if (ascii(0, 2) === 'BM') return 'bmp';
    if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return 'webp';
    if ((ascii(0, 2) === 'II' && h[2] === 42) || (ascii(0, 2) === 'MM' && h[3] === 42)) return 'tiff';
    if (ascii(4, 4) === 'ftyp') {
      const brand = ascii(8, 4);
      if (/^avi[fs]$/.test(brand)) return 'avif';
      if (/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(brand)) return 'heic';
    }
    return 'other';
  }

  function viaImageElement(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        if (!img.naturalWidth || !img.naturalHeight) { URL.revokeObjectURL(url); reject(new Error('empty')); return; }
        resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) });
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
      img.src = url;
    });
  }

  const fromBitmap = (bm) => ({ source: bm, width: bm.width, height: bm.height, release: () => bm.close && bm.close() });

  /* iPhone photos are usually Display P3. The decoder returns raw values, so tag them
     correctly and let the browser convert, otherwise colours look faded. */
  async function isDisplayP3(blob) {
    const head = new Uint8Array(await blob.slice(0, 1 << 18).arrayBuffer());
    let text = '';
    for (let i = 0; i < head.length; i += 8192) text += String.fromCharCode(...head.subarray(i, i + 8192));
    return text.includes('Display P3') || text.includes('Display P3'.split('').join('\0'));
  }

  async function asDisplayP3(bitmap) {
    try {
      const c = document.createElement('canvas');
      c.width = bitmap.width;
      c.height = bitmap.height;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(bitmap, 0, 0);
      const raw = x.getImageData(0, 0, c.width, c.height);
      const tagged = new ImageData(raw.data, c.width, c.height, { colorSpace: 'display-p3' });
      const out = await createImageBitmap(tagged);
      c.width = c.height = 1;
      return out;
    } catch (e) {
      return bitmap;
    }
  }

  async function viaHeic(blob) {
    await loadScript('vendor/heic-to.js');
    let bitmap = await window.HeicToLib.heicTo({ blob, type: 'bitmap' });
    if (await isDisplayP3(blob)) bitmap = await asDisplayP3(bitmap);
    return fromBitmap(bitmap);
  }

  async function viaTiff(blob) {
    await loadScript('vendor/pako-inflate.min.js');
    await loadScript('vendor/utif.js');
    const buf = await blob.arrayBuffer();
    const pages = window.UTIF.decode(buf).filter((p) => p.t256 && p.t257);
    if (!pages.length) throw new Error('tiff');
    pages.sort((p, q) => q.t256[0] * q.t257[0] - p.t256[0] * p.t257[0]);
    const page = pages[0];
    window.UTIF.decodeImage(buf, page);
    const rgba = window.UTIF.toRGBA8(page);
    const data = new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.length), page.width, page.height);
    let bitmap = await createImageBitmap(data);
    const o = page.t274 ? page.t274[0] : 1;
    if (o > 1 && o <= 8) {
      const w = page.width;
      const h = page.height;
      const c = document.createElement('canvas');
      c.width = o >= 5 ? h : w;
      c.height = o >= 5 ? w : h;
      const x = c.getContext('2d');
      const m = { 2: [-1, 0, 0, 1, w, 0], 3: [-1, 0, 0, -1, w, h], 4: [1, 0, 0, -1, 0, h], 5: [0, 1, 1, 0, 0, 0],
        6: [0, 1, -1, 0, h, 0], 7: [0, -1, -1, 0, h, w], 8: [0, -1, 1, 0, 0, w] }[o];
      x.setTransform(...m);
      x.drawImage(bitmap, 0, 0);
      bitmap.close();
      bitmap = await createImageBitmap(c);
    }
    return fromBitmap(bitmap);
  }

  function hasTransparency(image) {
    const k = Math.min(1, 1024 / Math.max(image.width, image.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(image.width * k));
    c.height = Math.max(1, Math.round(image.height * k));
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(image.source, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
    return false;
  }

  /* Returns { source, width, height, hasAlpha, release }. Resolution is never reduced. */
  async function decodeImage(blob) {
    const kind = await sniff(blob);
    let image;
    if (kind === 'tiff') {
      image = await viaImageElement(blob).catch(() => viaTiff(blob));
    } else if (kind === 'heic') {
      /* Safari opens HEIC by itself; other browsers use the bundled decoder */
      image = await viaImageElement(blob).catch(() => viaHeic(blob));
    } else if (kind === 'gif') {
      image = fromBitmap(await createImageBitmap(blob)); // first frame
    } else {
      image = await viaImageElement(blob);
    }
    image.hasAlpha = kind !== 'jpeg' && kind !== 'heic' && hasTransparency(image);
    return image;
  }

  /* ---------- Export ---------- */
  const nextFrame = () => new Promise((r) => setTimeout(r, 0));

  function paint(ctx, doc, env) {
    const { W, H } = env;
    ctx.fillStyle = doc.matte;
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingQuality = 'high';
    LM.drawPhoto(ctx, doc);
    LM.drawItems(ctx, doc.items, env);
  }

  async function viaCanvas(doc, env) {
    const c = document.createElement('canvas');
    c.width = env.W;
    c.height = env.H;
    try {
      const ctx = c.getContext('2d');
      if (!ctx || c.width !== env.W || c.height !== env.H) return null;
      paint(ctx, doc, env);
      /* a canvas above the device limit stays silently blank */
      if (ctx.getImageData(env.W - 1, env.H - 1, 1, 1).data[3] !== 255) return null;
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 1));
      return blob && blob.type === 'image/jpeg' && blob.size > 200 ? blob : null;
    } catch (e) {
      return null;
    } finally {
      c.width = c.height = 1;
    }
  }

  async function viaStrips(doc, env) {
    const { W, H } = env;
    if (W > 65535 || H > 65535) throw new Error('too large');
    const stripH = Math.max(8, Math.min(512, Math.floor(4e6 / W / 8) * 8));
    const enc = new LM.JpegStripEncoder(W, H, 98);
    const c = document.createElement('canvas');
    c.width = W;
    c.height = stripH;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    for (let y = 0; y < H; y += stripH) {
      const rows = Math.min(stripH, H - y);
      ctx.setTransform(1, 0, 0, 1, 0, -y);
      paint(ctx, doc, env);
      const data = ctx.getImageData(0, 0, W, rows).data;
      if (data[data.length - 1] !== 255) throw new Error('canvas');
      enc.strip(data, rows);
      await nextFrame();
    }
    c.width = c.height = 1;
    return enc.finish();
  }

  async function exportJpeg(doc, env) {
    await LM.loadFonts(doc.items, env);
    const small = env.W <= 16384 && env.H <= 16384;
    return (small && (await viaCanvas(doc, env))) || viaStrips(doc, env);
  }

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  const safeName = (s) => (s || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 60);

  /* ---------- Project files ---------- */
  const toDataURL = (blob) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

  async function projectBlob(doc) {
    const data = await toDataURL(doc.blob);
    const json = JSON.stringify({
      app: 'linmetra', version: 1, name: doc.name, rotation: doc.rotation, matte: doc.matte, items: doc.items,
      image: { type: doc.blob.type, data: data.slice(data.indexOf(',') + 1) }
    });
    return new Blob([json], { type: 'application/json' });
  }

  /* A project file may come from anywhere, so every field is checked and rebuilt. */
  function cleanItems(list) {
    if (!Array.isArray(list)) return [];
    const num = (v, d, lo, hi) => (Number.isFinite(v) ? LM.clamp(v, lo, hi) : d);
    const pick = (v, set, d) => (set.includes(v) ? v : d);
    const color = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d);
    const autoColor = (v) => color(v, 'auto');
    const point = (p) => ({ x: num(p && p.x, 0, -1e6, 1e6), y: num(p && p.y, 0, -1e6, 1e6) });
    const caps = ['none', 'arrow', 'tick', 'dot'];
    return list.filter((it) => it && ['dim', 'arrow', 'rect', 'ellipse', 'text'].includes(it.type)).map((it) => {
      const L = it.line || {};
      const l = it.label || {};
      return {
        id: LM.uid(),
        type: it.type,
        a: point(it.a),
        b: point(it.b),
        shift: point(it.shift),
        auto: it.auto !== false,
        line: {
          color: color(L.color, LM.COLORS[0]), width: num(L.width, 4, 0.5, 2000), opacity: num(L.opacity, 1, 0.05, 1),
          round: L.round !== false, dashed: !!L.dashed,
          capStart: pick(L.capStart, caps, 'none'), capEnd: pick(L.capEnd, caps, 'none')
        },
        label: {
          mode: pick(l.mode, ['size', 'text'], 'size'), value: String(l.value || '').slice(0, 24),
          unit: pick(l.unit, LM.UNITS, 'cm'), text: String(l.text || '').slice(0, 500),
          color: autoColor(l.color), size: num(l.size, 28, 4, 5000), bold: l.bold !== false,
          font: pick(l.font, Object.keys(LM.FONTS), 'onest'), along: !!l.along,
          place: pick(l.place, ['above', 'center', 'below', 'start'], 'center'),
          bg: !!l.bg, bgColor: autoColor(l.bgColor), bgOpacity: num(l.bgOpacity, 1, 0, 1),
          halo: !!l.halo, haloColor: autoColor(l.haloColor)
        }
      };
    });
  }

  async function readProject(file) {
    const p = JSON.parse(await file.text());
    if (!p || p.app !== 'linmetra' || !p.image || typeof p.image.data !== 'string') throw new Error('project');
    const bin = atob(p.image.data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const type = /^image\/[a-z0-9.+-]+$/i.test(p.image.type) ? p.image.type : '';
    return {
      blob: new Blob([bytes], { type }),
      name: String(p.name || ''),
      rotation: [0, 1, 2, 3].includes(p.rotation) ? p.rotation : 0,
      matte: /^#[0-9a-f]{6}$/i.test(p.matte) ? p.matte : '#FFFFFF',
      items: cleanItems(p.items)
    };
  }

  /* ---------- Autosave (IndexedDB) ---------- */
  let dbPromise;
  function db() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open('linmetra', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('work');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  }
  async function tx(mode, fn) {
    try {
      const d = await db();
      return await new Promise((resolve, reject) => {
        const t = d.transaction('work', mode);
        const req = fn(t.objectStore('work'));
        t.oncomplete = () => resolve(req && req.result);
        t.onerror = t.onabort = () => reject(t.error);
      });
    } catch (e) {
      return undefined; // private mode or no space: the editor works without autosave
    }
  }
  const autosave = {
    image: (blob) => tx('readwrite', (s) => s.put(blob, 'image')),
    meta: (meta) => tx('readwrite', (s) => s.put(meta, 'meta')),
    async read() {
      const meta = await tx('readonly', (s) => s.get('meta'));
      const blob = await tx('readonly', (s) => s.get('image'));
      return meta && blob ? { ...meta, blob, items: cleanItems(meta.items) } : null;
    },
    clear: () => tx('readwrite', (s) => s.clear())
  };

  const prefs = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem('lm.' + key);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem('lm.' + key, JSON.stringify(value)); } catch (e) { /* not available */ }
    }
  };

  Object.assign(LM, { sniff, decodeImage, exportJpeg, viaStrips, download, safeName, projectBlob, readProject, autosave, prefs });
})();
