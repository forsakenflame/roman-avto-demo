(() => {
  'use strict';
  const CFG = window.RA_CONFIG || {};
  const I18N = window.RA_I18N || { kk: {}, dyn: {}, words: {} };
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = (n) => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ₸';
  const digits = (v) => String(v || '').replace(/\D/g, '');

  /* ---------- Сайт всегда открывается сверху ---------- */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  /* ---------- Язык ---------- */
  let lang = 'ru';
  try { if (localStorage.getItem('ra:lang') === 'kk') lang = 'kk'; } catch (e) {}
  const t = () => I18N.dyn[lang] || I18N.dyn.ru;
  const word = (v) => {
    if (lang !== 'kk') return v;
    const s = String(v || '').trim();
    const k = Object.keys(I18N.words).find((w) => s.toLowerCase().includes(w));
    return k ? s.toLowerCase().replace(k, I18N.words[k]) : s;
  };
  const applyLang = () => {
    document.documentElement.lang = lang === 'kk' ? 'kk' : 'ru';
    $$('[data-i18n]').forEach((el) => {
      if (el.dataset.ru == null) el.dataset.ru = el.textContent;
      const kk = I18N.kk[el.dataset.i18n];
      el.textContent = lang === 'kk' && kk ? kk : el.dataset.ru;
    });
    $$('[data-i18n-html]').forEach((el) => {
      if (el.dataset.ru == null) el.dataset.ru = el.innerHTML;
      const kk = I18N.kk[el.dataset.i18nHtml];
      el.innerHTML = lang === 'kk' && kk ? kk : el.dataset.ru;
    });
    $$('[data-i18n-ph]').forEach((el) => {
      if (el.dataset.ruPh == null) el.dataset.ruPh = el.getAttribute('placeholder') || '';
      const kk = I18N.kk[el.dataset.i18nPh];
      el.setAttribute('placeholder', lang === 'kk' && kk ? kk : el.dataset.ruPh);
    });
    $$('[data-i18n-aria]').forEach((el) => {
      if (el.dataset.ruAria == null) el.dataset.ruAria = el.getAttribute('aria-label') || '';
      const kk = I18N.kk[el.dataset.i18nAria];
      el.setAttribute('aria-label', lang === 'kk' && kk ? kk : el.dataset.ruAria);
    });
    $$('.lang__btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    document.title = lang === 'kk' ? 'Roman Avto — бастапқы жарнасыз көлік, Астана' : 'Roman Avto — авто без первоначального взноса в Астане';
  };
  $$('.lang__btn').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.lang === lang) return;
    lang = b.dataset.lang;
    try { localStorage.setItem('ra:lang', lang); } catch (e) {}
    applyLang();
    renderChips(); renderBrands(); renderCars(false); renderTerms(); calc(false); updateWa();
    if (modalCar) fillModal(modalCar, true);
    syncCmp(); fillPickBodies();
  }));

  /* ---------- Шапка, меню, плавная прокрутка ---------- */
  const header = $('#header');
  const nav = $('#nav');
  const burger = $('#burger');
  const onScrollHeader = () => header.classList.toggle('is-solid', window.scrollY > 10);
  const setMenu = (open) => {
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
  };
  burger.addEventListener('click', () => { setMenu(!nav.classList.contains('is-open')); if (typeof updateBar === 'function') updateBar(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  let scrollAnim = 0;
  const smoothScrollTo = (y) => {
    cancelAnimationFrame(scrollAnim);
    const from = window.scrollY;
    const dist = y - from;
    if (reduced || Math.abs(dist) < 4) { window.scrollTo(0, y); return; }
    const dur = Math.min(1600, Math.max(900, Math.abs(dist) * 0.45));
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      window.scrollTo(0, from + dist * ease(p));
      if (p < 1) scrollAnim = requestAnimationFrame(step);
    };
    scrollAnim = requestAnimationFrame(step);
  };
  ['wheel', 'touchstart', 'keydown'].forEach((ev) => window.addEventListener(ev, () => cancelAnimationFrame(scrollAnim), { passive: true }));
  const goTo = (id) => {
    const el = id === 'top' ? null : document.getElementById(id);
    const y = el ? el.getBoundingClientRect().top + window.scrollY - header.offsetHeight + 1 : 0;
    smoothScrollTo(Math.max(0, y));
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.classList.contains('wa-link')) return;
    const id = a.getAttribute('href').slice(1);
    if (!id || (id !== 'top' && !document.getElementById(id))) return;
    e.preventDefault();
    setMenu(false);
    goTo(id);
  });

  /* ---------- Появление при прокрутке ---------- */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      io.unobserve(el);
      el.classList.add('is-in');
      // после появления снимаем класс, чтобы у блока работали свои ховеры и нажатия
      if (el.classList.contains('reveal')) setTimeout(() => el.classList.remove('reveal', 'is-in'), 1000);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }) : null;
  const watch = (el) => (io ? io.observe(el) : el.classList.add('is-in'));
  $$('.reveal').forEach(watch);

  /* ---------- Таблица: разбор CSV ---------- */
  const colKey = (h) => {
    const s = String(h || '').trim().toLowerCase().replace(/ё/g, 'е');
    if (/^марк/.test(s)) return 'марка';
    if (/^модел/.test(s)) return 'модель';
    if (/^год/.test(s)) return 'год';
    if (/^пробег/.test(s)) return 'пробег';
    if (/^(стар|прежн|было)/.test(s)) return 'старая_цена';
    if (/^цен/.test(s)) return 'цена';
    if (/^кузов/.test(s)) return 'кузов';
    if (/^двиг/.test(s)) return 'двигатель';
    if (/^(короб|кпп)/.test(s)) return 'коробка';
    if (/^привод/.test(s)) return 'привод';
    if (/^цвет/.test(s)) return 'цвет';
    if (/^фото/.test(s)) return 'фото';
    if (/^статус/.test(s)) return 'статус';
    if (/^показ/.test(s)) return 'показывать';
    return s;
  };
  const parseCSV = (text) => {
    const rows = [];
    let row = [], cell = '', q = false;
    text = String(text || '').replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    const clean = rows.filter((r) => r.some((x) => x.trim() !== ''));
    if (clean.length < 2) return [];
    const head = clean[0].map(colKey);
    return clean.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
  };
  const isShown = (v) => !/^(false|нет|жоқ|no|0)$/i.test(String(v || '').trim());
  const toNum = (v) => { const n = digits(String(v || '').replace(/[.,]\d{1,2}$/, '')); return n ? Number(n) : null; };
  const bodyKey = (v) => {
    const s = String(v || '').toLowerCase();
    if (/седан|лифтбек/.test(s)) return 'sedan';
    if (/хэтч|хетч|универсал/.test(s)) return 'hatch';
    if (/мини|микро|вэн|вен/.test(s)) return 'van';
    return 'suv';
  };
  const COLORS = { бел: '#e6eaef', чёр: '#2a2f36', чер: '#2a2f36', сер: '#7f8994', сереб: '#bcc5cf', син: '#2f6fc4', голуб: '#62a6e6', красн: '#c8353a', бордов: '#7c2230', коричн: '#6b4a36', беж: '#c9b28e', зел: '#2f7a55', жёлт: '#e0b52e', желт: '#e0b52e', оранж: '#e07a2e' };
  const colorHex = (v) => {
    const s = String(v || '').toLowerCase();
    const k = Object.keys(COLORS).sort((a, b) => b.length - a.length).find((c) => s.startsWith(c));
    return k ? COLORS[k] : '#9aa6b4';
  };
  // Фото: ссылка «Поделиться» Google Диска → уменьшенная картинка; либо прямая ссылка / img/…
  const photoSrc = (v, w = 800) => {
    const s = String(v || '').trim().split(/\s+/)[0] || '';
    const m = /^https?:\/\/(?:drive|docs)\.google\.com\/.*?(?:\/d\/|[?&]id=)([\w-]{20,})/.exec(s);
    if (m) return `https://lh3.googleusercontent.com/d/${m[1]}=w${w}`;
    return /^https?:\/\/|^img\//.test(s) ? s : '';
  };
  // Фото с Диска грузим без адреса сайта (referrerpolicy): по нему Google ограничивает частые запросы.
  // Если Google всё же на секунду отказал, пробуем ещё два раза (через 0,8 и 2 с),
  // и только потом показываем рисунок машины (обычная картинка) или убираем размытый фон (gal__bg).
  window.raImgErr = (img) => {
    const n = +(img.dataset.retry || 0);
    const m = /^(https:\/\/lh3\.googleusercontent\.com\/d\/[\w-]+)=[ws](\d+)$/.exec(img.getAttribute('src') || '');
    if (m && n < 2) {
      img.dataset.retry = n + 1;
      // другой вид той же ссылки (=s вместо =w), чтобы браузер не взял неудачный ответ из памяти
      setTimeout(() => { img.src = `${m[1]}=${n ? 'w' : 's'}${+m[2] - n - 1}`; }, n ? 2000 : 800);
      return;
    }
    if (img.classList.contains('gal__bg') || !img.dataset.sil) img.remove();
    else img.replaceWith(document.createRange().createContextualFragment(img.dataset.sil));
  };
  // В ячейке «Фото» может быть несколько ссылок — через пробел, запятую или с новой строки
  const photoList = (v, w) => String(v || '').split(/[\s,;]+/).map((x) => photoSrc(x, w)).filter(Boolean);
  // Адрес машины для ссылки: «toyota-camry-2021». Латиница и цифры, остальное — дефисы.
  const TR = { а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'c',ч:'ch',ш:'sh',щ:'sh',ы:'y',э:'e',ю:'yu',я:'ya',ә:'a',ғ:'g',қ:'k',ң:'n',ө:'o',ұ:'u',ү:'u',һ:'h',і:'i' };
  const slugify = (v) => String(v || '').toLowerCase().replace(/[а-яёәғқңөұүһі]/g, (ch) => TR[ch] || '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const normalize = (rows) => rows
    .filter((r) => isShown(r['показывать']) && (r['марка'] || r['модель']) && toNum(r['цена']))
    .map((r, i) => {
      const st = String(r['статус'] || '').toLowerCase();
      return {
        id: 'c' + i,
        name: [r['марка'], r['модель']].filter(Boolean).join(' '),
        year: toNum(r['год']) || 0,
        km: toNum(r['пробег']) || 0,
        price: toNum(r['цена']),
        oldPrice: toNum(r['старая_цена']) || 0,
        body: bodyKey(r['кузов']),
        engine: r['двигатель'] || '', gear: r['коробка'] || '', drive: r['привод'] || '', color: r['цвет'] || '',
        hex: colorHex(r['цвет']),
        brand: (r['марка'] || '').trim(),
        photos: photoList(r['фото'], 800), photosBig: photoList(r['фото'], 1600),
        status: /прод|сатыл/.test(st) ? 'sold' : /брон/.test(st) ? 'hold' : 'ok',
        order: i
      };
    });

  let cars = [];
  const load = (text) => {
    if (/^\s*</.test(text || '')) return false; // вместо таблицы пришла страница (ошибка Google)
    const list = normalize(parseCSV(text));
    if (!list.length) return false; // пустую или сломанную таблицу не принимаем
    // у одинаковых машин адрес различается пробегом: …-2021-68000
    const seen = {};
    list.forEach((c) => {
      let sl = slugify(`${c.name} ${c.year}`) || c.id;
      if (seen[sl]) sl += '-' + c.km;
      while (seen[sl]) sl += 'x';
      seen[sl] = 1;
      c.slug = sl;
    });
    cars = list;
    return true;
  };
  let cached = null;
  try { cached = localStorage.getItem('ra:cars'); } catch (e) {}
  // Первый визит: таблица ещё не скачана — показываем заготовки карточек, а не чужие условные машины.
  // Запасной список из data.js — только если Google так и не ответил.
  const hasSheet = !!(CFG.sheets && CFG.sheets.cars);
  let loading = false;
  if (!(hasSheet && cached && load(cached))) {
    if (hasSheet) loading = true;
    else load((window.RA_FALLBACK || {}).cars);
  }

  /* ---------- Силуэт машины ---------- */
  const SIL = {
    sedan: { body: 'M16 120C16 106 22 99 38 96L118 90C138 72 156 60 178 57L252 55C272 55 290 66 312 86L366 90C380 92 388 100 388 112V126C388 131 385 134 380 134H340A32 32 0 0 0 276 134H124A32 32 0 0 0 60 134H22C18 134 16 131 16 126Z', glass: 'M136 90C151 77 163 69 182 67L248 66C262 66 274 73 288 86Z', pillar: 214, top: 64 },
    suv: { body: 'M14 120C12 106 14 96 26 88L44 80L118 72C134 54 150 42 178 37L322 36C344 37 360 46 374 62L388 76C392 80 393 86 393 94V120C393 124 391 126 387 126H344A36 36 0 0 0 272 126H128A36 36 0 0 0 56 126H20C16 126 14 124 14 120Z', glass: 'M130 72C144 57 158 47 181 44L318 43C336 44 348 52 358 64L364 72Z', pillar: 222, top: 44, pillar2: 300, big: 1 },
    hatch: { body: 'M16 120C16 106 22 99 38 96L112 90C132 70 150 56 174 53L280 52C300 52 318 62 344 84L368 92C380 96 386 104 386 114V126C386 131 383 134 378 134H340A32 32 0 0 0 276 134H124A32 32 0 0 0 60 134H22C18 134 16 131 16 126Z', glass: 'M130 90C146 74 159 65 178 63L272 62C287 62 299 70 316 86Z', pillar: 222, top: 60 },
    van: { body: 'M16 120C16 104 24 96 42 92L92 86C112 58 132 42 160 40L350 38C372 38 384 46 388 60L390 126C390 131 387 134 382 134H340A32 32 0 0 0 276 134H124A32 32 0 0 0 60 134H22C18 134 16 131 16 126Z', glass: 'M110 86C126 64 140 54 164 52L336 51C350 51 358 57 362 68L364 86Z', pillar: 200, top: 50 }
  };
  const silSVG = (body, hex) => {
    const s = SIL[body] || SIL.suv;
    return `<svg class="sil" viewBox="0 0 400 160" aria-hidden="true" style="--car:${hex}">
      <ellipse cx="202" cy="157" rx="188" ry="6" fill="#000" opacity=".55"/>
      <path class="sil__body" d="${s.body}"/><path class="sil__shade" d="${s.body}"/>
      <path class="sil__glass" d="${s.glass}"/>
      <path d="M${s.pillar} ${s.top}V92" stroke="var(--car)" stroke-width="6"/><path d="M${s.pillar} ${s.top}V92" stroke="#000" stroke-opacity=".15" stroke-width="6"/>
      ${s.pillar2 ? `<path d="M${s.pillar2} ${s.top}V92" stroke="var(--car)" stroke-width="7"/><path d="M${s.pillar2} ${s.top}V92" stroke="#000" stroke-opacity=".15" stroke-width="7"/>` : ''}
      <path class="sil__line" d="M40 100C140 95 280 94 384 99"/>
      <path d="M20 106c5-2 11-3 18-3" stroke="#e8f3ff" stroke-width="4" stroke-linecap="round"/>
      ${s.big ? '<use href="#wheel" x="63" y="105" width="58" height="58"/><use href="#wheel" x="279" y="105" width="58" height="58"/>' : '<use href="#wheel" x="66" y="108" width="52" height="52"/><use href="#wheel" x="282" y="108" width="52" height="52"/>'}
    </svg>`;
  };

  /* ---------- Кредит: платёж ---------- */
  const credit = Object.assign({ rate: 24, months: [12, 24, 36, 48, 60, 72, 84], defaultMonths: 60 }, CFG.credit || {});
  const monthly = (sum, months) => {
    if (sum <= 0) return 0;
    const r = credit.rate / 100 / 12;
    return r ? (sum * r) / (1 - Math.pow(1 + r, -months)) : sum / months;
  };

  const HEART = '<svg class="icon heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/></svg>';

  /* ---------- Каталог ---------- */
  const carsEl = $('#cars');
  const moreBtn = $('#more');
  const PAGE = 8;
  let fBody = 'all', fPrice = 'any', sortBy = 'new', shown = PAGE, fBrand = 'all', query = '', favOnly = false;
  // список сравнения (до 3 машин) тоже хранится в браузере
  let cmp = [];
  try { cmp = JSON.parse(localStorage.getItem('ra:cmp') || '[]').slice(0, 3); } catch (e) {}
  // избранное хранится только в этом браузере
  let favs = new Set();
  try { favs = new Set(JSON.parse(localStorage.getItem('ra:favs') || '[]')); } catch (e) {}
  const saveFavs = () => { try { localStorage.setItem('ra:favs', JSON.stringify([...favs])); } catch (e) {} };
  // русские названия марок → латиница, чтобы «тойота» находила Toyota
  const ALIAS = { 'тойот': 'toyota', 'хенд': 'hyundai', 'хунд': 'hyundai', 'хёнд': 'hyundai', 'хюнд': 'hyundai', 'киа': 'kia', 'лексус': 'lexus', 'шевр': 'chevrolet', 'чанган': 'changan', 'бид': 'byd', 'бюд': 'byd', 'мерс': 'mercedes', 'бмв': 'bmw', 'ауди': 'audi', 'фольц': 'volkswagen', 'фольксваг': 'volkswagen', 'нисс': 'nissan', 'нис': 'nissan', 'мазд': 'mazda', 'хавал': 'haval', 'джил': 'geely', 'чери': 'chery', 'шкод': 'skoda', 'рено': 'renault', 'лада': 'lada', 'субар': 'subaru', 'митсуб': 'mitsubishi', 'мицуб': 'mitsubishi', 'хонд': 'honda', 'камри': 'camry', 'прадо': 'prado', 'крузер': 'cruiser', 'крузак': 'cruiser', 'зикр': 'zeekr', 'ли авто': 'li' };
  const queryWords = (q) => String(q || '').toLowerCase().replace(/ё/g, 'е').split(/\s+/).filter(Boolean)
    .map((w) => { const k = Object.keys(ALIAS).sort((a, b) => b.length - a.length).find((a) => w.startsWith(a)); return k ? ALIAS[k] : w; });
  const PRICE = { any: () => true, p1: (p) => p <= 8e6, p2: (p) => p > 8e6 && p <= 15e6, p3: (p) => p > 15e6 };

  // маленькие иконки кузова для плиток (машина смотрит влево)
  // силуэты для плиток «Кузов» (собирает roman-avto-tools/tiles_gen.py, правки — там)
  const BODY_IC = {
    sedan: "<ellipse cx=\"81.5\" cy=\"55.0\" rx=\"78.0\" ry=\"4\" fill=\"url(#tShadow)\"/><path class=\"tc__b\" d=\"M9 44.5C6.6 43.4 6 39.6 7 36.6C7.8 34.8 10 33.8 13 33.2C26 30.8 40 29.8 52 29.2C60 24.5 67 20.6 76 19C86 17.6 100 17.6 108 18.6C116 21 122 25 127 28.2L146 29.4C150 29.8 152.5 31.5 153 34.5L153.5 41C153.5 43.5 152 44.5 149.5 44.5H134.5A11 11 0 0 0 112.5 44.5H46.5A11 11 0 0 0 24.5 44.5Z\" fill=\"url(#tBody)\"/><path class=\"tc__on\" d=\"M9 44.5C6.6 43.4 6 39.6 7 36.6C7.8 34.8 10 33.8 13 33.2C26 30.8 40 29.8 52 29.2C60 24.5 67 20.6 76 19C86 17.6 100 17.6 108 18.6C116 21 122 25 127 28.2L146 29.4C150 29.8 152.5 31.5 153 34.5L153.5 41C153.5 43.5 152 44.5 149.5 44.5H134.5A11 11 0 0 0 112.5 44.5H46.5A11 11 0 0 0 24.5 44.5Z\" fill=\"url(#tOn)\"/><path d=\"M14 34.8C40 32 80 31 151 32.2\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\".55\" stroke-width=\".8\"/><path d=\"M57 29C63 25 69 22 77 20.6C87 19.5 99 19.5 106.5 20.4C113 22.4 118 25.2 121.5 28Z\" fill=\"url(#tGlass)\"/><path d=\"M91 19.8 90 29\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M8.4 35.6 19.6 33.3 18.6 35.4 9.2 37.4Z\" fill=\"#e9f3ff\"/><path d=\"M146.2 30.8 152.7 32.4 152.9 34.6 146 33.2Z\" fill=\"#e0303e\"/><g transform=\"translate(35.5 46)\"><circle r=\"9.6\" fill=\"#07090c\"/><circle r=\"6.14\" fill=\"url(#tRim)\"/><circle r=\"6.14\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -5.76 M0 0L5.48 -1.78 M0 0L3.39 4.66 M0 0L-3.39 4.66 M0 0L-5.48 -1.78\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.63\" fill=\"#c3cbd4\"/></g><g transform=\"translate(123.5 46)\"><circle r=\"9.6\" fill=\"#07090c\"/><circle r=\"6.14\" fill=\"url(#tRim)\"/><circle r=\"6.14\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -5.76 M0 0L5.48 -1.78 M0 0L3.39 4.66 M0 0L-3.39 4.66 M0 0L-5.48 -1.78\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.63\" fill=\"#c3cbd4\"/></g><ellipse class=\"tc__lamp\" cx=\"10.5\" cy=\"35.6\" rx=\"11\" ry=\"5\" fill=\"url(#tLamp)\"/>",
    suv: "<ellipse cx=\"81.0\" cy=\"56.4\" rx=\"75.0\" ry=\"4\" fill=\"url(#tShadow)\"/><path class=\"tc__b\" d=\"M12 41.6C10 40 9.6 36 10.4 32.8C11.2 30 13.6 28.6 17 28C26 26.6 36 25.6 46 25C52 19 58 12.6 66 9.6C72 8.2 116 8 128 8.8C136 9.4 141 11.4 144 15C146.6 18.6 148 24 148.6 29.5L149 38.6C149 40.8 147.6 41.8 145.2 41.8H133.5A13.5 13.5 0 0 0 106.5 41.8H51.5A13.5 13.5 0 0 0 24.5 41.8Z\" fill=\"url(#tBody)\"/><path class=\"tc__on\" d=\"M12 41.6C10 40 9.6 36 10.4 32.8C11.2 30 13.6 28.6 17 28C26 26.6 36 25.6 46 25C52 19 58 12.6 66 9.6C72 8.2 116 8 128 8.8C136 9.4 141 11.4 144 15C146.6 18.6 148 24 148.6 29.5L149 38.6C149 40.8 147.6 41.8 145.2 41.8H133.5A13.5 13.5 0 0 0 106.5 41.8H51.5A13.5 13.5 0 0 0 24.5 41.8Z\" fill=\"url(#tOn)\"/><path d=\"M16 29.6C40 27 80 26 148 27\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\".55\" stroke-width=\".8\"/><path d=\"M50 24.6C56 19 62 13.8 68 11.4C78 10.4 116 10.2 127 11C133 11.8 137 13.6 140 17.4L141.6 23.4Z\" fill=\"url(#tGlass)\"/><path d=\"M94 10.6 93 24.3\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M122 10.8 123.6 23.6\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M74 7.6H124\" stroke=\"#0d1116\" stroke-width=\"1.4\" stroke-linecap=\"round\"/><path d=\"M24.5 41.8A13.5 13.5 0 0 1 51.5 41.8M106.5 41.8A13.5 13.5 0 0 1 133.5 41.8M51.5 41H106.5\" fill=\"none\" stroke=\"#0d1116\" stroke-width=\"2.4\"/><path d=\"M10.6 30.4 21.6 28.4 20.6 30.8 11.2 32.6Z\" fill=\"#e9f3ff\"/><path d=\"M143 18 148 23.6 148.4 28.4 143.4 23.4Z\" fill=\"#e0303e\"/><g transform=\"translate(38 46)\"><circle r=\"11\" fill=\"#07090c\"/><circle r=\"7.04\" fill=\"url(#tRim)\"/><circle r=\"7.04\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -6.60 M0 0L6.28 -2.04 M0 0L3.88 5.34 M0 0L-3.88 5.34 M0 0L-6.28 -2.04\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.87\" fill=\"#c3cbd4\"/></g><g transform=\"translate(120 46)\"><circle r=\"11\" fill=\"#07090c\"/><circle r=\"7.04\" fill=\"url(#tRim)\"/><circle r=\"7.04\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -6.60 M0 0L6.28 -2.04 M0 0L3.88 5.34 M0 0L-3.88 5.34 M0 0L-6.28 -2.04\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.87\" fill=\"#c3cbd4\"/></g><ellipse class=\"tc__lamp\" cx=\"12\" cy=\"30.4\" rx=\"11\" ry=\"5\" fill=\"url(#tLamp)\"/>",
    hatch: "<ellipse cx=\"80.0\" cy=\"55.2\" rx=\"70.0\" ry=\"4\" fill=\"url(#tShadow)\"/><path class=\"tc__b\" d=\"M20 44.4C18 42.6 17.5 39 18.5 36.5C19.5 34.6 21.5 33.6 24.5 33C34 31 44 29.8 52 29.2C58 23.6 65 19 73 17C84 15.6 104 15.6 114 16.6C120 17.4 124 19 127 21.6C131 26 134 31.6 135.6 37L136 41.4C136 43.6 134.6 44.4 132.4 44.4H125.5A11.5 11.5 0 0 0 102.5 44.4H53.5A11.5 11.5 0 0 0 30.5 44.4Z\" fill=\"url(#tBody)\"/><path class=\"tc__on\" d=\"M20 44.4C18 42.6 17.5 39 18.5 36.5C19.5 34.6 21.5 33.6 24.5 33C34 31 44 29.8 52 29.2C58 23.6 65 19 73 17C84 15.6 104 15.6 114 16.6C120 17.4 124 19 127 21.6C131 26 134 31.6 135.6 37L136 41.4C136 43.6 134.6 44.4 132.4 44.4H125.5A11.5 11.5 0 0 0 102.5 44.4H53.5A11.5 11.5 0 0 0 30.5 44.4Z\" fill=\"url(#tOn)\"/><path d=\"M25 34.8C45 32 85 31 135 32.8\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\".55\" stroke-width=\".8\"/><path d=\"M56 28.8C62 23.6 67 20 75 18.4C86 17.4 104 17.4 112.6 18.2C118 19 121.6 20.8 124.2 23.4L126.6 28Z\" fill=\"url(#tGlass)\"/><path d=\"M93 17.8 92 28.6\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M116.6 18.6 120.4 28.2\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M112 16.4C118 16.6 124 17.8 128 20.4\" fill=\"none\" stroke=\"#20262e\" stroke-width=\"1.6\"/><path d=\"M19 35.4 29.6 33.2 28.6 35.4 19.8 37.2Z\" fill=\"#e9f3ff\"/><path d=\"M128.4 24.6 133.6 31 134.4 34 129.2 28.8Z\" fill=\"#e0303e\"/><g transform=\"translate(42 46)\"><circle r=\"9.8\" fill=\"#07090c\"/><circle r=\"6.27\" fill=\"url(#tRim)\"/><circle r=\"6.27\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -5.88 M0 0L5.59 -1.82 M0 0L3.46 4.76 M0 0L-3.46 4.76 M0 0L-5.59 -1.82\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.67\" fill=\"#c3cbd4\"/></g><g transform=\"translate(114 46)\"><circle r=\"9.8\" fill=\"#07090c\"/><circle r=\"6.27\" fill=\"url(#tRim)\"/><circle r=\"6.27\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -5.88 M0 0L5.59 -1.82 M0 0L3.46 4.76 M0 0L-3.46 4.76 M0 0L-5.59 -1.82\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.67\" fill=\"#c3cbd4\"/></g><ellipse class=\"tc__lamp\" cx=\"21\" cy=\"35.4\" rx=\"11\" ry=\"5\" fill=\"url(#tLamp)\"/>",
    van: "<ellipse cx=\"82.0\" cy=\"56.8\" rx=\"78.0\" ry=\"4\" fill=\"url(#tShadow)\"/><path class=\"tc__b\" d=\"M8 44.6C6.5 42.6 6.5 38.6 7.5 36C8.5 34 11 32.8 14.5 32.2C21 31 29 30 36 29.2C42 20 50 10 60 6.4C68 5 134 4.8 144 5.6C150 6.2 153 9 153.6 14L154 41C154 43.6 152.6 44.6 150 44.6H135.8A11.8 11.8 0 0 0 112.2 44.6H47.8A11.8 11.8 0 0 0 24.2 44.6Z\" fill=\"url(#tBody)\"/><path class=\"tc__on\" d=\"M8 44.6C6.5 42.6 6.5 38.6 7.5 36C8.5 34 11 32.8 14.5 32.2C21 31 29 30 36 29.2C42 20 50 10 60 6.4C68 5 134 4.8 144 5.6C150 6.2 153 9 153.6 14L154 41C154 43.6 152.6 44.6 150 44.6H135.8A11.8 11.8 0 0 0 112.2 44.6H47.8A11.8 11.8 0 0 0 24.2 44.6Z\" fill=\"url(#tOn)\"/><path d=\"M13 33.8C40 31 80 30.2 153.6 31\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\".55\" stroke-width=\".8\"/><path d=\"M41 28.6C47 20 53 12.6 62 8.6C70 7.4 132 7.2 142 8C146.6 8.6 149 11 149.6 14.6L150 26.8Z\" fill=\"url(#tGlass)\"/><path d=\"M70 8 68.4 28.4\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M104 7.6 103.4 27.6\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M132 7.8 133 27.2\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M74 32H118\" stroke=\"#0d1116\" stroke-opacity=\".7\" stroke-width=\".9\"/><path d=\"M7.4 34.6 18.4 32.4 17.4 34.6 8 36.6Z\" fill=\"#e9f3ff\"/><path d=\"M150.6 15 153.4 15.2 153.8 30.6 151 30.4Z\" fill=\"#e0303e\"/><g transform=\"translate(36 47)\"><circle r=\"10.4\" fill=\"#07090c\"/><circle r=\"6.66\" fill=\"url(#tRim)\"/><circle r=\"6.66\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -6.24 M0 0L5.93 -1.93 M0 0L3.67 5.05 M0 0L-3.67 5.05 M0 0L-5.93 -1.93\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.77\" fill=\"#c3cbd4\"/></g><g transform=\"translate(124 47)\"><circle r=\"10.4\" fill=\"#07090c\"/><circle r=\"6.66\" fill=\"url(#tRim)\"/><circle r=\"6.66\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -6.24 M0 0L5.93 -1.93 M0 0L3.67 5.05 M0 0L-3.67 5.05 M0 0L-5.93 -1.93\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.77\" fill=\"#c3cbd4\"/></g><ellipse class=\"tc__lamp\" cx=\"9.5\" cy=\"34.4\" rx=\"11\" ry=\"5\" fill=\"url(#tLamp)\"/>",
    all: "<g transform=\"translate(2 1) scale(.48)\"><ellipse cx=\"81.5\" cy=\"55.0\" rx=\"78.0\" ry=\"4\" fill=\"url(#tShadow)\"/><path class=\"tc__b\" d=\"M9 44.5C6.6 43.4 6 39.6 7 36.6C7.8 34.8 10 33.8 13 33.2C26 30.8 40 29.8 52 29.2C60 24.5 67 20.6 76 19C86 17.6 100 17.6 108 18.6C116 21 122 25 127 28.2L146 29.4C150 29.8 152.5 31.5 153 34.5L153.5 41C153.5 43.5 152 44.5 149.5 44.5H134.5A11 11 0 0 0 112.5 44.5H46.5A11 11 0 0 0 24.5 44.5Z\" fill=\"url(#tBody)\"/><path class=\"tc__on\" d=\"M9 44.5C6.6 43.4 6 39.6 7 36.6C7.8 34.8 10 33.8 13 33.2C26 30.8 40 29.8 52 29.2C60 24.5 67 20.6 76 19C86 17.6 100 17.6 108 18.6C116 21 122 25 127 28.2L146 29.4C150 29.8 152.5 31.5 153 34.5L153.5 41C153.5 43.5 152 44.5 149.5 44.5H134.5A11 11 0 0 0 112.5 44.5H46.5A11 11 0 0 0 24.5 44.5Z\" fill=\"url(#tOn)\"/><path d=\"M14 34.8C40 32 80 31 151 32.2\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\".55\" stroke-width=\".8\"/><path d=\"M57 29C63 25 69 22 77 20.6C87 19.5 99 19.5 106.5 20.4C113 22.4 118 25.2 121.5 28Z\" fill=\"url(#tGlass)\"/><path d=\"M91 19.8 90 29\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M8.4 35.6 19.6 33.3 18.6 35.4 9.2 37.4Z\" fill=\"#e9f3ff\"/><path d=\"M146.2 30.8 152.7 32.4 152.9 34.6 146 33.2Z\" fill=\"#e0303e\"/><g transform=\"translate(35.5 46)\"><circle r=\"9.6\" fill=\"#07090c\"/><circle r=\"6.14\" fill=\"url(#tRim)\"/><circle r=\"6.14\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -5.76 M0 0L5.48 -1.78 M0 0L3.39 4.66 M0 0L-3.39 4.66 M0 0L-5.48 -1.78\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.63\" fill=\"#c3cbd4\"/></g><g transform=\"translate(123.5 46)\"><circle r=\"9.6\" fill=\"#07090c\"/><circle r=\"6.14\" fill=\"url(#tRim)\"/><circle r=\"6.14\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -5.76 M0 0L5.48 -1.78 M0 0L3.39 4.66 M0 0L-3.39 4.66 M0 0L-5.48 -1.78\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.63\" fill=\"#c3cbd4\"/></g><ellipse class=\"tc__lamp\" cx=\"10.5\" cy=\"35.6\" rx=\"11\" ry=\"5\" fill=\"url(#tLamp)\"/></g><g transform=\"translate(82 1) scale(.48)\"><ellipse cx=\"81.0\" cy=\"56.4\" rx=\"75.0\" ry=\"4\" fill=\"url(#tShadow)\"/><path class=\"tc__b\" d=\"M12 41.6C10 40 9.6 36 10.4 32.8C11.2 30 13.6 28.6 17 28C26 26.6 36 25.6 46 25C52 19 58 12.6 66 9.6C72 8.2 116 8 128 8.8C136 9.4 141 11.4 144 15C146.6 18.6 148 24 148.6 29.5L149 38.6C149 40.8 147.6 41.8 145.2 41.8H133.5A13.5 13.5 0 0 0 106.5 41.8H51.5A13.5 13.5 0 0 0 24.5 41.8Z\" fill=\"url(#tBody)\"/><path class=\"tc__on\" d=\"M12 41.6C10 40 9.6 36 10.4 32.8C11.2 30 13.6 28.6 17 28C26 26.6 36 25.6 46 25C52 19 58 12.6 66 9.6C72 8.2 116 8 128 8.8C136 9.4 141 11.4 144 15C146.6 18.6 148 24 148.6 29.5L149 38.6C149 40.8 147.6 41.8 145.2 41.8H133.5A13.5 13.5 0 0 0 106.5 41.8H51.5A13.5 13.5 0 0 0 24.5 41.8Z\" fill=\"url(#tOn)\"/><path d=\"M16 29.6C40 27 80 26 148 27\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\".55\" stroke-width=\".8\"/><path d=\"M50 24.6C56 19 62 13.8 68 11.4C78 10.4 116 10.2 127 11C133 11.8 137 13.6 140 17.4L141.6 23.4Z\" fill=\"url(#tGlass)\"/><path d=\"M94 10.6 93 24.3\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M122 10.8 123.6 23.6\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M74 7.6H124\" stroke=\"#0d1116\" stroke-width=\"1.4\" stroke-linecap=\"round\"/><path d=\"M24.5 41.8A13.5 13.5 0 0 1 51.5 41.8M106.5 41.8A13.5 13.5 0 0 1 133.5 41.8M51.5 41H106.5\" fill=\"none\" stroke=\"#0d1116\" stroke-width=\"2.4\"/><path d=\"M10.6 30.4 21.6 28.4 20.6 30.8 11.2 32.6Z\" fill=\"#e9f3ff\"/><path d=\"M143 18 148 23.6 148.4 28.4 143.4 23.4Z\" fill=\"#e0303e\"/><g transform=\"translate(38 46)\"><circle r=\"11\" fill=\"#07090c\"/><circle r=\"7.04\" fill=\"url(#tRim)\"/><circle r=\"7.04\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -6.60 M0 0L6.28 -2.04 M0 0L3.88 5.34 M0 0L-3.88 5.34 M0 0L-6.28 -2.04\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.87\" fill=\"#c3cbd4\"/></g><g transform=\"translate(120 46)\"><circle r=\"11\" fill=\"#07090c\"/><circle r=\"7.04\" fill=\"url(#tRim)\"/><circle r=\"7.04\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -6.60 M0 0L6.28 -2.04 M0 0L3.88 5.34 M0 0L-3.88 5.34 M0 0L-6.28 -2.04\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.87\" fill=\"#c3cbd4\"/></g><ellipse class=\"tc__lamp\" cx=\"12\" cy=\"30.4\" rx=\"11\" ry=\"5\" fill=\"url(#tLamp)\"/></g><g transform=\"translate(2 31) scale(.48)\"><ellipse cx=\"80.0\" cy=\"55.2\" rx=\"70.0\" ry=\"4\" fill=\"url(#tShadow)\"/><path class=\"tc__b\" d=\"M20 44.4C18 42.6 17.5 39 18.5 36.5C19.5 34.6 21.5 33.6 24.5 33C34 31 44 29.8 52 29.2C58 23.6 65 19 73 17C84 15.6 104 15.6 114 16.6C120 17.4 124 19 127 21.6C131 26 134 31.6 135.6 37L136 41.4C136 43.6 134.6 44.4 132.4 44.4H125.5A11.5 11.5 0 0 0 102.5 44.4H53.5A11.5 11.5 0 0 0 30.5 44.4Z\" fill=\"url(#tBody)\"/><path class=\"tc__on\" d=\"M20 44.4C18 42.6 17.5 39 18.5 36.5C19.5 34.6 21.5 33.6 24.5 33C34 31 44 29.8 52 29.2C58 23.6 65 19 73 17C84 15.6 104 15.6 114 16.6C120 17.4 124 19 127 21.6C131 26 134 31.6 135.6 37L136 41.4C136 43.6 134.6 44.4 132.4 44.4H125.5A11.5 11.5 0 0 0 102.5 44.4H53.5A11.5 11.5 0 0 0 30.5 44.4Z\" fill=\"url(#tOn)\"/><path d=\"M25 34.8C45 32 85 31 135 32.8\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\".55\" stroke-width=\".8\"/><path d=\"M56 28.8C62 23.6 67 20 75 18.4C86 17.4 104 17.4 112.6 18.2C118 19 121.6 20.8 124.2 23.4L126.6 28Z\" fill=\"url(#tGlass)\"/><path d=\"M93 17.8 92 28.6\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M116.6 18.6 120.4 28.2\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M112 16.4C118 16.6 124 17.8 128 20.4\" fill=\"none\" stroke=\"#20262e\" stroke-width=\"1.6\"/><path d=\"M19 35.4 29.6 33.2 28.6 35.4 19.8 37.2Z\" fill=\"#e9f3ff\"/><path d=\"M128.4 24.6 133.6 31 134.4 34 129.2 28.8Z\" fill=\"#e0303e\"/><g transform=\"translate(42 46)\"><circle r=\"9.8\" fill=\"#07090c\"/><circle r=\"6.27\" fill=\"url(#tRim)\"/><circle r=\"6.27\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -5.88 M0 0L5.59 -1.82 M0 0L3.46 4.76 M0 0L-3.46 4.76 M0 0L-5.59 -1.82\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.67\" fill=\"#c3cbd4\"/></g><g transform=\"translate(114 46)\"><circle r=\"9.8\" fill=\"#07090c\"/><circle r=\"6.27\" fill=\"url(#tRim)\"/><circle r=\"6.27\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -5.88 M0 0L5.59 -1.82 M0 0L3.46 4.76 M0 0L-3.46 4.76 M0 0L-5.59 -1.82\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.67\" fill=\"#c3cbd4\"/></g><ellipse class=\"tc__lamp\" cx=\"21\" cy=\"35.4\" rx=\"11\" ry=\"5\" fill=\"url(#tLamp)\"/></g><g transform=\"translate(82 31) scale(.48)\"><ellipse cx=\"82.0\" cy=\"56.8\" rx=\"78.0\" ry=\"4\" fill=\"url(#tShadow)\"/><path class=\"tc__b\" d=\"M8 44.6C6.5 42.6 6.5 38.6 7.5 36C8.5 34 11 32.8 14.5 32.2C21 31 29 30 36 29.2C42 20 50 10 60 6.4C68 5 134 4.8 144 5.6C150 6.2 153 9 153.6 14L154 41C154 43.6 152.6 44.6 150 44.6H135.8A11.8 11.8 0 0 0 112.2 44.6H47.8A11.8 11.8 0 0 0 24.2 44.6Z\" fill=\"url(#tBody)\"/><path class=\"tc__on\" d=\"M8 44.6C6.5 42.6 6.5 38.6 7.5 36C8.5 34 11 32.8 14.5 32.2C21 31 29 30 36 29.2C42 20 50 10 60 6.4C68 5 134 4.8 144 5.6C150 6.2 153 9 153.6 14L154 41C154 43.6 152.6 44.6 150 44.6H135.8A11.8 11.8 0 0 0 112.2 44.6H47.8A11.8 11.8 0 0 0 24.2 44.6Z\" fill=\"url(#tOn)\"/><path d=\"M13 33.8C40 31 80 30.2 153.6 31\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\".55\" stroke-width=\".8\"/><path d=\"M41 28.6C47 20 53 12.6 62 8.6C70 7.4 132 7.2 142 8C146.6 8.6 149 11 149.6 14.6L150 26.8Z\" fill=\"url(#tGlass)\"/><path d=\"M70 8 68.4 28.4\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M104 7.6 103.4 27.6\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M132 7.8 133 27.2\" stroke=\"#20262e\" stroke-width=\"2.2\"/><path d=\"M74 32H118\" stroke=\"#0d1116\" stroke-opacity=\".7\" stroke-width=\".9\"/><path d=\"M7.4 34.6 18.4 32.4 17.4 34.6 8 36.6Z\" fill=\"#e9f3ff\"/><path d=\"M150.6 15 153.4 15.2 153.8 30.6 151 30.4Z\" fill=\"#e0303e\"/><g transform=\"translate(36 47)\"><circle r=\"10.4\" fill=\"#07090c\"/><circle r=\"6.66\" fill=\"url(#tRim)\"/><circle r=\"6.66\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -6.24 M0 0L5.93 -1.93 M0 0L3.67 5.05 M0 0L-3.67 5.05 M0 0L-5.93 -1.93\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.77\" fill=\"#c3cbd4\"/></g><g transform=\"translate(124 47)\"><circle r=\"10.4\" fill=\"#07090c\"/><circle r=\"6.66\" fill=\"url(#tRim)\"/><circle r=\"6.66\" fill=\"none\" stroke=\"#d5dce4\" stroke-opacity=\".55\" stroke-width=\".6\"/><path d=\"M0 0L-0.00 -6.24 M0 0L5.93 -1.93 M0 0L3.67 5.05 M0 0L-3.67 5.05 M0 0L-5.93 -1.93\" stroke=\"#1d232a\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle r=\"1.77\" fill=\"#c3cbd4\"/></g><ellipse class=\"tc__lamp\" cx=\"9.5\" cy=\"34.4\" rx=\"11\" ry=\"5\" fill=\"url(#tLamp)\"/></g>"
  };
  // сколько машин даст каждая плитка с учётом остальных фильтров
  const matchOthers = (c, skip) => (skip === 'body' || fBody === 'all' || c.body === fBody) && PRICE[fPrice](c.price)
    && (fBrand === 'all' || c.brand === fBrand) && (!favOnly || favs.has(c.slug))
    && queryWords(query).every((w) => `${c.name} ${c.year}`.toLowerCase().includes(w));
  const filtersOn = () => fBody !== 'all' || fPrice !== 'any' || fBrand !== 'all' || !!query.trim() || favOnly;
  const PRICES = ['any', 'p1', 'p2', 'p3'];
  const seg = $('#priceChips');
  const placeThumb = (instant) => {
    const th = $('.seg__thumb', seg); if (!th) return;
    const cols = parseInt(getComputedStyle(seg).getPropertyValue('--cols'), 10) || 4;
    const i = Math.max(0, PRICES.indexOf(fPrice));
    if (instant) th.classList.add('no-anim');
    seg.style.setProperty('--c', i % cols);
    seg.style.setProperty('--r', Math.floor(i / cols));
    if (instant) { void th.offsetWidth; th.classList.remove('no-anim'); }
  };
  const updateCounts = () => { // числа на плитках кузова и кнопка «Сбросить»
    const base = cars.filter((c) => matchOthers(c, 'body'));
    $$('.tile', $('#bodyChips')).forEach((tl) => {
      const b = tl.dataset.body, n = b === 'all' ? base.length : base.filter((c) => c.body === b).length;
      const num = $('.tile__n', tl);
      num.textContent = loading ? '' : n; // пока каталог грузится — без чисел
      if (loading) num.removeAttribute('aria-label'); else num.setAttribute('aria-label', t().found(n));
      tl.classList.toggle('is-zero', !loading && !n);
    });
    $('#resetBtn').hidden = !filtersOn();
  };
  const renderChips = () => {
    const d = t();
    // пока каталог грузится, показываем все виды кузова
    const bodies = ['sedan', 'suv', 'hatch', 'van'].filter((b) => loading || cars.some((c) => c.body === b));
    if (fBody !== 'all' && !bodies.includes(fBody)) fBody = 'all';
    const tiles = ['all', ...bodies];
    const bodyEl = $('#bodyChips');
    bodyEl.style.setProperty('--n', tiles.length);
    bodyEl.innerHTML = tiles.map((b) => `<button type="button" class="tile" data-body="${b}" aria-pressed="${b === fBody}">
        <svg class="tile__ic" viewBox="0 0 160 60" aria-hidden="true">${BODY_IC[b]}</svg>
        <span class="tile__name">${esc(d[b])}</span><span class="tile__n"></span></button>`).join('');
    seg.innerHTML = '<span class="seg__thumb" aria-hidden="true"></span>' + PRICES.map((k) =>
      `<button type="button" class="seg__btn" data-price="${k}" aria-pressed="${k === fPrice}">${esc(d[k === 'any' ? 'anyPrice' : k])}</button>`).join('');
    placeThumb(true);
    updateCounts();
  };
  $('#bodyChips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-body]'); if (!b || b.dataset.body === fBody) return;
    fBody = b.dataset.body; shown = PAGE;
    $$('.tile', $('#bodyChips')).forEach((tl) => tl.setAttribute('aria-pressed', String(tl === b)));
    updateCounts(); renderCars(true);
  });
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('[data-price]'); if (!b || b.dataset.price === fPrice) return;
    fPrice = b.dataset.price; shown = PAGE;
    $$('.seg__btn', seg).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    placeThumb(false);
    updateCounts(); renderCars(true);
  });
  matchMedia('(max-width: 760px)').addEventListener('change', () => placeThumb(true));
  $('#resetBtn').addEventListener('click', () => resetFilters());
  $('#sort').addEventListener('change', (e) => { sortBy = e.target.value; renderCars(true); });
  const renderBrands = () => {
    const counts = {};
    cars.forEach((c) => { if (c.brand) counts[c.brand] = (counts[c.brand] || 0) + 1; });
    const list = Object.keys(counts).sort((a, b) => a.localeCompare(b));
    if (fBrand !== 'all' && !list.includes(fBrand)) fBrand = 'all';
    $('#brand').innerHTML = `<option value="all">${esc(t().allBrands)}</option>` +
      list.map((b) => `<option value="${esc(b)}"${b === fBrand ? ' selected' : ''}>${esc(b)} (${counts[b]})</option>`).join('');
  };
  $('#brand').addEventListener('change', (e) => { fBrand = e.target.value; shown = PAGE; updateCounts(); renderCars(true); });
  let qTimer = 0;
  $('#q').addEventListener('input', (e) => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { query = e.target.value; shown = PAGE; updateCounts(); renderCars(true); }, 160);
  });
  const favBtn = $('#favOnly');
  const renderFavBtn = () => {
    $('#favCount').textContent = favs.size;
    favBtn.hidden = !favs.size && !favOnly;
    favBtn.setAttribute('aria-pressed', String(favOnly));
  };
  favBtn.addEventListener('click', () => { favOnly = !favOnly; shown = PAGE; renderFavBtn(); updateCounts(); renderCars(true); });
  const toggleFav = (c, btn) => {
    if (favs.has(c.slug)) favs.delete(c.slug); else favs.add(c.slug);
    saveFavs();
    const on = favs.has(c.slug);
    $$(`.car[data-id="${c.id}"] .car__fav`, carsEl).forEach((b) => b.setAttribute('aria-pressed', String(on)));
    if (btn) { btn.classList.remove('is-pop'); void btn.offsetWidth; if (on) btn.classList.add('is-pop'); }
    if (modalCar === c) fillFav(c);
    renderFavBtn();
    if (favOnly) { updateCounts(); if (!on) renderCars(false); }
  };
  const resetFilters = () => {
    fBody = 'all'; fPrice = 'any'; fBrand = 'all'; query = ''; favOnly = false; shown = PAGE;
    $('#q').value = ''; $('#brand').value = 'all';
    renderChips(); renderFavBtn(); renderCars(true);
  };
  moreBtn.addEventListener('click', () => { shown += PAGE; renderCars(true, true); });

  const filtered = () => {
    const words = queryWords(query);
    const list = cars.filter((c) => (fBody === 'all' || c.body === fBody) && PRICE[fPrice](c.price)
      && (fBrand === 'all' || c.brand === fBrand)
      && (!favOnly || favs.has(c.slug))
      && words.every((w) => `${c.name} ${c.year}`.toLowerCase().includes(w)));
    const cmp = { new: (a, b) => b.year - a.year || a.km - b.km, cheap: (a, b) => a.price - b.price, dear: (a, b) => b.price - a.price }[sortBy];
    // проданные — в конце списка
    return list.sort((a, b) => (a.status === 'sold') - (b.status === 'sold') || cmp(a, b));
  };
  const isDrop = (c) => c.oldPrice > c.price;
  const CMP_IC = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h13m0 0-3.5-3.5M17 8l-3.5 3.5M20 16H7m0 0 3.5-3.5M7 16l3.5 3.5"/></svg>';
  const carMeta = (c) => [c.year, c.km ? c.km.toLocaleString('ru-RU') + ' ' + t().km : '', word(c.engine), word(c.gear)].filter(Boolean).join(' · ');
  const tag = (c) => {
    const d = t();
    if (c.status === 'sold') return `<span class="car__tag car__tag--sold">${d.sold}</span>`;
    if (c.status === 'hold') return `<span class="car__tag car__tag--hold">${d.hold}</span>`;
    if (isDrop(c)) return `<span class="car__tag car__tag--drop">${d.drop}</span>`;
    if (!c.km) return `<span class="car__tag car__tag--new">${d.isNew}</span>`;
    return '';
  };
  const imgHTML = (src, c, eager) => `<img src="${esc(src)}" alt="${esc(c.name)}" ${eager ? '' : 'loading="lazy"'} referrerpolicy="no-referrer" width="800" height="500" onerror="raImgErr(this)" data-sil="${esc(silSVG(c.body, c.hex))}">`;
  const picHTML = (c) => (c.photos.length ? imgHTML(c.photos[0], c) : silSVG(c.body, c.hex));

  /* Рисунки «спереди» и «сзади» — пока у машины нет фото, в окне листаются три вида */
  const viewSVG = (c, rear) => {
    const y = c.body === 'sedan' || c.body === 'hatch' ? 46 : 32;
    const lights = rear
      ? '<path d="M80 95H146V106H82Z" fill="#ff3b3b"/><path d="M320 95H254V106H318Z" fill="#ff3b3b"/><path d="M146 99H254" stroke="#ff3b3b" stroke-opacity=".55" stroke-width="2"/><rect x="170" y="112" width="60" height="14" rx="2" fill="#d8dee6"/>'
      : '<path d="M84 95 134 99 132 108 86 106Z" fill="#e8f3ff"/><path d="M316 95 266 99 268 108 314 106Z" fill="#e8f3ff"/><rect x="158" y="99" width="84" height="22" rx="7" fill="#0b1016"/><path d="M166 106h68M166 113h68" stroke="#3b4652" stroke-width="2"/><rect x="176" y="126" width="48" height="10" rx="2" fill="#d8dee6"/>';
    const cabin = `M120 82 138 ${y + 6}C141 ${y} 146 ${y - 2} 152 ${y - 2}H248C254 ${y - 2} 259 ${y} 262 ${y + 6}L280 82Z`;
    const low = 'M72 132V100C72 88 80 82 92 81H308C320 82 328 88 328 100V132C328 138 324 141 318 141H82C76 141 72 138 72 132Z';
    return `<svg class="sil sil--view" viewBox="0 0 400 160" aria-hidden="true" style="--car:${c.hex}">
      <ellipse cx="200" cy="152" rx="150" ry="6" fill="#000" opacity=".55"/>
      <rect x="82" y="112" width="36" height="42" rx="9" fill="#07090c"/><rect x="282" y="112" width="36" height="42" rx="9" fill="#07090c"/>
      <path class="sil__body" d="${cabin}"/><path class="sil__shade" d="${cabin}"/>
      <path class="sil__glass" d="M131 80 145 ${y + 8}C147 ${y + 4} 150 ${y + 3} 154 ${y + 3}H246C250 ${y + 3} 253 ${y + 4} 255 ${y + 8}L269 80Z"/>
      <path class="sil__body" d="M120 76h-16c-4 0-6 3-5 6l2 4h19ZM280 76h16c4 0 6 3 5 6l-2 4h-19Z"/>
      <path class="sil__body" d="${low}"/><path class="sil__shade" d="${low}"/>
      ${lights}
    </svg>`;
  };

  const skelHTML = (n) => Array.from({ length: n }, (_, i) => `
      <div class="car car--skel" aria-hidden="true" style="--i:${i}">
        <div class="car__pic">${silSVG('sedan', '#2b333d')}</div>
        <div class="car__body"><span class="skel skel--name"></span><span class="skel skel--meta"></span><span class="skel skel--price"></span><span class="skel skel--month"></span></div>
      </div>`).join('');
  const renderCars = (animate, keepOld) => {
    const d = t();
    carsEl.setAttribute('aria-busy', String(loading));
    if (loading) {
      $('#found').textContent = d.loading;
      const was = carsEl.querySelector('.car--skel');
      if (!was) carsEl.innerHTML = skelHTML(PAGE);
      if (!animate || was) $$('.car', carsEl).forEach((el) => el.classList.add('is-in'));
      else requestAnimationFrame(() => requestAnimationFrame(() => $$('.car', carsEl).forEach((el) => el.classList.add('is-in'))));
      moreBtn.hidden = true;
      return;
    }
    const list = filtered();
    $('#found').textContent = d.found(list.length);
    const page = list.slice(0, shown);
    const before = keepOld ? carsEl.children.length : 0;
    carsEl.innerHTML = page.length ? page.map((c) => `
      <article class="car${c.status === 'sold' ? ' car--sold' : ''}${animate ? '' : ' is-in'}" data-id="${c.id}">
        <div class="car__pic">${picHTML(c)}${tag(c)}${c.photos.length > 1 ? `<span class="car__count">${esc(d.photoN(c.photos.length))}</span>` : ''}</div>
        <div class="car__body">
          <h3 class="car__name">${esc(c.name)}</h3>
          <p class="car__meta">${esc(carMeta(c))}</p>
          <p class="car__price">${fmt(c.price)}${isDrop(c) ? `<s class="car__old">${fmt(c.oldPrice)}</s>` : ''}</p>
          ${c.status === 'sold' ? '' : `<p class="car__month">${d.perMonth(fmt(monthly(c.price, credit.defaultMonths)))}</p>`}
        </div>
        ${c.status === 'sold' ? '' : `<button type="button" class="car__open" aria-label="${esc(c.name + ', ' + c.year + ', ' + fmt(c.price))}"></button>
        <button type="button" class="car__fav" aria-pressed="${favs.has(c.slug)}" aria-label="${esc(d.favAdd + ': ' + c.name)}">${HEART}</button>
        <button type="button" class="car__cmp" aria-pressed="${cmp.includes(c.slug)}" aria-label="${esc(d.cmpAdd + ': ' + c.name)}" title="${esc(d.cmpAdd)}">${CMP_IC}</button>`}
      </article>`).join('') : `<div class="cars__empty"><p>${esc(favOnly && !favs.size ? d.favEmpty : d.empty)}</p><div class="cars__empty-btns"><button type="button" class="btn btn--accent btn--small" data-pick>${esc(d.pickBtn)}</button><button type="button" class="btn btn--ghost btn--small" data-reset>${esc(d.reset)}</button></div></div>`;
    moreBtn.hidden = list.length <= shown;
    if (animate) {
      $$('.car', carsEl).forEach((el, i) => {
        if (i < before) { el.classList.add('is-in'); return; }
        const delay = Math.min(i - before, 8) * 50;
        el.style.transitionDelay = delay + 'ms';
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-in')));
        setTimeout(() => { el.style.transitionDelay = ''; }, 600 + delay);
      });
    }
  };
  // первое появление карточек — когда каталог доедет до экрана
  renderChips();
  renderCars(false);
  $$('.car', carsEl).forEach((el) => el.classList.remove('is-in'));
  if (io) {
    const cio = new IntersectionObserver((en) => {
      if (!en.some((e) => e.isIntersecting)) return;
      cio.disconnect();
      $$('.car', carsEl).forEach((el, i) => {
        el.style.transitionDelay = Math.min(i, 8) * 60 + 'ms';
        el.classList.add('is-in');
        setTimeout(() => { el.style.transitionDelay = ''; }, 1200);
      });
    }, { threshold: 0.05 });
    cio.observe(carsEl);
  } else $$('.car', carsEl).forEach((el) => el.classList.add('is-in'));

  carsEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-reset]')) { resetFilters(); return; }
    if (e.target.closest('[data-pick]')) { goToPick(); return; }
    const card = e.target.closest('.car');
    const c = card && cars.find((x) => x.id === card.dataset.id);
    if (!c) return;
    const fav = e.target.closest('.car__fav');
    if (fav) { toggleFav(c, fav); return; }
    if (e.target.closest('.car__cmp')) { toggleCmp(c); return; }
    if (e.target.closest('.car__open')) openModal(c, e.target.closest('.car__open'));
  });

  /* ---------- Свежие данные из Google Таблицы ---------- */
  if (CFG.sheets && CFG.sheets.cars) {
    const ctrl = 'AbortController' in window ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 9000);
    const show = () => {
      loading = false;
      renderChips(); renderBrands(); renderCars(true);
      syncCmp();
      if (modal.hidden) { openFromUrl(); return; }
      // окно машины открыто со старыми данными — подставляем свежие (фото, цену…)
      const fresh = modalCar && cars.find((x) => x.slug === modalCar.slug);
      if (fresh) {
        const samePhotos = fresh.photosBig.join() === modalCar.photosBig.join();
        modalCar = fresh;
        fillModal(fresh, samePhotos);
        if (!samePhotos) { resetTrack(); updateArrows(); }
      }
    };
    fetch(CFG.sheets.cars, { signal: ctrl ? ctrl.signal : undefined, cache: 'no-cache' })
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then((text) => {
        if (text === cached) return;
        if (!load(text)) throw new Error('bad sheet');
        try { localStorage.setItem('ra:cars', text); } catch (e) {}
        show();
      })
      .catch(() => {
        // нет сети или таблица недоступна: если показывать нечего — берём запасной список
        if (loading) { load((window.RA_FALLBACK || {}).cars); show(); }
      })
      .finally(() => clearTimeout(timer));
  }

  /* ---------- Окно машины ---------- */
  const modal = $('#modal');
  let modalCar = null, lastFocus = null, closeTimer = 0;
  const track = $('#galTrack'), dotsEl = $('#galDots');
  let slideCount = 0, slideNow = 0, settleTimer = 0;
  // Бесконечная листалка: по краям стоят копии последнего и первого кадра. Долистали до копии —
  // незаметно перескакиваем на настоящий кадр, и можно листать по кругу в обе стороны.
  const looped = () => slideCount > 1;
  const off = () => (looped() ? 1 : 0);
  const cloneOf = (html) => html.replace('<div class="gal__slide', '<div aria-hidden="true" class="is-clone gal__slide');
  const fillGallery = (c) => {
    const d = t();
    const slides = c.photosBig.length
      ? c.photosBig.map((src, i) => `<div class="gal__slide gal__slide--photo"><img class="gal__bg" src="${esc(src)}" alt="" aria-hidden="true" referrerpolicy="no-referrer" ${i ? 'loading="lazy"' : ''} onerror="raImgErr(this)">${imgHTML(src, c, i === 0)}</div>`)
      : [silSVG(c.body, c.hex), viewSVG(c, false), viewSVG(c, true)].map((svg, i) =>
          `<div class="gal__slide">${svg}<span class="gal__cap" data-v="${i}">${esc([d.views.side, d.views.front, d.views.rear][i])} · ${esc(d.drawNote)}</span></div>`);
    slideCount = slides.length; slideNow = 0;
    track.innerHTML = (looped() ? [cloneOf(slides[slideCount - 1]), ...slides, cloneOf(slides[0])] : slides).join('');
    resetTrack();
    dotsEl.innerHTML = slideCount > 1 ? slides.map((_, i) => `<span${i ? '' : ' class="is-on"'}></span>`).join('') : '';
    $('#galPrev').hidden = $('#galNext').hidden = slideCount < 2;
    $('#galTag').innerHTML = tag(c);
    updateArrows();
    fitPic();
  };
  // На телефоне рамка фото принимает форму первого фото (от 4:5 до 16:9), чтобы фото было видно целиком
  const mPic = $('#mPic');
  const fitPic = () => {
    mPic.style.removeProperty('--ar');
    const img = $('.gal__slide--photo:not(.is-clone) img:not(.gal__bg)', track);
    if (!img) return;
    const set = () => {
      if (!img.naturalWidth || !img.isConnected) return;
      const r = Math.min(16 / 9, Math.max(4 / 5, img.naturalWidth / img.naturalHeight));
      mPic.style.setProperty('--ar', r.toFixed(3));
    };
    if (img.complete) set(); else img.addEventListener('load', set, { once: true });
  };
  // В начало листалки. Пока окно скрыто, браузер не даёт её прокрутить и оставляет старое место,
  // поэтому зовём это и после показа окна. Привязку к кадрам на миг выключаем, чтобы она не вернула прежний кадр.
  const resetTrack = () => {
    track.style.scrollSnapType = 'none';
    track.scrollLeft = off() * track.clientWidth;
    slideNow = 0;
    requestAnimationFrame(() => { track.style.scrollSnapType = ''; });
  };
  const updateArrows = () => {
    $('#galPrev').disabled = !looped() && slideNow <= 0;
    $('#galNext').disabled = !looped() && slideNow >= slideCount - 1;
    $$('span', dotsEl).forEach((dot, i) => dot.classList.toggle('is-on', i === slideNow));
  };
  // со стрелок можно уйти на копию за краем (-1 или slideCount), дальше сработает перескок
  const goSlide = (i) => {
    i = looped() ? Math.max(-1, Math.min(slideCount, i)) : Math.max(0, Math.min(slideCount - 1, i));
    track.scrollTo({ left: (i + off()) * track.clientWidth, behavior: reduced ? 'auto' : 'smooth' });
  };
  // встали на копию — переносимся на тот же кадр в середине ленты (картинка та же, глазу не видно)
  const settle = () => {
    if (!looped()) return;
    const w = track.clientWidth || 1, pos = Math.round(track.scrollLeft / w);
    if (pos !== 0 && pos !== slideCount + 1) return;
    track.style.scrollSnapType = 'none';
    track.scrollLeft += (pos === 0 ? slideCount : -slideCount) * w;
    requestAnimationFrame(() => { track.style.scrollSnapType = ''; });
  };
  let galRaf = 0;
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(galRaf);
    galRaf = requestAnimationFrame(() => {
      const pos = Math.round(track.scrollLeft / (track.clientWidth || 1));
      const i = slideCount ? (((pos - off()) % slideCount) + slideCount) % slideCount : 0;
      if (i !== slideNow) { slideNow = i; updateArrows(); }
    });
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 160);
  }, { passive: true });
  track.addEventListener('scrollend', () => { clearTimeout(settleTimer); settle(); });
  $('#galPrev').addEventListener('click', () => goSlide(slideNow - 1));
  $('#galNext').addEventListener('click', () => goSlide(slideNow + 1));

  const fillFav = (c) => {
    const on = favs.has(c.slug);
    $('#mFav').setAttribute('aria-pressed', String(on));
    $('#mFavText').textContent = on ? t().favRemove : t().favAdd;
  };
  const carUrl = (c) => {
    const u = new URL(location.href);
    u.hash = '';
    if (c) u.searchParams.set('car', c.slug); else u.searchParams.delete('car');
    return u.toString();
  };
  const setUrl = (c) => { try { history.replaceState(null, '', carUrl(c)); } catch (e) {} };
  let shareTimer = 0;
  const fillModal = (c, keepSlide) => {
    const d = t();
    if (keepSlide) { // при смене языка подписи меняем, а листалку не сбрасываем
      $$('.gal__cap', track).forEach((cap) => { const i = +cap.dataset.v; cap.textContent = `${[d.views.side, d.views.front, d.views.rear][i]} · ${d.drawNote}`; });
      $('#galTag').innerHTML = tag(c);
    } else fillGallery(c);
    fillFav(c);
    clearTimeout(shareTimer);
    $('#mShareText').textContent = d.share;
    $('#mShare').classList.remove('is-done');
    if (!keepSlide) $('#mShareField').hidden = true;
    $('#mTitle').textContent = c.name;
    $('#mPrice').innerHTML = fmt(c.price) + (isDrop(c)
      ? ` <s class="modal__old">${fmt(c.oldPrice)}</s><span class="modal__drop">${esc(d.dropBy(fmt(c.oldPrice - c.price)))}</span>` : '');
    fillCmpBtn(c);
    $('#mMonth').textContent = d.perMonth(fmt(monthly(c.price, credit.defaultMonths)));
    const rows = [
      [d.spec.year, c.year], [d.spec.mileage, c.km ? c.km.toLocaleString('ru-RU') + ' ' + d.km : d.isNew],
      [d.spec.body, d.bodyOne[c.body]], [d.spec.engine, word(c.engine)], [d.spec.gear, word(c.gear)],
      [d.spec.drive, word(c.drive)], [d.spec.color, word(c.color)]
    ].filter((r) => r[1]);
    $('#mSpecs').innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
    $('#mWa').href = waUrl(d.waCar(`${c.name} ${c.year}, ${fmt(c.price)}`));
  };
  const openModal = (c, from) => {
    clearTimeout(closeTimer);
    modalCar = c; lastFocus = from || document.activeElement;
    fillModal(c);
    modal.hidden = false;
    resetTrack();
    updateArrows();
    setUrl(c);
    updateBar();
    document.body.classList.add('is-locked');
    requestAnimationFrame(() => requestAnimationFrame(() => modal.classList.add('is-open')));
    $('.modal__x', modal).focus({ preventScroll: true });
  };
  const closeModal = () => {
    if (modal.hidden) return;
    modal.classList.remove('is-open');
    document.body.classList.remove('is-locked');
    setUrl(null);
    closeTimer = setTimeout(() => { modal.hidden = true; modalCar = null; updateBar(); }, 380);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  };
  modal.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (modal.hidden) return;
    if (e.key === 'Escape') closeModal();
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !/input|select|textarea/i.test(e.target.tagName)) {
      goSlide(slideNow + (e.key === 'ArrowRight' ? 1 : -1));
    }
    if (e.key === 'Tab') { // фокус не уходит из окна
      const f = $$('a[href], button:not([disabled])', modal);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  $('#mFav').addEventListener('click', () => { if (modalCar) toggleFav(modalCar, $('#mFav')); });
  let mCmpTimer = 0;
  const fillCmpBtn = (c) => {
    clearTimeout(mCmpTimer);
    const on = cmp.includes(c.slug);
    $('#mCmp').setAttribute('aria-pressed', String(on));
    $('#mCmpText').textContent = on ? t().cmpIn : t().cmpAdd;
  };
  $('#mCmp').addEventListener('click', () => {
    if (!modalCar) return;
    if (!toggleCmp(modalCar)) { // уже 3 машины
      $('#mCmpText').textContent = t().cmpMax;
      clearTimeout(mCmpTimer);
      mCmpTimer = setTimeout(() => modalCar && fillCmpBtn(modalCar), 2200);
    }
  });

  /* ---------- Сравнение машин ---------- */
  const MAXC = 3;
  const cmpEl = $('#cmp'), cmpBar = $('#cmpbar'), cmpTable = $('#cmpTable');
  let cmpTimer = 0, cmpFocus = null, warnTimer = 0;
  const saveCmp = () => { try { localStorage.setItem('ra:cmp', JSON.stringify(cmp)); } catch (e) {} };
  const cmpCars = () => cmp.map((s) => cars.find((c) => c.slug === s)).filter(Boolean);
  const renderCmpBar = (warn) => {
    const n = loading ? 0 : cmpCars().length, d = t();
    cmpBar.classList.toggle('is-shown', n > 0);
    $('#cmpOpen').disabled = n < 2;
    clearTimeout(warnTimer);
    cmpBar.classList.toggle('is-warn', !!warn);
    $('#cmpTxt').textContent = warn || (n < 2 ? d.cmpOne : d.cmpN(n));
    if (warn) warnTimer = setTimeout(() => renderCmpBar(), 2400);
  };
  function syncCmp() {
    if (!loading) {
      const before = cmp.length;
      cmp = cmp.filter((s) => cars.some((c) => c.slug === s && c.status !== 'sold'));
      if (cmp.length !== before) saveCmp();
    }
    $$('.car', carsEl).forEach((el) => {
      const b = $('.car__cmp', el); if (!b) return;
      const c = cars.find((x) => x.id === el.dataset.id);
      b.setAttribute('aria-pressed', String(!!c && cmp.includes(c.slug)));
    });
    if (modalCar) fillCmpBtn(modalCar);
    renderCmpBar();
    if (!cmpEl.hidden) { if (cmpCars().length >= 2) renderCmpTable(); else closeCmp(); }
  }
  // true — получилось, false — уже 3 машины
  function toggleCmp(c) {
    const i = cmp.indexOf(c.slug);
    if (i >= 0) cmp.splice(i, 1);
    else if (cmp.length >= MAXC) { renderCmpBar(t().cmpMax); return false; }
    else cmp.push(c.slug);
    saveCmp(); syncCmp();
    return true;
  }
  function renderCmpTable() {
    const list = cmpCars(), d = t();
    const mon = (c) => monthly(c.price, credit.defaultMonths);
    const pick = (f, better) => { const v = list.map(f); const b = v.reduce((a, x) => (better(x, a) ? x : a)); return v.every((x) => x === b) ? null : b; };
    const best = {
      price: pick((c) => c.price, (x, a) => x < a), year: pick((c) => c.year, (x, a) => x > a),
      km: pick((c) => c.km, (x, a) => x < a), month: pick(mon, (x, a) => x < a)
    };
    const row = (label, f, key, raw) => `<tr><th scope="row" class="cmp__lbl">${esc(label)}</th>${list.map((c) => {
      const hit = key && best[key] !== null && raw(c) === best[key];
      return `<td${hit ? ' class="is-best"' : ''}>${f(c)}</td>`;
    }).join('')}</tr>`;
    cmpTable.style.setProperty('--n', list.length);
    cmpTable.innerHTML = `<thead><tr><th class="cmp__lbl"><span class="sr">${esc(d.cmpTitle)}</span></th>${list.map((c) =>
      `<th scope="col"><div class="cmp__pic">${picHTML(c)}</div><p class="cmp__name">${esc(c.name)}</p></th>`).join('')}</tr></thead><tbody>` +
      row(d.cmpPrice, (c) => `<b class="cmp__price">${fmt(c.price)}</b>${isDrop(c) ? ` <s class="car__old">${fmt(c.oldPrice)}</s>` : ''}`, 'price', (c) => c.price) +
      row(d.cmpMonth, (c) => `≈ ${fmt(mon(c))}`, 'month', mon) +
      row(d.spec.year, (c) => esc(c.year || '—'), 'year', (c) => c.year) +
      row(d.spec.mileage, (c) => esc(c.km ? c.km.toLocaleString('ru-RU') + ' ' + d.km : d.isNew), 'km', (c) => c.km) +
      row(d.spec.body, (c) => esc(d.bodyOne[c.body] || '—')) +
      row(d.spec.engine, (c) => esc(word(c.engine) || '—')) +
      row(d.spec.gear, (c) => esc(word(c.gear) || '—')) +
      row(d.spec.drive, (c) => esc(word(c.drive) || '—')) +
      row(d.spec.color, (c) => esc(word(c.color) || '—')) +
      `<tr class="cmp__acts-row"><th class="cmp__lbl"></th>${list.map((c) => `<td><div class="cmp__acts">
        <button type="button" class="btn btn--ghost btn--small" data-cmore="${esc(c.slug)}">${esc(d.cmpMore)}</button>
        <button type="button" class="cmp__rm" data-crm="${esc(c.slug)}">${esc(d.cmpRemove)}</button></div></td>`).join('')}</tr></tbody>`;
  }
  const openCmp = () => {
    if (cmpCars().length < 2) return;
    clearTimeout(cmpTimer);
    cmpFocus = document.activeElement;
    renderCmpTable();
    cmpEl.hidden = false;
    $('.cmp__scroll', cmpEl).scrollLeft = 0;
    document.body.classList.add('is-locked');
    updateBar();
    requestAnimationFrame(() => requestAnimationFrame(() => cmpEl.classList.add('is-open')));
    $('.modal__x', cmpEl).focus({ preventScroll: true });
  };
  function closeCmp(keepLock) {
    if (cmpEl.hidden) return;
    cmpEl.classList.remove('is-open');
    if (!keepLock) document.body.classList.remove('is-locked');
    cmpTimer = setTimeout(() => { cmpEl.hidden = true; updateBar(); }, 380);
    if (!keepLock && cmpFocus && document.contains(cmpFocus)) cmpFocus.focus({ preventScroll: true });
  }
  $('#cmpOpen').addEventListener('click', openCmp);
  $('#cmpClear').addEventListener('click', () => { cmp = []; saveCmp(); syncCmp(); });
  cmpEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-cclose]')) { closeCmp(); return; }
    const more = e.target.closest('[data-cmore]');
    if (more) {
      const c = cars.find((x) => x.slug === more.dataset.cmore);
      if (!c) return;
      closeCmp(true);
      openModal(c, $('#cmpOpen'));
      return;
    }
    const rm = e.target.closest('[data-crm]');
    if (rm) { const c = cars.find((x) => x.slug === rm.dataset.crm); if (c) toggleCmp(c); }
  });
  document.addEventListener('keydown', (e) => {
    if (cmpEl.hidden) return;
    if (e.key === 'Escape') closeCmp();
    if (e.key === 'Tab') {
      const f = $$('button:not([disabled])', cmpEl);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  // «Поделиться»: на телефоне — системное меню (WhatsApp, Telegram…), на компьютере — копируем ссылку
  const copyOld = (text) => new Promise((ok, fail) => {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? ok() : fail(); } catch (e) { fail(e); }
      ta.remove();
  });
  // сначала современный способ, если браузер не разрешил — старый
  const copyText = (text) => (navigator.clipboard && window.isSecureContext
    ? navigator.clipboard.writeText(text).catch(() => copyOld(text))
    : copyOld(text));
  const shareField = $('#mShareField');
  $('#mShare').addEventListener('click', () => {
    if (!modalCar) return;
    const c = modalCar, url = carUrl(c), d = t();
    if (navigator.share && matchMedia('(hover: none)').matches) {
      navigator.share({ title: `${c.name} ${c.year}`, text: d.shareText(`${c.name} ${c.year}, ${fmt(c.price)}`), url }).catch(() => {});
      return;
    }
    copyText(url).then(() => {
      $('#mShareText').textContent = d.copied;
      $('#mShare').classList.add('is-done');
      clearTimeout(shareTimer);
      shareTimer = setTimeout(() => { $('#mShareText').textContent = t().share; $('#mShare').classList.remove('is-done'); }, 2200);
    }).catch(() => { // скопировать не дали — показываем ссылку, её можно скопировать руками
      shareField.hidden = false;
      shareField.value = url;
      shareField.focus();
      shareField.select();
    });
  });
  // Открыли сайт по ссылке на машину (…?car=toyota-camry-2021) — сразу показываем её
  let urlTried = false;
  const openFromUrl = () => {
    const slug = new URLSearchParams(location.search).get('car');
    if (!slug || urlTried) return;
    const c = cars.find((x) => x.slug === slug);
    if (!c) return;
    urlTried = true;
    if (c.status === 'sold') { setUrl(null); return; }
    openModal(c, null);
  };

  $('#mCalc').addEventListener('click', () => {
    if (!modalCar) return;
    const p = $('#cPrice');
    p.value = Math.min(+p.max, Math.max(+p.min, Math.round(modalCar.price / 10000) * 10000));
    closeModal();
    calc(true);
    setTimeout(() => goTo('credit'), 120);
  });

  /* ---------- Калькулятор ---------- */
  const cPrice = $('#cPrice'), cDown = $('#cDown');
  let months = credit.defaultMonths;
  const renderTerms = () => {
    $('#terms').innerHTML = credit.months.map((m) =>
      `<button type="button" class="chip" role="radio" data-m="${m}" aria-checked="${m === months}" aria-pressed="${m === months}">${esc(t().months(m))}</button>`).join('');
  };
  $('#terms').addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    months = +b.dataset.m; renderTerms(); calc(true);
  });
  const fill = (inp) => inp.style.setProperty('--p', ((inp.value - inp.min) / (inp.max - inp.min)) * 100 + '%');
  // число плавно «докручивается» до нового значения (по времени, а не по кадрам)
  const outEl = $('#cMonthly');
  let shownPay = 0, payAnim = 0;
  const animatePay = (to, animate) => {
    cancelAnimationFrame(payAnim);
    if (!animate || reduced) { shownPay = to; outEl.textContent = fmt(to); return; }
    const from = shownPay, t0 = performance.now(), dur = 450;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      shownPay = from + (to - from) * (1 - Math.pow(1 - p, 3));
      outEl.textContent = fmt(p < 1 ? Math.round(shownPay / 100) * 100 : to);
      if (p < 1) payAnim = requestAnimationFrame(step);
    };
    payAnim = requestAnimationFrame(step);
  };
  let lastCalc = {};
  const calc = (animate) => {
    const price = +cPrice.value, pct = +cDown.value;
    const down = Math.round(price * pct / 100);
    const pay = monthly(price - down, months);
    $('#cPriceOut').textContent = fmt(price);
    $('#cDownOut').textContent = t().down(pct, fmt(down));
    $('#cNote').textContent = t().calcNote(credit.rate, fmt(price - down));
    fill(cPrice); fill(cDown);
    animatePay(pay, animate);
    lastCalc = { price, down, pay };
    updateWa();
  };
  cPrice.addEventListener('input', () => calc(false));
  cDown.addEventListener('input', () => calc(false));

  /* ---------- WhatsApp ---------- */
  const waUrl = (text) => `https://wa.me/${digits(CFG.whatsapp)}?text=${encodeURIComponent(text)}`;
  const updateWa = () => {
    $$('[data-wa="general"]').forEach((a) => { a.href = waUrl(t().waHello); });
    $$('[data-wa="credit"]').forEach((a) => {
      a.href = waUrl(t().waCredit(fmt(lastCalc.price || 0), fmt(lastCalc.down || 0), months, fmt(lastCalc.pay || 0)));
    });
  };

  /* ---------- Форма «Продать авто» ---------- */
  const form = $('#sellForm');
  const phoneMask = (v) => {
    let d = digits(v);
    if (d.startsWith('8')) d = '7' + d.slice(1);
    if (d && !d.startsWith('7')) d = '7' + d;
    // номер без +7: «701…», «705…» — после кода страны 0 не бывает, значит 7 здесь часть номера
    if (d.startsWith('70')) d = '7' + d;
    d = d.slice(0, 11);
    if (!d) return '';
    let s = '+7';
    if (d.length > 1) s += ' (' + d.slice(1, 4);
    if (d.length >= 4) s += ')';
    if (d.length > 4) s += ' ' + d.slice(4, 7);
    if (d.length > 7) s += '-' + d.slice(7, 9);
    if (d.length > 9) s += '-' + d.slice(9, 11);
    return s;
  };
  form.phone.addEventListener('input', () => { form.phone.value = phoneMask(form.phone.value); });
  // набрали 10 цифр без +7 («777 242 13 44») — дописываем код страны, когда человек ушёл с поля
  form.phone.addEventListener('blur', () => { const d = digits(form.phone.value); if (d.length === 10) form.phone.value = phoneMask('7' + d); });
  form.year.addEventListener('input', () => { form.year.value = digits(form.year.value).slice(0, 4); });
  form.want.addEventListener('input', () => {
    const d = digits(form.want.value).slice(0, 11);
    form.want.value = d ? Number(d).toLocaleString('ru-RU').replace(/\s/g, ' ') : '';
  });
  const checks = {
    car: (v) => v.trim().length >= 2,
    year: (v) => +v >= 1990 && +v <= new Date().getFullYear() + 1,
    phone: (v) => digits(v).length === 11
  };
  const validate = (name) => {
    const ok = checks[name](form[name].value);
    form[name].closest('.field').classList.toggle('is-bad', !ok);
    form[name].setAttribute('aria-invalid', String(!ok));
    return ok;
  };
  Object.keys(checks).forEach((n) => form[n].addEventListener('blur', () => { if (form[n].value) validate(n); }));
  Object.keys(checks).forEach((n) => form[n].addEventListener('input', () => {
    if (form[n].closest('.field').classList.contains('is-bad')) validate(n);
  }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (digits(form.phone.value).length === 10) form.phone.value = phoneMask('7' + digits(form.phone.value));
    const bad = Object.keys(checks).filter((n) => !validate(n));
    if (bad.length) { form[bad[0]].focus(); return; }
    const url = waUrl(t().waSell({ car: form.car.value.trim(), year: form.year.value, want: form.want.value, phone: form.phone.value }));
    $('.form__ok', form).hidden = false;
    window.open(url, '_blank', 'noopener');
  });

  /* ---------- Машина на главной: приезжает после загрузки страницы ---------- */
  // Пока у сцены нет класса is-ready, машина ждёт за правым краем экрана, все её анимации стоят на паузе.
  (() => {
    const stage = $('.stage'), car = $('#heroCar');
    if (!stage || !car) return;
    let done = false;
    // старт ровно за правым краем экрана: машина приезжает сразу, без пустой паузы, и путь одинаковый на любом экране
    const place = () => {
      if (done) return;
      const left = stage.getBoundingClientRect().left + car.offsetLeft;
      car.style.setProperty('--from', `${Math.ceil(window.innerWidth - left + 12)}px`);
    };
    // запуск через два кадра: браузер успевает нарисовать машину за краем до того, как она поедет
    const start = () => {
      if (done) return;
      place(); done = true;
      requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add('is-ready')));
    };
    place();
    window.addEventListener('resize', place);
    if (reduced) { start(); return; }
    const afterLoad = () => setTimeout(start, 350);
    if (document.readyState === 'complete') afterLoad();
    else window.addEventListener('load', afterLoad, { once: true });
    setTimeout(start, 3500); // запасной таймер: если что-то долго грузится, машина всё равно приедет
  })();

  /* ---------- Машина на главной уезжает при прокрутке вниз ---------- */
  (() => {
    const go = $('#heroGo'), stage = $('.stage');
    if (!go || !stage || reduced) return;
    const rolls = $$('.hcar__roll', go);
    let from = 0, len = 1, target = 0, cur = 0, raf = 0, prev = 0;
    // отъезд начинается, когда машина поднялась примерно до середины экрана (на телефоне она ниже),
    // и растянут почти на целый экран прокрутки — уезжает не спеша
    const measure = () => {
      const top = stage.getBoundingClientRect().top + window.scrollY;
      from = Math.max(0, top - window.innerHeight * 0.5);
      len = window.innerHeight * 0.85;
    };
    const paint = (p) => {
      if (p < 0.0005) { go.style.transform = go.style.opacity = ''; rolls.forEach((r) => { r.style.transform = ''; }); return; }
      const w = go.offsetWidth;
      const x = -p * p * w * 1.3;                 // разгон: сначала медленно, потом быстрее
      const lift = Math.min(1, p * 4) * 0.7;      // нос чуть приподнимается на старте
      go.style.transform = `translateX(${x.toFixed(1)}px) rotate(${lift.toFixed(2)}deg)`;
      go.style.opacity = p > 0.7 ? String(Math.max(0, 1 - (p - 0.7) / 0.3)) : '';
      const deg = (x / (w / 420)) / (2 * Math.PI * 33) * 360; // колёса катятся без проскальзывания
      rolls.forEach((r) => { r.style.transform = `rotate(${deg.toFixed(1)}deg)`; });
    };
    // машина не дёргается вслед за пальцем, а мягко догоняет нужное положение
    // скорость догоняния одинакова на экранах 60 и 120 Гц: ~1 с до места
    const loop = (now) => {
      const dt = prev ? Math.min(100, now - prev) : 16.7;
      prev = now;
      cur += (target - cur) * (1 - Math.pow(0.93, dt / 16.7));
      if (Math.abs(target - cur) < 0.0008) cur = target;
      paint(cur);
      raf = cur !== target ? requestAnimationFrame(loop) : 0;
      if (!raf) prev = 0;
    };
    const update = () => {
      target = Math.min(1, Math.max(0, (window.scrollY - from) / len));
      if (!raf && target !== cur) raf = requestAnimationFrame(loop);
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', () => { measure(); update(); });
    measure(); update();
  })();

  /* ---------- Форма «Не нашли? Подберём» ---------- */
  const pickForm = $('#pickForm');
  function fillPickBodies() {
    [...pickForm.body.options].forEach((o) => { if (o.value && t().bodyOne[o.value]) o.textContent = t().bodyOne[o.value]; });
  }
  fillPickBodies();
  pickForm.budget.addEventListener('input', () => {
    const d = digits(pickForm.budget.value).slice(0, 11);
    pickForm.budget.value = d ? Number(d).toLocaleString('ru-RU').replace(/\s/g, ' ') : '';
  });
  const wishOk = () => {
    const ok = pickForm.wish.value.trim().length >= 2;
    pickForm.wish.closest('.field').classList.toggle('is-bad', !ok);
    pickForm.wish.setAttribute('aria-invalid', String(!ok));
    return ok;
  };
  pickForm.wish.addEventListener('input', () => { if (pickForm.wish.closest('.field').classList.contains('is-bad')) wishOk(); });
  pickForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!wishOk()) { pickForm.wish.focus(); return; }
    const b = pickForm.body.value;
    const url = waUrl(t().waPick({ wish: pickForm.wish.value.trim(), budget: pickForm.budget.value, body: b ? t().bodyOne[b] : '' }));
    $('.form__ok', pickForm).hidden = false;
    window.open(url, '_blank', 'noopener');
  });
  // из пустого каталога: переносим в форму то, что человек уже выбрал в фильтрах
  function goToPick() {
    const wish = [fBrand !== 'all' ? fBrand : '', query.trim()].filter(Boolean).join(' ');
    if (wish && !pickForm.wish.value) pickForm.wish.value = wish;
    if (fBody !== 'all') pickForm.body.value = fBody;
    const cap = { p1: 8e6, p2: 15e6 }[fPrice];
    if (cap && !pickForm.budget.value) pickForm.budget.value = cap.toLocaleString('ru-RU').replace(/\s/g, ' ');
    goTo('pickReq');
    setTimeout(() => pickForm.wish.focus({ preventScroll: true }), 1300);
  }

  /* ---------- Дорога «Продать авто»: машинка едет при прокрутке ---------- */
  const road = $('#road'), fillEl = $('#roadFill'), roadCar = $('#roadCar');
  const steps = $$('.step', road);
  let target = 0, current = 0, roadRaf = 0, lastT = 0;
  let stops = steps.map((_, i) => i / (steps.length - 1));
  // на телефоне дорога вертикальная: тянем её только до точки последнего шага, а доли считаем по высоте шагов
  const measureRoad = () => {
    const track = fillEl.parentNode;
    if (matchMedia('(max-width: 760px)').matches) {
      const last = steps[steps.length - 1];
      track.style.bottom = road.clientHeight - last.offsetTop - 13 + 'px';
      const h = last.offsetTop || 1;
      stops = steps.map((st) => st.offsetTop / h);
    } else {
      track.style.bottom = '';
      stops = steps.map((_, i) => i / (steps.length - 1));
    }
  };
  const roadTarget = () => {
    const r = road.getBoundingClientRect();
    const vh = window.innerHeight;
    const vertical = matchMedia('(max-width: 760px)').matches;
    // начинаем, когда блок поднялся до 85% экрана; заканчиваем, когда он у 35%
    const start = vh * 0.85, end = vertical ? vh * 0.35 - r.height * 0.75 : vh * 0.4;
    return Math.min(1, Math.max(0, (start - r.top) / (start - end)));
  };
  const drawRoad = () => {
    const vertical = matchMedia('(max-width: 760px)').matches;
    fillEl.style.transform = vertical ? `scaleY(${current})` : `scaleX(${current})`;
    if (!vertical) {
      roadCar.style.transform = `translateX(${current * fillEl.parentNode.clientWidth}px)`;
    }
    // шаг загорается, когда линия (или машинка) доехала до его точки
    steps.forEach((s, i) => s.classList.toggle('is-on', current >= stops[i] - 0.01));
  };
  const tickRoad = (now) => {
    const dt = Math.min(64, now - (lastT || now)); lastT = now;
    // плавное «догоняние» цели, скорость не зависит от частоты экрана
    current += (target - current) * (1 - Math.exp(-dt / 160));
    if (Math.abs(target - current) < 0.001) current = target;
    drawRoad();
    roadRaf = current !== target ? requestAnimationFrame(tickRoad) : 0;
    if (!roadRaf) lastT = 0;
  };
  const onScrollRoad = () => {
    target = roadTarget();
    if (reduced) { current = target; drawRoad(); return; }
    if (!roadRaf) roadRaf = requestAnimationFrame(tickRoad);
  };

  /* ---------- Нижняя панель на телефоне ---------- */
  const bar = $('#mbar');
  const phoneDigits = digits(CFG.phone);
  if (phoneDigits.length >= 10) {
    const tel = 'tel:+' + (phoneDigits.length === 10 ? '7' + phoneDigits : phoneDigits);
    $('#callBtn').href = tel;
    $('#phoneLink').href = tel;
    $('#phoneLink').textContent = CFG.phone;
    $('#phoneRow').hidden = false;
  } else $('#callBtn').hidden = true;
  let contactsSeen = false;
  if (io) new IntersectionObserver((en) => { contactsSeen = en[0].isIntersecting; updateBar(); }, { threshold: 0.15 }).observe($('#contacts'));
  // панель появляется, когда первый экран с его кнопками уехал вверх, и прячется у контактов и в окне машины
  function updateBar() {
    const show = window.scrollY > window.innerHeight * 0.6 && !contactsSeen && modal.hidden && cmpEl.hidden && !nav.classList.contains('is-open');
    bar.classList.toggle('is-shown', show);
  }

  /* ---------- Карта и ссылки 2ГИС ---------- */
  const m = CFG.map || {};
  if (m.lat && m.lon) {
    const dx = 0.006, dy = 0.0032;
    $('#mapFrame').src = `https://www.openstreetmap.org/export/embed.html?bbox=${m.lon - dx},${m.lat - dy},${m.lon + dx},${m.lat + dy}&layer=mapnik`;
  }
  if (CFG.gis) {
    $('#heroRating').href = CFG.gis + '/tab/reviews';
    $('#rating').href = CFG.gis + '/tab/reviews';
    const id = (CFG.gis.match(/firm\/(\d+)/) || [])[1];
    $('#gisRoute').href = id && m.lat ? `https://2gis.kz/astana/directions/points/%7C${m.lon}%2C${m.lat}%3B${id}` : CFG.gis;
  }

  /* ---------- Запуск ---------- */
  applyLang();
  renderTerms();
  calc(false);
  onScrollHeader();
  measureRoad();
  onScrollRoad();
  window.addEventListener('scroll', () => { onScrollHeader(); onScrollRoad(); updateBar(); }, { passive: true });
  renderBrands();
  renderFavBtn();
  updateBar();
  syncCmp();
  openFromUrl();
  window.addEventListener('resize', () => { measureRoad(); onScrollRoad(); drawRoad(); });
  if (document.fonts) document.fonts.ready.then(() => { measureRoad(); drawRoad(); });
})();
