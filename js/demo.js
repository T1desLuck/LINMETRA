/* Linmetra: the example room on the start page. Its drawing is our own, made for this site. */
(function () {
  'use strict';
  const LM = window.LM;
  const W = 1200;
  const H = 900;

  const SCENE = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">
<defs>
<linearGradient id="w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EEEAE2"/><stop offset="1" stop-color="#DDD7CB"/></linearGradient>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A9D4F2"/><stop offset="1" stop-color="#E4F3FB"/></linearGradient>
<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B89268"/><stop offset="1" stop-color="#D2B28A"/></linearGradient>
<linearGradient id="d" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4F7C78"/><stop offset="1" stop-color="#5F908B"/></linearGradient>
</defs>
<rect width="1200" height="900" fill="url(#w)"/>
<rect y="730" width="1200" height="170" fill="url(#f)"/>
<path d="M0 772H1200M0 826H1200M170 730L90 900M420 730L385 900M700 730L715 900M960 730L1030 900" stroke="#A27F58" stroke-width="2" fill="none" opacity=".55"/>
<rect y="712" width="1200" height="20" fill="#FBFAF7"/>
<rect x="130" y="180" width="460" height="340" fill="#FFFFFF"/>
<rect x="148" y="198" width="424" height="304" fill="url(#sky)"/>
<path d="M148 430C210 385 262 418 300 436C350 372 436 388 470 430C510 408 548 414 572 428V502H148Z" fill="#8DBB8A"/>
<path d="M148 468C240 442 330 476 420 462C490 452 540 470 572 462V502H148Z" fill="#6FA478"/>
<rect x="353" y="198" width="14" height="304" fill="#FFFFFF"/>
<path d="M178 372L262 228M205 390L296 236" stroke="#FFFFFF" stroke-width="10" opacity=".45"/>
<rect x="112" y="520" width="496" height="22" rx="4" fill="#FFFFFF"/>
<rect x="112" y="542" width="496" height="7" fill="#C9C2B4"/>
<rect x="472" y="478" width="44" height="42" rx="6" fill="#D97F4E"/>
<path d="M494 478C470 452 474 430 480 424C496 436 500 456 494 478C498 448 518 436 526 440C524 462 510 474 494 478Z" fill="#4E8A5E"/>
<rect x="766" y="156" width="298" height="574" fill="#FBFAF7"/>
<rect x="780" y="170" width="270" height="560" fill="url(#d)"/>
<rect x="812" y="206" width="206" height="220" rx="4" fill="none" stroke="#3F6764" stroke-width="7"/>
<rect x="812" y="462" width="206" height="232" rx="4" fill="none" stroke="#3F6764" stroke-width="7"/>
<circle cx="1012" cy="446" r="12" fill="#E8B84B"/>
<path d="M666 0V150" stroke="#4A5266" stroke-width="4"/>
<path d="M614 210C614 134 718 134 718 210Z" fill="#2F3A52"/>
<ellipse cx="666" cy="212" rx="30" ry="9" fill="#FFE7A6"/>
<rect x="232" y="650" width="260" height="30" rx="10" fill="#8E99AE"/>
<path d="M254 680L244 745M470 680L480 745" stroke="#5B4632" stroke-width="12" stroke-linecap="round"/>
</svg>`;

  function sceneImage() {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(new Blob([SCENE], { type: 'image/svg+xml' }));
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('scene')); };
      img.src = url;
    });
  }

  function sampleItems(scale) {
    const style = LM.clone(LM.DEFAULT_STYLE);
    const make = (a, b, value, extra) => {
      const it = LM.createItem('dim', { x: a[0] * scale, y: a[1] * scale }, { x: b[0] * scale, y: b[1] * scale }, style);
      it.label.value = value;
      it.label.size = 38;
      it.line.width = 4.5;
      Object.assign(it.line, extra || {});
      return it;
    };
    return [
      make([130, 596], [590, 596], '140', { color: '#2563EB' }),
      make([780, 128], [1050, 128], '90'),
      make([1112, 170], [1112, 730], '210')
    ];
  }

  /* The example as a real photo, ready to be opened in the editor. */
  async function sampleBlob() {
    const img = await sceneImage();
    const c = document.createElement('canvas');
    c.width = W * 2;
    c.height = H * 2;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise((r) => c.toBlob(r, 'image/png'));
  }

  function startDemo(canvas) {
    const ctx = canvas.getContext('2d');
    const items = sampleItems(1);
    let image = null;
    let drag = null;
    let width = 0;

    const env = () => ({ W, H, k: LM.autoK(W, H), units: LM.units() });

    function paint() {
      if (!width || !image) return;
      const s = canvas.width / W;
      ctx.setTransform(s, 0, 0, s, 0, 0);
      ctx.drawImage(image, 0, 0, W, H);
      const e = env();
      LM.drawItems(ctx, items, e);
      items.forEach((it) => LM.handlesOf(it).forEach((h) => {
        ctx.beginPath();
        ctx.arc(h.x, h.y, 9 / (width / W), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,.28)';
        ctx.fill();
        ctx.lineWidth = 2 / (width / W);
        ctx.strokeStyle = it.line.color;
        ctx.stroke();
      }));
    }

    function size() {
      width = canvas.clientWidth;
      if (!width) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round((width * dpr * H) / W);
      paint();
    }

    const point = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };
    const find = (p) => {
      let best = null;
      items.forEach((it) => LM.handlesOf(it).forEach((h) => {
        const d = LM.dist(h, p) * (width / W);
        if (d < 28 && (!best || d < best.d)) best = { d, it, key: h.key };
      }));
      return best;
    };

    canvas.addEventListener('pointerdown', (e) => {
      drag = find(point(e));
      if (!drag) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = point(e);
      if (!drag) { canvas.style.cursor = find(p) ? 'grab' : 'default'; return; }
      drag.it[drag.key] = { x: LM.clamp(p.x, 6, W - 6), y: LM.clamp(p.y, 6, H - 6) };
      canvas.style.cursor = 'grabbing';
      paint();
    });
    const end = () => { drag = null; };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    /* let the page scroll everywhere except on the line ends */
    canvas.addEventListener('touchstart', (e) => {
      const q = e.touches[0];
      if (find(point(q))) e.preventDefault();
    }, { passive: false });

    new ResizeObserver(size).observe(canvas);
    document.addEventListener('lm:lang', paint);
    sceneImage().then((img) => {
      image = img;
      size();
      LM.loadFonts(items, env()).then(paint);
    });
    if (document.fonts) document.fonts.addEventListener('loadingdone', paint);
  }

  Object.assign(LM, { startDemo, sampleBlob, sampleItems });
})();
