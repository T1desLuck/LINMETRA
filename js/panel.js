/* Linmetra: the settings panel (a side column on wide screens, a bottom sheet on phones). */
(function () {
  'use strict';
  const LM = window.LM;
  const t = (k, v) => LM.t(k, v);

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else if (k === 'class') node.className = v;
      else if (k === 'html') node.innerHTML = v; // only for our own icon markup
      else if (k === 'style') node.style.cssText = v;
      else node.setAttribute(k, v === true ? '' : v);
    }
    children.flat().forEach((c) => c !== null && c !== undefined && c !== false && node.append(c));
    return node;
  }

  const svg = (body) => `<svg viewBox="0 0 28 14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const CAP_ICONS = {
    none: svg('<path d="M5 7h20"/>'),
    arrow: svg('<path d="M4 7h21M9 3L4 7l5 4"/>'),
    tick: svg('<path d="M5 7h20M5 2v10"/>'),
    dot: svg('<path d="M8 7h17"/><circle cx="6" cy="7" r="3" fill="currentColor"/>')
  };
  const flip = (icon) => icon.replace('<svg ', '<svg style="transform:scaleX(-1)" ');

  class Panel {
    constructor(root, host) {
      this.root = root;
      this.host = host;
      this.tab = 'line';
      this.syncers = [];
    }

    /* ----- small controls ----- */
    add(sync) { this.syncers.push(sync); }

    field(label, control, extra) {
      return el('div', { class: 'field' }, el('div', { class: 'field-head' }, el('span', {}, label), extra || null), control);
    }

    segmented(label, options, get, set, cls) {
      const box = el('div', { class: 'seg ' + (cls || ''), role: 'group', 'aria-label': label });
      options.forEach((o) => {
        const b = el('button', { type: 'button', 'data-v': o.v, title: o.title, 'aria-label': o.title,
          onclick: () => { set(o.v); this.host.commit(); this.sync(); } });
        if (o.icon) b.innerHTML = o.icon; else b.textContent = o.text;
        box.append(b);
      });
      this.add(() => {
        const cur = String(get());
        [...box.children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === cur));
      });
      return box;
    }

    swatches(label, get, set, withAuto) {
      const box = el('div', { class: 'swatches', role: 'group', 'aria-label': label });
      const pick = (v) => { set(v); this.host.commit(); this.sync(); };
      if (withAuto) box.append(el('button', { type: 'button', class: 'swatch swatch-auto', 'data-v': 'auto', onclick: () => pick('auto') }, t('auto')));
      LM.COLORS.forEach((c) => box.append(el('button', { type: 'button', class: 'swatch', 'data-v': c, title: c,
        'aria-label': `${label} ${c}`, style: `--c:${c}`, onclick: () => pick(c) })));
      const native = el('input', { type: 'color', 'aria-label': `${label}: ${t('customColor')}` });
      const hex = el('input', { type: 'text', class: 'hex', maxlength: 7, spellcheck: 'false', autocomplete: 'off',
        'aria-label': `${label}: ${t('hex')}`, placeholder: '#RRGGBB' });
      native.addEventListener('input', () => { set(native.value.toUpperCase()); this.host.live(); this.sync(); });
      native.addEventListener('change', () => this.host.commit());
      hex.addEventListener('input', () => {
        const m = /^#?([0-9a-f]{6})$/i.exec(hex.value.trim());
        if (m) { set('#' + m[1].toUpperCase()); this.host.live(); this.sync(); }
      });
      hex.addEventListener('change', () => { this.host.commit(); hex.blur(); this.sync(); });
      const custom = el('div', { class: 'custom-color' }, el('label', { class: 'swatch swatch-custom' }, native), hex);
      this.add(() => {
        const cur = String(get()).toUpperCase();
        box.querySelectorAll('.swatch').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v.toUpperCase() === cur));
        const solid = cur === 'AUTO' ? '' : cur;
        if (solid) native.value = solid.toLowerCase();
        if (document.activeElement !== hex) hex.value = solid;
      });
      return el('div', {}, box, custom);
    }

    slider(label, get, set, range, format) {
      const input = el('input', { type: 'range', 'aria-label': label });
      const out = el('output', {});
      input.addEventListener('input', () => { set(Number(input.value)); this.host.live(); this.sync(); });
      input.addEventListener('change', () => this.host.commit());
      this.add(() => {
        const [min, max, step] = range();
        const v = get();
        input.min = Math.min(min, v);
        input.max = Math.max(max, v);
        input.step = step;
        input.value = v;
        out.textContent = format(v);
        input.style.setProperty('--fill', `${((v - input.min) / (input.max - input.min)) * 100}%`);
      });
      return this.field(label, input, out);
    }

    toggle(label, get, set, hint) {
      const input = el('input', { type: 'checkbox', role: 'switch' });
      input.addEventListener('change', () => { set(input.checked); this.host.commit(); this.sync(); });
      this.add(() => { input.checked = !!get(); });
      return el('label', { class: 'switch' }, el('span', {}, label, hint ? el('small', {}, hint) : null), input);
    }

    showIf(node, test) {
      this.add(() => { node.hidden = !test(); });
      return node;
    }

    sync() { this.syncers.forEach((fn) => fn()); }

    /* ----- list of markups (wide screens, nothing selected) ----- */
    showList(items, env) {
      this.syncers = [];
      this.itemId = null;
      const titles = { dim: 'titleDim', text: 'titleText', arrow: 'titleArrow', rect: 'titleRect', ellipse: 'titleEllipse' };
      const list = el('ul', { class: 'items' }, items.map((it) => {
        const label = LM.labelString(it, env).replace(/\n/g, ' ');
        const color = it.type === 'text' ? (it.label.bgColor === 'auto' ? it.line.color : it.label.bgColor) : it.line.color;
        return el('li', {}, el('button', { type: 'button', onclick: () => this.host.select(it.id) },
          el('i', { style: `--c:${color}` }),
          el('span', {}, el('b', { class: label ? '' : 'muted' }, label || t('noLabel')), el('small', {}, t(titles[it.type])))));
      }));
      this.root.replaceChildren(
        el('div', { class: 'panel-head' }, el('h2', {}, t('listTitle')), items.length ? el('span', { class: 'count' }, String(items.length)) : null),
        el('div', { class: 'panel-body' }, items.length ? [list, el('p', { class: 'muted' }, t('listTip'))] : el('p', { class: 'muted' }, t('listEmpty')))
      );
    }

    /* ----- editor for one markup ----- */
    show(item, isNew) {
      this.syncers = [];
      this.itemId = item.id;
      const host = this.host;
      const it = () => host.item(this.itemId);
      const L = () => it().line;
      const l = () => it().label;
      const isText = item.type === 'text';
      const isShape = item.type === 'rect' || item.type === 'ellipse';
      const k = () => LM.sizeK(it(), host.env());
      const px = (v) => `${Math.max(1, Math.round(v * k()))} px`;
      const title = t({ dim: 'titleDim', text: 'titleText', arrow: 'titleArrow', rect: 'titleRect', ellipse: 'titleEllipse' }[item.type]);

      /* what to write */
      const value = el('input', { type: 'text', id: 'fValue', inputmode: 'decimal', autocomplete: 'off', maxlength: 24,
        placeholder: t('valuePh'), enterkeyhint: 'done' });
      const text = el('textarea', { id: 'fText', rows: 2, maxlength: 500, placeholder: t('textPh') });
      const warn = el('p', { class: 'warn', role: 'status' }, t('valueBad'));
      value.addEventListener('input', () => { l().value = value.value; host.live(); this.sync(); });
      value.addEventListener('change', () => host.commit());
      value.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); host.done(); } });
      text.addEventListener('input', () => { l().text = text.value; host.live(); });
      text.addEventListener('change', () => host.commit());
      text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !this.host.isTouch()) { e.preventDefault(); host.done(); } });
      this.add(() => {
        if (document.activeElement !== value) value.value = l().value;
        if (document.activeElement !== text) text.value = l().text;
      });

      const sizeMode = () => !isText && l().mode === 'size';
      const content = el('div', { class: 'content' },
        isText ? null : this.segmented(t('mode'), [{ v: 'size', text: t('modeSize') }, { v: 'text', text: t('modeText') }],
          () => l().mode, (v) => { l().mode = v; }, 'seg-wide'),
        this.showIf(el('div', { class: 'value-row' },
          el('label', { class: 'sr-only', for: 'fValue' }, t('value')), value,
          this.segmented(t('unit'), LM.UNITS.map((u) => ({ v: u, text: t('u_' + u) })), () => l().unit, (v) => { l().unit = v; }, 'seg-units')), sizeMode),
        this.showIf(warn, () => sizeMode() && !/^\s*(\d[\d\s]*([.,]\d*)?)?\s*$/.test(l().value)),
        this.showIf(el('div', {}, el('label', { class: 'sr-only', for: 'fText' }, t('text')), text), () => !sizeMode())
      );

      /* line settings */
      const capOptions = (mirror) => ['none', 'arrow', 'tick', 'dot'].map((v) => ({
        v, icon: mirror ? flip(CAP_ICONS[v]) : CAP_ICONS[v], title: t('cap' + v[0].toUpperCase() + v.slice(1))
      }));
      const linePane = el('div', { class: 'pane' },
        this.field(t('color'), this.swatches(t('color'), () => L().color, (v) => { L().color = v; })),
        this.slider(t('width'), () => L().width, (v) => { L().width = v; },
          () => (it().auto ? [1, 30, 0.5] : [1, Math.ceil(30 * host.env().k), 1]), px),
        this.slider(t('opacity'), () => Math.round(L().opacity * 100), (v) => { L().opacity = v / 100; },
          () => [10, 100, 5], (v) => `${v}%`),
        isShape ? null : this.field(t('capStart'), this.segmented(t('capStart'), capOptions(false), () => L().capStart, (v) => { L().capStart = v; })),
        isShape ? null : this.field(t('capEnd'), this.segmented(t('capEnd'), capOptions(true), () => L().capEnd, (v) => { L().capEnd = v; })),
        this.field(t('shape'), this.segmented(t('shape'), [{ v: 'true', text: t('round') }, { v: 'false', text: t('flat') }],
          () => L().round, (v) => { L().round = v === 'true'; })),
        this.field(t('lineStyle'), this.segmented(t('lineStyle'), [{ v: 'false', text: t('solid') }, { v: 'true', text: t('dashed') }],
          () => L().dashed, (v) => { L().dashed = v === 'true'; }))
      );

      /* label settings */
      const places = [{ v: 'above', text: t('above') }, { v: 'center', text: t('center') }, { v: 'below', text: t('below') }];
      if (item.type === 'arrow') places.push({ v: 'start', text: t('atStart') });
      const fonts = this.segmented(t('font'), Object.keys(LM.FONTS).map((f) => ({ v: f, text: t('f_' + f) })),
        () => l().font, (v) => { l().font = v; }, 'seg-chips');
      [...fonts.children].forEach((b) => { b.style.fontFamily = LM.FONTS[b.dataset.v]; });
      const labelPane = el('div', { class: 'pane' },
        this.field(t('textColor'), this.swatches(t('textColor'), () => l().color, (v) => { l().color = v; }, true)),
        this.slider(t('textSize'), () => l().size, (v) => { l().size = v; },
          () => (it().auto ? [8, 160, 1] : [Math.ceil(8 * host.env().k), Math.ceil(160 * host.env().k), 1]), px),
        this.toggle(t('bold'), () => l().bold, (v) => { l().bold = v; }),
        this.field(t('font'), fonts),
        isText ? null : this.field(t('place'), this.segmented(t('place'), places, () => l().place, (v) => {
          l().place = v;
          it().shift = { x: 0, y: 0 };
        }, places.length > 3 ? 'seg-chips' : '')),
        isText || isShape ? null : this.field(t('orient'), this.segmented(t('orient'), [{ v: 'false', text: t('horiz') }, { v: 'true', text: t('along') }],
          () => l().along, (v) => { l().along = v === 'true'; })),
        this.toggle(t('bg'), () => l().bg, (v) => { l().bg = v; }),
        this.showIf(el('div', { class: 'sub' },
          this.field(t('bgColor'), this.swatches(t('bgColor'), () => l().bgColor, (v) => { l().bgColor = v; }, true)),
          this.slider(t('bgOpacity'), () => Math.round(l().bgOpacity * 100), (v) => { l().bgOpacity = v / 100; },
            () => [10, 100, 5], (v) => `${v}%`)), () => l().bg),
        this.toggle(t('halo'), () => l().halo, (v) => { l().halo = v; }),
        this.showIf(el('div', { class: 'sub' },
          this.field(t('haloColor'), this.swatches(t('haloColor'), () => l().haloColor, (v) => { l().haloColor = v; }, true))), () => l().halo),
        isText ? null : this.showIf(el('button', { type: 'button', class: 'btn btn-block', onclick: () => {
          it().shift = { x: 0, y: 0 };
          host.commit();
          this.sync();
        } }, t('resetPos')), () => it().shift.x !== 0 || it().shift.y !== 0)
      );

      const tabs = isText ? null : el('div', { class: 'tabs', role: 'tablist' }, ['line', 'label'].map((name) =>
        el('button', { type: 'button', role: 'tab', 'data-tab': name, onclick: () => { this.tab = name; this.sync(); } },
          t(name === 'line' ? 'tabLine' : 'tabLabel'))));
      if (!isText) {
        this.add(() => {
          [...tabs.children].forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === this.tab));
          linePane.hidden = this.tab !== 'line';
          labelPane.hidden = this.tab !== 'label';
        });
      }

      const auto = this.toggle(t('autoSize'), () => it().auto, (v) => host.setAuto(it(), v), t('autoSizeHint'));
      const paste = el('button', { type: 'button', class: 'btn', onclick: () => { host.pasteStyle(); this.sync(); } }, t('stylePaste'));
      this.add(() => { paste.disabled = !host.hasClip(); });
      const styleRow = el('div', { class: 'style-row' },
        el('button', { type: 'button', class: 'btn', onclick: () => { host.copyStyle(); this.sync(); } }, t('styleCopy')),
        paste,
        el('button', { type: 'button', class: 'btn', onclick: () => host.styleAll() }, t('styleAll')));

      const foot = el('div', { class: 'panel-foot' },
        isNew
          ? el('button', { type: 'button', class: 'btn', id: 'pCancel', onclick: () => host.cancel() }, t('cancel'))
          : [el('button', { type: 'button', class: 'btn btn-danger', id: 'pDelete', onclick: () => host.remove() }, t('delete')),
            el('button', { type: 'button', class: 'btn', id: 'pCopy', onclick: () => host.duplicate() }, t('duplicate'))],
        el('button', { type: 'button', class: 'btn btn-primary grow', id: 'pDone', onclick: () => host.done() }, t('done')));

      const close = el('button', { type: 'button', class: 'icon-btn', 'aria-label': t('close'), title: t('close'),
        html: '<svg class="ic" aria-hidden="true"><use href="#i-close"/></svg>', onclick: () => host.done() });

      this.root.replaceChildren(
        el('div', { class: 'panel-head' }, el('h2', {}, title), close),
        el('div', { class: 'panel-body' }, content, tabs, isText ? null : linePane, labelPane, auto, styleRow),
        foot
      );
      this.sync();
    }

    focusInput() {
      const node = [...this.root.querySelectorAll('#fValue, #fText')].find((n) => n.offsetParent !== null);
      if (node) node.focus({ preventScroll: true });
    }
  }

  LM.Panel = Panel;
})();
