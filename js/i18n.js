/* Linmetra: interface texts, Russian and English. User labels are never translated. */
(function () {
  'use strict';
  const LM = window.LM;

  const ru = {
    title: 'Linmetra: нанести размеры на фото онлайн бесплатно',
    description: 'Бесплатный онлайн-инструмент: размерные линии, подписи и стрелки на фото. Без регистрации, фото не покидают устройство, JPG в исходном разрешении.',
    guide: 'Как пользоваться', contact: 'Написать автору',
    h1a: 'Размечай.', h1b: 'Подписывай.', h1c: 'Сохраняй.',
    lead: 'Нанесите размеры на фото онлайн: поставьте две точки, впишите число и скачайте JPG в исходном разрешении.',
    openPhoto: 'Выбрать фото',
    sample: 'Открыть пример',
    dropHint: 'Фото можно перетащить сюда или вставить из буфера: Ctrl+V.',
    formats: 'Подходят JPG, PNG, WebP, HEIC с iPhone, TIFF, AVIF, GIF и BMP.',
    openProject: 'Открыть проект',
    restore: 'Продолжить прошлую работу',
    restoreInfo: '{name}, разметок: {n}',
    demoHint: 'Потяните за концы линий',
    demoAlt: 'Пример: размеры окна и двери на рисунке комнаты',
    privacy: 'Фото обрабатываются на вашем устройстве и никуда не отправляются.',
    repo: 'Репозиторий на GitHub',
    drop: 'Отпустите, чтобы открыть',
    language: 'Язык',
    home: 'На главную',
    undo: 'Отменить', redo: 'Вернуть', rotateL: 'Повернуть влево', rotateR: 'Повернуть вправо',
    menu: 'Меню', download: 'Скачать JPG', share: 'Поделиться',
    tools: 'Инструменты',
    toolDim: 'Разметка', toolText: 'Текст', toolArrow: 'Стрелка', toolRect: 'Рамка', toolEllipse: 'Круг',
    p1: 'Нажмите на первую точку', p2: 'Теперь на вторую',
    p1touch: 'Коснитесь первой точки. Можно вести пальцем, чтобы прицелиться',
    p2touch: 'Теперь вторая точка',
    pText: 'Нажмите туда, где нужна надпись',
    cancel: 'Отмена',
    titleDim: 'Размерная линия', titleText: 'Надпись', titleArrow: 'Стрелка', titleRect: 'Рамка', titleEllipse: 'Круг',
    modeSize: 'Размер', modeText: 'Текст', mode: 'Что писать',
    value: 'Значение', valuePh: '210,5', unit: 'Единица',
    text: 'Подпись', textPh: 'Например, входная дверь',
    valueBad: 'Здесь нужно число, например 210,5. Для слов выберите «Текст».',
    u_mm: 'мм', u_cm: 'см', u_m: 'м', u_in: 'in', u_ft: 'ft',
    tabLine: 'Линия', tabLabel: 'Подпись',
    color: 'Цвет', customColor: 'Свой цвет', hex: 'HEX-код', auto: 'Авто',
    width: 'Толщина', opacity: 'Непрозрачность',
    capStart: 'Начало', capEnd: 'Конец', capNone: 'Обычное', capArrow: 'Стрелка', capTick: 'Засечка', capDot: 'Точка',
    shape: 'Форма концов', round: 'Круглая', flat: 'Обычная',
    lineStyle: 'Стиль', solid: 'Сплошная', dashed: 'Пунктир',
    textColor: 'Цвет текста', textSize: 'Размер текста', bold: 'Жирный', font: 'Шрифт',
    f_onest: 'Обычный', f_condensed: 'Узкий', f_serif: 'С засечками', f_mono: 'Моно', f_hand: 'От руки',
    place: 'Расположение', above: 'Над', center: 'По центру', below: 'Под', atStart: 'У начала',
    orient: 'Направление', horiz: 'Горизонтально', along: 'По линии',
    bg: 'Фон подписи', bgColor: 'Цвет фона', bgOpacity: 'Непрозрачность фона',
    halo: 'Обводка текста', haloColor: 'Цвет обводки',
    resetPos: 'Вернуть подпись на место',
    autoSize: 'Подстраивать размеры под фото',
    autoSizeHint: 'Линии и текст выглядят одинаково на фото любого разрешения.',
    delete: 'Удалить', duplicate: 'Копия', done: 'Готово', close: 'Закрыть',
    styleCopy: 'Копировать стиль', stylePaste: 'Вставить стиль', styleAll: 'Стиль всем',
    listTitle: 'Разметки',
    listEmpty: 'Пока пусто. Нажмите «Разметка» и поставьте две точки на фото.',
    listTip: 'Нажмите на разметку, чтобы изменить или передвинуть её.',
    noLabel: 'Без подписи',
    zoomIn: 'Приблизить', zoomOut: 'Отдалить', fit: 'Весь кадр',
    newPhoto: 'Открыть другое фото', saveProject: 'Сохранить проект',
    matte: 'Фон вместо прозрачности',
    useName: 'Имя фото в названии файла',
    clearAll: 'Удалить всю разметку',
    install: 'Установить как приложение',
    confirmReplace: 'Открыть другое фото? Разметка на текущем фото будет потеряна, если вы не сохранили проект.',
    confirmClear: 'Удалить всю разметку? Это можно вернуть кнопкой «Отменить».',
    yesReplace: 'Открыть', yesClear: 'Удалить',
    saved: 'Скачано: {name}', projectSaved: 'Проект сохранён: {name}',
    copied: 'Стиль скопирован', pasted: 'Стиль вставлен', appliedAll: 'Стиль применён ко всем разметкам',
    loading: 'Открываю фото…', exporting: 'Готовлю JPG…',
    errOpen: 'Не удалось открыть «{name}». Сохраните снимок как JPG или PNG и загрузите снова.',
    errProject: 'Это не проект Linmetra или файл повреждён.',
    errExport: 'Не удалось создать JPG: браузеру не хватило памяти для такого разрешения. Закройте другие вкладки и попробуйте ещё раз.',
    fileWord: 'разметка',
    s_window: 'Окно', s_door: 'Входная дверь'
  };

  const en = {
    title: 'Linmetra: add dimensions to photos online, free',
    description: 'Free online tool to draw dimension lines, labels and arrows on photos. No sign-up, photos stay on your device, JPG export at full resolution.',
    guide: 'How to use', contact: 'Contact the author',
    h1a: 'Mark up.', h1b: 'Label it.', h1c: 'Save it.',
    lead: 'Add dimensions to a photo online: place two points, type the number and download a JPG at the original resolution.',
    openPhoto: 'Choose a photo',
    sample: 'Open the example',
    dropHint: 'You can also drop a photo here or paste it with Ctrl+V.',
    formats: 'Works with JPG, PNG, WebP, iPhone HEIC, TIFF, AVIF, GIF and BMP.',
    openProject: 'Open a project',
    restore: 'Continue where you left off',
    restoreInfo: '{name}, markups: {n}',
    demoHint: 'Drag the ends of the lines',
    demoAlt: 'Example: window and door dimensions on a drawing of a room',
    privacy: 'Photos are processed on your device and are never uploaded.',
    repo: 'GitHub repository',
    drop: 'Drop to open',
    language: 'Language',
    home: 'Home',
    undo: 'Undo', redo: 'Redo', rotateL: 'Rotate left', rotateR: 'Rotate right',
    menu: 'Menu', download: 'Download JPG', share: 'Share',
    tools: 'Tools',
    toolDim: 'Dimension', toolText: 'Text', toolArrow: 'Arrow', toolRect: 'Box', toolEllipse: 'Circle',
    p1: 'Click the first point', p2: 'Now the second one',
    p1touch: 'Tap the first point. Slide your finger to aim',
    p2touch: 'Now the second point',
    pText: 'Click where the text should go',
    cancel: 'Cancel',
    titleDim: 'Dimension line', titleText: 'Text', titleArrow: 'Arrow', titleRect: 'Box', titleEllipse: 'Circle',
    modeSize: 'Size', modeText: 'Text', mode: 'What to write',
    value: 'Value', valuePh: '210.5', unit: 'Unit',
    text: 'Label', textPh: 'For example, front door',
    valueBad: 'Enter a number, such as 210.5. For words choose “Text”.',
    u_mm: 'mm', u_cm: 'cm', u_m: 'm', u_in: 'in', u_ft: 'ft',
    tabLine: 'Line', tabLabel: 'Label',
    color: 'Color', customColor: 'Custom color', hex: 'HEX code', auto: 'Auto',
    width: 'Width', opacity: 'Opacity',
    capStart: 'Start', capEnd: 'End', capNone: 'Plain', capArrow: 'Arrow', capTick: 'Tick', capDot: 'Dot',
    shape: 'End shape', round: 'Round', flat: 'Flat',
    lineStyle: 'Style', solid: 'Solid', dashed: 'Dashed',
    textColor: 'Text color', textSize: 'Text size', bold: 'Bold', font: 'Font',
    f_onest: 'Regular', f_condensed: 'Narrow', f_serif: 'Serif', f_mono: 'Mono', f_hand: 'Handwritten',
    place: 'Position', above: 'Above', center: 'Center', below: 'Below', atStart: 'At start',
    orient: 'Direction', horiz: 'Horizontal', along: 'Along line',
    bg: 'Label background', bgColor: 'Background color', bgOpacity: 'Background opacity',
    halo: 'Text outline', haloColor: 'Outline color',
    resetPos: 'Put the label back',
    autoSize: 'Fit sizes to the photo',
    autoSizeHint: 'Lines and text look the same on photos of any resolution.',
    delete: 'Delete', duplicate: 'Duplicate', done: 'Done', close: 'Close',
    styleCopy: 'Copy style', stylePaste: 'Paste style', styleAll: 'Style to all',
    listTitle: 'Markups',
    listEmpty: 'Nothing yet. Press “Dimension” and place two points on the photo.',
    listTip: 'Tap a markup to edit or move it.',
    noLabel: 'No label',
    zoomIn: 'Zoom in', zoomOut: 'Zoom out', fit: 'Fit photo',
    newPhoto: 'Open another photo', saveProject: 'Save project',
    matte: 'Fill for transparency',
    useName: 'Photo name in the file name',
    clearAll: 'Delete all markups',
    install: 'Install as an app',
    confirmReplace: 'Open another photo? Markups on this one will be lost unless you saved the project.',
    confirmClear: 'Delete all markups? You can bring them back with Undo.',
    yesReplace: 'Open', yesClear: 'Delete',
    saved: 'Downloaded: {name}', projectSaved: 'Project saved: {name}',
    copied: 'Style copied', pasted: 'Style pasted', appliedAll: 'Style applied to all markups',
    loading: 'Opening the photo…', exporting: 'Preparing the JPG…',
    errOpen: 'Could not open “{name}”. Save the picture as JPG or PNG and load it again.',
    errProject: 'This is not a Linmetra project, or the file is damaged.',
    errExport: 'Could not create the JPG: the browser ran out of memory at this resolution. Close other tabs and try again.',
    fileWord: 'markup',
    s_window: 'Window', s_door: 'Front door'
  };

  const dicts = { ru, en };
  const stored = LM.prefs.get('lang', null);
  const system = ((navigator.languages && navigator.languages[0]) || navigator.language || 'en').toLowerCase();
  /* links from the guide pages ask for their own language: ?lang=ru or ?lang=en */
  const asked = new URLSearchParams(location.search).get('lang');
  let lang = [asked, stored].find((l) => l === 'ru' || l === 'en') || (system.startsWith('ru') ? 'ru' : 'en');

  const t = (key, vars) => {
    let s = dicts[lang][key] ?? key;
    if (vars) for (const k in vars) s = s.replace(`{${k}}`, vars[k]);
    return s;
  };
  const units = () => Object.fromEntries(LM.UNITS.map((u) => [u, t('u_' + u)]));

  function apply(root = document) {
    document.documentElement.lang = lang;
    document.title = t('title');
    document.querySelector('meta[name="description"]').content = t('description');
    root.querySelectorAll('[data-guide]').forEach((el) => el.setAttribute('href', `${lang}/`));
    root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    root.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    root.querySelectorAll('[data-i18n-label]').forEach((el) => {
      el.setAttribute('aria-label', t(el.dataset.i18nLabel));
      el.title = t(el.dataset.i18nLabel);
    });
    root.querySelectorAll('[data-lang]').forEach((el) => el.setAttribute('aria-pressed', el.dataset.lang === lang));
  }

  function setLang(next) {
    if (!dicts[next] || next === lang) return;
    lang = next;
    LM.prefs.set('lang', next);
    apply();
    document.dispatchEvent(new CustomEvent('lm:lang'));
  }

  Object.assign(LM, { t, units, applyI18n: apply, setLang, getLang: () => lang });
})();
