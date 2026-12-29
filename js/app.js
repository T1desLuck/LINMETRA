/* Linmetra: application state, history and wiring of the interface. */
(function () {
  'use strict';
  const LM = window.LM;
  const t = (k, v) => LM.t(k, v);
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => [...document.querySelectorAll(sel)];
  const narrow = matchMedia('(max-width: 819px) and (min-height: 521px), (max-width: 599px)');

  const stored = LM.prefs.get('style', null);
  const state = {
    doc: null,
    selected: null,
    isNew: false,
    tool: null,
    style: stored ? mergeStyle(stored) : LM.clone(LM.DEFAULT_STYLE),
    history: [],
    at: -1,
    clip: null,
    saved: true
  };

  function mergeStyle(s) {
    const base = LM.clone(LM.DEFAULT_STYLE);
    Object.assign(base, { auto: s.auto !== false, unit: LM.UNITS.includes(s.unit) ? s.unit : base.unit, mode: s.mode === 'text' ? 'text' : 'size' });
    Object.assign(base.line, s.line);
    Object.assign(base.label, s.label);
    for (const k in base.types) Object.assign(base.types[k], s.types && s.types[k]);
    return base;
  }
  let styleTimer;
  function saveStyle(item) {
    LM.rememberStyle(state.style, item);
    clearTimeout(styleTimer);
    styleTimer = setTimeout(() => LM.prefs.set('style', state.style), 250);
  }

  function env() {
    const { W, H } = LM.rotatedSize(state.doc);
    const sel = state.selected && item(state.selected);
    return {
      W, H,
      k: LM.autoK(W, H),
      units: LM.units(),
      textPlaceholder: sel && sel.type === 'text' ? t('text') : ''
    };
  }
  /* export and file names must never contain the on-screen placeholder */
  const cleanEnv = () => ({ ...env(), textPlaceholder: '' });

  const item = (id) => state.doc && state.doc.items.find((i) => i.id === id);
  const selectedItem = () => (state.selected ? item(state.selected) || null : null);

  /* ---------- Interface pieces ---------- */
  const stage = new LM.Stage($('#stageBox'), $('#stage'), {
    get doc() { return state.doc; },
    get tool() { return state.tool; },
    get style() { return state.style; },
    env,
    selectedItem,
    select,
    create,
    commit,
    placingChanged: updateHint,
    zoomChanged(s) {
      const text = `${Math.round(s * 100)}%`;
      const node = $('#zoomFit');
      if (node.textContent !== text) node.textContent = text;
    }
  });

  const panel = new LM.Panel($('#inspector'), {
    env,
    item,
    live() {
      const it = selectedItem();
      if (!it) return;
      saveStyle(it);
      LM.loadFonts([it], env()).then(() => stage.render());
      stage.render();
    },
    commit() {
      const it = selectedItem();
      if (it) { saveStyle(it); LM.loadFonts([it], env()).then(() => stage.render()); }
      commit();
      stage.render();
    },
    done: () => select(null),
    cancel() {
      if (!selectedItem()) return;
      state.doc.items = state.doc.items.filter((i) => i.id !== state.selected);
      state.isNew = false;
      state.selected = null;
      refresh();
    },
    remove() {
      state.doc.items = state.doc.items.filter((i) => i.id !== state.selected);
      state.selected = null;
      state.isNew = false;
      commit();
      refresh();
    },
    duplicate,
    select,
    isTouch: () => matchMedia('(pointer: coarse)').matches,
    setAuto(it, on) {
      if (it.auto === on) return;
      const k = env().k;
      const f = on ? 1 / k : k;
      it.line.width = Math.max(0.5, Math.round(it.line.width * f * 2) / 2);
      it.label.size = Math.max(4, Math.round(it.label.size * f));
      it.auto = on;
      saveStyle(it);
      /* the remembered numbers are in the new units now */
    },
    copyStyle() {
      const it = selectedItem();
      const { mode, value, unit, text, place, ...label } = it.label;
      state.clip = LM.clone({ type: it.type, auto: it.auto, line: it.line, label });
      toast(t('copied'));
    },
    hasClip: () => !!state.clip,
    pasteStyle() {
      const it = selectedItem();
      if (!it || !state.clip) return;
      applyStyle(it, state.clip);
      saveStyle(it);
      commit();
      stage.render();
      toast(t('pasted'));
    },
    styleAll() {
      const src = selectedItem();
      if (!src) return;
      const { mode, value, unit, text, place, ...label } = src.label;
      const clip = LM.clone({ type: src.type, auto: src.auto, line: src.line, label });
      state.doc.items.forEach((it) => applyStyle(it, clip));
      commit();
      stage.render();
      toast(t('appliedAll'));
    }
  });

  function applyStyle(it, clip) {
    const { capStart, capEnd, ...line } = clip.line;
    it.auto = clip.auto;
    Object.assign(it.line, line);
    if (it.type === clip.type) Object.assign(it.line, { capStart, capEnd });
    Object.assign(it.label, LM.clone(clip.label));
  }

  /* ---------- History and autosave ---------- */
  const snapshot = () => JSON.stringify({ rotation: state.doc.rotation, matte: state.doc.matte, items: state.doc.items });

  function commit() {
    if (!state.doc || state.isNew) return; // a new markup enters history once it is confirmed
    const snap = snapshot();
    if (snap === state.history[state.at]) return;
    state.history.length = state.at + 1;
    state.history.push(snap);
    if (state.history.length > 200) state.history.shift();
    state.at = state.history.length - 1;
    state.saved = false;
    updateButtons();
    saveSoon();
  }

  let saveTimer;
  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 400);
  }
  function saveNow() {
    clearTimeout(saveTimer);
    const d = state.doc;
    if (!d || d.sample) return; // the example never replaces your saved work
    LM.autosave.meta({ name: d.name, rotation: d.rotation, matte: d.matte, items: LM.clone(d.items), savedAt: Date.now() });
  }

  function travel(step) {
    if (!state.doc) return;
    finishNew();
    stage.cancelPlacing();
    const to = state.at + step;
    if (to < 0 || to >= state.history.length) return;
    state.at = to;
    const snap = JSON.parse(state.history[to]);
    const turned = snap.rotation !== state.doc.rotation;
    Object.assign(state.doc, snap);
    if (!selectedItem()) state.selected = null;
    state.saved = false;
    if (turned) stage.fit();
    refresh();
    saveSoon();
  }

  /* ---------- Selection and creation ---------- */
  function finishNew() {
    if (!state.isNew) return;
    state.isNew = false;
    const it = selectedItem();
    if (it) saveStyle(it);
    dropEmptyNote();
    commit();
  }
  function dropEmptyNote() {
    const it = selectedItem();
    if (it && it.type === 'text' && !it.label.text.trim()) {
      state.doc.items = state.doc.items.filter((i) => i !== it);
      state.selected = null;
    }
  }

  function select(id) {
    if (!state.doc) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (id !== state.selected) {
      if (state.isNew) finishNew();
      else { dropEmptyNote(); commit(); }
    } else if (state.isNew) finishNew();
    else commit();
    state.selected = id && item(id) ? id : null;
    refresh();
  }

  function create(type, a, b) {
    if (state.selected) select(null);
    const it = LM.createItem(type, a, b, state.style);
    state.doc.items.push(it);
    state.selected = it.id;
    state.isNew = true;
    setTool(null);
    refresh();
    LM.loadFonts([it], env()).then(() => stage.render());
    if (!matchMedia('(pointer: coarse)').matches) panel.focusInput();
  }

  function duplicate() {
    finishNew();
    const src = selectedItem();
    if (!src) return;
    const copy = LM.clone(src);
    copy.id = LM.uid();
    const e = env();
    const step = Math.max(e.W, e.H) * 0.08;
    const low = Math.max(src.a.y, src.b.y) + step > e.H;
    const right = Math.max(src.a.x, src.b.x) + step > e.W;
    const move = (p) => ({ x: LM.clamp(p.x + (right ? -step : step), 0, e.W), y: LM.clamp(p.y + (low ? -step : step), 0, e.H) });
    copy.a = move(copy.a);
    copy.b = move(copy.b);
    state.doc.items.push(copy);
    state.selected = copy.id;
    commit();
    refresh();
  }

  function setTool(tool) {
    if (tool) select(null);
    stage.cancelPlacing();
    state.tool = tool;
    stage.cursor = null;
    $('#stage').style.cursor = tool ? 'crosshair' : 'default';
    $$('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tool === tool));
    updateHint();
    stage.render();
  }

  function updateHint() {
    const bar = $('#hintbar');
    bar.hidden = !state.tool;
    if (!state.tool) return;
    const touch = matchMedia('(pointer: coarse)').matches;
    let key = stage.placing ? (touch ? 'p2touch' : 'p2') : (touch ? 'p1touch' : 'p1');
    if (state.tool === 'text') key = 'pText';
    $('#hintText').textContent = t(key);
  }

  function updateButtons() {
    $('#btnUndo').disabled = state.at <= 0 && !state.isNew;
    $('#btnRedo').disabled = state.at >= state.history.length - 1;
  }

  /* Redraws the panel and the toolbar after the selection or the list changed. */
  function refresh() {
    if (!state.doc) return;
    const it = selectedItem();
    const box = $('#inspector');
    if (it) panel.show(it, state.isNew);
    else panel.showList(state.doc.items, cleanEnv());
    box.classList.toggle('editing', !!it);
    $('#editor').classList.toggle('sheet-open', !!it);
    const { W, H } = LM.rotatedSize(state.doc);
    $('#statusSize').textContent = `${W} × ${H} px`;
    $('#mMatte').hidden = !state.doc.hasAlpha;
    $('#matteInput').value = state.doc.matte;
    updateButtons();
    updateHint();
    stage.render();
  }

  /* ---------- Opening and closing photos ---------- */
  const paintFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

  function busy(text) {
    $('#busyText').textContent = text || '';
    $('#busy').hidden = !text;
  }

  function toast(text, opts = {}) {
    const node = document.createElement('div');
    node.className = 'toast' + (opts.error ? ' toast-error' : '');
    const span = document.createElement('span');
    span.textContent = text;
    node.append(span);
    if (opts.action) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = opts.action;
      b.addEventListener('click', () => { node.remove(); opts.run(); });
      node.append(b);
    }
    const box = $('#toasts');
    box.append(node);
    while (box.children.length > 2) box.firstChild.remove();
    setTimeout(() => node.remove(), opts.error || opts.action ? 9000 : 3200);
  }

  function ask(message, yes) {
    const dlg = $('#confirm');
    $('#confirmText').textContent = message;
    $('#confirmYes').textContent = yes;
    dlg.returnValue = '';
    dlg.showModal();
    return new Promise((resolve) => dlg.addEventListener('close', () => resolve(dlg.returnValue === 'yes'), { once: true }));
  }

  const okToReplace = async () => !state.doc || state.saved || !state.doc.items.length || ask(t('confirmReplace'), t('yesReplace'));

  function showView(name) {
    $('#start').hidden = name !== 'start';
    $('#editor').hidden = name !== 'editor';
    document.body.dataset.view = name;
  }

  async function setDocument({ blob, name, rotation = 0, matte = '#FFFFFF', items = [], sample = false }) {
    const image = await LM.decodeImage(blob);
    if (state.doc && state.doc.release) state.doc.release();
    state.doc = {
      name, blob, rotation, matte, items, sample,
      image: image.source, width: image.width, height: image.height, hasAlpha: image.hasAlpha, release: image.release
    };
    state.selected = null;
    state.isNew = false;
    state.saved = true;
    showView('editor');
    setTool(null);
    state.history = [snapshot()];
    state.at = 0;
    refresh();
    stage.measure();
    stage.setDoc();
    await LM.loadFonts(items, env());
    stage.render();
  }

  async function open(file, extra) {
    if (!file) return;
    const isProject = /\.linmetra$/i.test(file.name || '') || file.type === 'application/json';
    if (!(await okToReplace())) return;
    busy(t('loading'));
    await paintFrame();
    try {
      if (isProject) {
        await setDocument(await LM.readProject(file));
      } else {
        await setDocument({ blob: file, name: LM.safeName(file.name), ...extra });
      }
      if (!state.doc.sample) {
        await LM.autosave.clear();
        await LM.autosave.image(state.doc.blob);
        saveNow();
      }
    } catch (err) {
      console.warn(err);
      toast(isProject ? t('errProject') : t('errOpen', { name: file.name || 'image' }), { error: true });
    } finally {
      busy(null);
    }
  }

  async function openSample() {
    const blob = await LM.sampleBlob();
    const items = LM.sampleItems(2);
    await open(new File([blob], 'example.png', { type: 'image/png' }), { items, sample: true });
  }

  async function restore() {
    const data = await LM.autosave.read();
    if (!data) return;
    busy(t('loading'));
    await paintFrame();
    try {
      await setDocument(data);
      state.saved = false;
    } catch (err) {
      console.warn(err);
      toast(t('errOpen', { name: data.name || 'image' }), { error: true });
    } finally {
      busy(null);
    }
  }

  let restoreInfo = null;
  async function updateRestore() {
    const data = await LM.autosave.read();
    restoreInfo = data ? { name: data.name || 'photo', n: data.items.length } : null;
    const btn = $('#btnRestore');
    btn.hidden = !restoreInfo;
    if (restoreInfo) $('#restoreInfo').textContent = t('restoreInfo', restoreInfo);
  }

  function goHome() {
    select(null);
    setTool(null);
    saveNow();
    showView('start');
    setTimeout(updateRestore, 100);
  }

  /* ---------- Saving ---------- */
  function exportName() {
    const n = LM.prefs.get('counter', 0) + 1;
    const base = (state.doc.name || '').replace(/_?LINMETRA_(разметка|markup)_\d+( \(\d+\))?$/i, '');
    const prefix = LM.prefs.get('useName', true) && base ? `${base}_` : '';
    return { n, name: `${prefix}LINMETRA_${t('fileWord')}_${n}.jpg` };
  }

  let exporting = false;
  async function saveJpeg() {
    if (!state.doc || exporting) return;
    exporting = true;
    select(null);
    setTool(null);
    busy(t('exporting'));
    await paintFrame();
    try {
      const blob = await LM.exportJpeg(state.doc, cleanEnv());
      const { n, name } = exportName();
      LM.download(blob, name);
      LM.prefs.set('counter', n);
      state.saved = true;
      const file = new File([blob], name, { type: 'image/jpeg' });
      const canShare = matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] });
      toast(t('saved', { name }), canShare
        ? { action: t('share'), run: () => navigator.share({ files: [file] }).catch(() => {}) }
        : {});
    } catch (err) {
      console.warn(err);
      toast(t('errExport'), { error: true });
    } finally {
      busy(null);
      exporting = false;
    }
  }

  async function saveProject() {
    if (!state.doc) return;
    select(null);
    busy(t('loading'));
    await paintFrame();
    try {
      const name = `${state.doc.name || 'photo'}.linmetra`;
      LM.download(await LM.projectBlob(state.doc), name);
      state.saved = true;
      toast(t('projectSaved', { name }));
    } finally {
      busy(null);
    }
  }

  function rotate(dir) {
    if (!state.doc) return;
    finishNew();
    stage.cancelPlacing();
    const { W, H } = LM.rotatedSize(state.doc);
    LM.rotateItems(state.doc.items, W, H, dir);
    state.doc.rotation = (state.doc.rotation + (dir > 0 ? 1 : 3)) % 4;
    commit();
    stage.fit();
    refresh();
  }

  /* ---------- Menu ---------- */
  const menu = $('#menu');
  function toggleMenu(open) {
    menu.hidden = open === undefined ? !menu.hidden : !open;
    $('#btnMenu').setAttribute('aria-expanded', !menu.hidden);
  }

  async function clearAll() {
    if (!state.doc || !state.doc.items.length) return;
    select(null);
    if (!(await ask(t('confirmClear'), t('yesClear')))) return;
    state.doc.items = [];
    commit();
    refresh();
  }

  /* ---------- Events ---------- */
  const on = (sel, fn, ev = 'click') => $$(sel).forEach((n) => n.addEventListener(ev, fn));

  on('[data-open]', () => $('#fileInput').click());
  on('[data-open-project]', () => $('#projectInput').click());
  on('#btnSample', openSample);
  on('#btnRestore', restore);
  on('#btnHome', goHome);
  on('#btnUndo', () => travel(-1));
  on('#btnRedo', () => travel(1));
  on('[data-rotate]', (e) => { toggleMenu(false); rotate(Number(e.currentTarget.dataset.rotate)); });
  on('#btnDownload', saveJpeg);
  on('#btnMenu', (e) => { e.stopPropagation(); toggleMenu(); });
  on('#mSave', () => { toggleMenu(false); saveProject(); });
  on('#mClear', () => { toggleMenu(false); clearAll(); });
  on('#zoomIn', () => stage.zoomAt(1.35));
  on('#zoomOut', () => stage.zoomAt(1 / 1.35));
  on('#zoomFit', () => stage.fit());
  on('#hintCancel', () => { if (stage.placing) stage.cancelPlacing(); else setTool(null); });
  on('[data-tool]', (e) => setTool(state.tool === e.currentTarget.dataset.tool ? null : e.currentTarget.dataset.tool));
  on('[data-lang]', (e) => LM.setLang(e.currentTarget.dataset.lang));
  on('#useName', (e) => LM.prefs.set('useName', e.currentTarget.checked), 'change');
  on('#matteInput', (e) => { state.doc.matte = e.currentTarget.value.toUpperCase(); commit(); stage.render(); }, 'input');
  $('#useName').checked = LM.prefs.get('useName', true);

  ['#fileInput', '#projectInput'].forEach((sel) => {
    $(sel).addEventListener('change', (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      toggleMenu(false);
      open(file);
    });
  });

  document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) toggleMenu(false); });

  document.addEventListener('lm:lang', () => {
    if (state.doc) refresh();
    if (restoreInfo) $('#restoreInfo').textContent = t('restoreInfo', restoreInfo);
  });

  /* drag and drop anywhere */
  let depth = 0;
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  window.addEventListener('dragenter', (e) => { if (hasFiles(e)) { e.preventDefault(); depth++; $('#dropveil').hidden = false; } });
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('dragleave', (e) => { if (hasFiles(e) && --depth <= 0) { depth = 0; $('#dropveil').hidden = true; } });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0;
    $('#dropveil').hidden = true;
    open(e.dataTransfer.files[0]);
  });

  document.addEventListener('paste', (e) => {
    const file = [...((e.clipboardData && e.clipboardData.files) || [])].find((f) => f.type.startsWith('image/'));
    if (!file) return;
    e.preventDefault();
    open(file);
  });

  document.addEventListener('keydown', (e) => {
    if ($('#confirm').open) return;
    if (e.key === 'Escape') {
      if (!menu.hidden) toggleMenu(false);
      else if (stage.placing) stage.cancelPlacing();
      else if (state.tool) setTool(null);
      else if (state.selected) select(null);
      return;
    }
    if (!state.doc || $('#editor').hidden) return;
    const typing = e.target.matches('input:not([type=range]):not([type=checkbox]), textarea');
    const mod = e.ctrlKey || e.metaKey;
    const code = e.code; // works with the Russian keyboard layout too
    if (mod && code === 'KeyS') { e.preventDefault(); saveJpeg(); return; }
    if (typing) return;
    if (mod && code === 'KeyZ') { e.preventDefault(); travel(e.shiftKey ? 1 : -1); return; }
    if (mod && code === 'KeyY') { e.preventDefault(); travel(1); return; }
    if (mod && code === 'KeyD' && state.selected) { e.preventDefault(); duplicate(); return; }
    if (mod) return;
    if (e.code === 'Space' && !e.target.closest('button')) { e.preventDefault(); stage.space = true; return; }
    if (e.key === 'Enter' && state.selected && !e.target.closest('button')) { select(null); return; }
    const it = selectedItem();
    if (!it) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); panel.host.remove(); return; }
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (arrows[e.key] && !e.target.matches('input')) {
      e.preventDefault();
      const [dx, dy] = arrows[e.key].map((v) => v * (e.shiftKey ? 10 : 1));
      it.a = stage.inside({ x: it.a.x + dx, y: it.a.y + dy });
      it.b = stage.inside({ x: it.b.x + dx, y: it.b.y + dy });
      commit();
      stage.render();
    }
  });
  document.addEventListener('keyup', (e) => { if (e.code === 'Space') stage.space = false; });

  /* keeps the editor above the on-screen keyboard */
  const fitHeight = () => {
    const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    if (window.visualViewport && window.visualViewport.scale > 1.01) return;
    document.documentElement.style.setProperty('--app-h', `${Math.round(h)}px`);
  };
  fitHeight();
  window.addEventListener('resize', fitHeight);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fitHeight);
  narrow.addEventListener('change', () => stage.render());

  window.addEventListener('pagehide', () => { if (state.doc) saveNow(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && state.doc) saveNow(); });
  if (document.fonts) document.fonts.addEventListener('loadingdone', () => stage.render());

  let installEvent = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installEvent = e;
    $('#mInstall').hidden = false;
  });
  on('#mInstall', async () => {
    toggleMenu(false);
    if (!installEvent) return;
    installEvent.prompt();
    installEvent = null;
    $('#mInstall').hidden = true;
  });

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  LM.applyI18n();
  LM.startDemo($('#demoCanvas'));
  updateRestore();
  LM.app = { state, stage, open, env };
})();
