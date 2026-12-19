/* Пароль на вход в демо-сайт.
   Это «замок на двери», а не сейф: сайт статический (GitHub Pages), поэтому знающий человек может его обойти.
   Сам пароль здесь не хранится, только его отпечаток SHA-256. Сменить пароль:
     printf 'НОВЫЙ_ПАРОЛЬ' | shasum -a 256
   и вставить результат в HASH ниже (у всех, кто уже входил, сайт спросит новый пароль).
   Подключается в <head> до стилей, чтобы сайт не мелькал до ввода пароля. */
(() => {
  'use strict';
  const HASH = '5c505da502ecf790fd690a48dd5806acf511e3503fe433a920d0307daf0f43e3';
  const LS = 'ra:pass';
  const root = document.documentElement;
  let saved = '';
  try { saved = localStorage.getItem(LS) || ''; } catch (e) {}
  if (saved === HASH) return;

  root.classList.add('ra-locked');
  const css = document.createElement('style');
  css.textContent = `
    html.ra-locked, html.ra-locked body { overflow: hidden; }
    html.ra-locked body > :not(#gate) { visibility: hidden; }
    #gate { position: fixed; inset: 0; z-index: 9999; display: grid; place-items: center; padding: 24px;
      background: radial-gradient(90% 60% at 50% 0%, #15263a 0%, transparent 65%), #0c0f13; color: #edf1f6;
      font: 400 16px/1.5 'Geologica', system-ui, -apple-system, sans-serif; -webkit-tap-highlight-color: transparent;
      touch-action: none; overscroll-behavior: contain;
      transition: opacity .5s cubic-bezier(0.23, 1, 0.32, 1); }
    #gate.is-out { opacity: 0; pointer-events: none; }
    #gate * { box-sizing: border-box; }
    .gate__box { width: min(360px, 100%); text-align: center; animation: gateIn .6s cubic-bezier(0.23, 1, 0.32, 1) both; }
    @keyframes gateIn { from { opacity: 0; transform: translateY(10px) scale(.98); } }
    .gate__logo { display: inline-flex; align-items: center; gap: 10px; font-weight: 700; font-size: 15px; letter-spacing: .08em; margin-bottom: 26px; }
    .gate__logo svg { width: 38px; height: 38px; }
    .gate__logo b { color: #4d9ff2; font-weight: 600; }
    .gate__t { font-size: clamp(24px, 6vw, 30px); font-weight: 700; letter-spacing: -.02em; line-height: 1.15; margin: 0 0 8px; text-wrap: balance; }
    .gate__s { color: #9ba8b8; margin: 0 0 22px; }
    .gate__f { display: grid; gap: 10px; }
    .gate__in { width: 100%; height: 54px; border-radius: 14px; border: 1px solid rgba(196, 214, 236, .14); background: #161b22; color: inherit;
      font: inherit; font-size: 17px; text-align: center; letter-spacing: .06em; outline: none; caret-color: #4d9ff2;
      transition: border-color .15s, box-shadow .15s; }
    .gate__in::placeholder { color: #66727f; letter-spacing: 0; }
    .gate__in:focus { border-color: #4d9ff2; box-shadow: 0 0 0 3px rgba(77, 159, 242, .2); outline: none; }
    .gate__f.is-bad .gate__in { border-color: #ff7a7a; }
    .gate__f.is-shake { animation: gateShake .4s cubic-bezier(.36, .07, .19, .97); }
    @keyframes gateShake { 20%, 60% { transform: translateX(-7px); } 40%, 80% { transform: translateX(7px); } }
    .gate__btn { height: 54px; border: 0; border-radius: 999px; background: #4d9ff2; color: #06111d; font: inherit; font-size: 17px; font-weight: 700;
      cursor: pointer; transition: background-color .15s, transform .12s cubic-bezier(0.23, 1, 0.32, 1); box-shadow: 0 10px 30px -10px rgba(77, 159, 242, .6); }
    .gate__btn:active { transform: scale(.97); }
    .gate__btn:focus-visible, .gate__lang button:focus-visible { outline: 2px solid #4d9ff2; outline-offset: 3px; }
    .gate__err { min-height: 22px; color: #ff9b9b; font-size: 14px; margin: 2px 0 0; }
    .gate__lang { display: inline-flex; gap: 4px; margin-top: 18px; padding: 4px; border-radius: 999px; border: 1px solid rgba(196, 214, 236, .12); }
    .gate__lang button { min-width: 48px; min-height: 36px; border: 0; border-radius: 999px; background: none; color: #9ba8b8; font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }
    .gate__lang button[aria-pressed="true"] { background: #1d232c; color: #edf1f6; }
    @media (hover: hover) {
      .gate__btn:hover { background: #66aef5; }
      .gate__lang button:hover { color: #edf1f6; }
    }
    @media (prefers-reduced-motion: reduce) {
      .gate__box { animation: none; }
      .gate__f.is-shake { animation: none; }
    }`;
  document.head.appendChild(css);

  const T = {
    ru: { t: 'Демо-версия сайта', s: 'Вход по паролю', ph: 'Пароль', go: 'Войти', bad: 'Неверный пароль', empty: 'Введите пароль' },
    kk: { t: 'Сайттың демо-нұсқасы', s: 'Құпия сөзбен кіру', ph: 'Құпия сөз', go: 'Кіру', bad: 'Құпия сөз қате', empty: 'Құпия сөзді енгізіңіз' }
  };
  let lang = 'ru';
  try { if (localStorage.getItem('ra:lang') === 'kk') lang = 'kk'; } catch (e) {}

  const sha = async (s) => {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  };

  const build = () => {
    const g = document.createElement('div');
    g.id = 'gate';
    g.setAttribute('role', 'dialog');
    g.setAttribute('aria-modal', 'true');
    g.setAttribute('aria-labelledby', 'gateT');
    g.innerHTML = `
      <div class="gate__box">
        <div class="gate__logo">
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="18.5" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".35"/>
            <path d="M7 24.5c3.5-.4 5.2-1 7-3.6 1.6-2.3 3-3.5 6.4-3.5 3.6 0 5.2 1.3 7.4 4.1 1.1 1.4 2.6 2.4 5.2 3" fill="none" stroke="#4d9ff2" stroke-width="2.2" stroke-linecap="round"/>
            <path d="M9 28.5h22" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="4 3"/>
          </svg>
          <span>ROMAN<b> AVTO</b></span>
        </div>
        <h1 class="gate__t" id="gateT"></h1>
        <p class="gate__s" id="gateS"></p>
        <form class="gate__f" id="gateF" novalidate>
          <input class="gate__in" id="gateIn" type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go">
          <button class="gate__btn" id="gateGo" type="submit"></button>
          <p class="gate__err" id="gateErr" role="alert"></p>
        </form>
        <div class="gate__lang" role="group" aria-label="Язык / Тіл">
          <button type="button" data-l="ru">RU</button><button type="button" data-l="kk">KZ</button>
        </div>
      </div>`;
    document.body.appendChild(g);
    const $ = (id) => g.querySelector('#' + id);
    const form = $('gateF'), inp = $('gateIn'), err = $('gateErr');
    let errKey = '';
    const paint = () => {
      const t = T[lang];
      $('gateT').textContent = t.t; $('gateS').textContent = t.s;
      inp.placeholder = t.ph; inp.setAttribute('aria-label', t.ph);
      $('gateGo').textContent = t.go;
      err.textContent = errKey ? t[errKey] : '';
      g.querySelectorAll('[data-l]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.l === lang)));
      root.lang = lang === 'kk' ? 'kk' : 'ru';
    };
    paint();
    g.querySelector('.gate__lang').addEventListener('click', (e) => {
      const b = e.target.closest('[data-l]');
      if (!b) return;
      lang = b.dataset.l;
      // язык запоминается так же, как переключателем на сайте; сайт сам подхватит его после входа
      try { localStorage.setItem('ra:lang', lang); } catch (er) {}
      const siteBtn = document.querySelector(`.lang__btn[data-lang="${lang}"]`);
      if (siteBtn) siteBtn.click();
      paint();
    });
    inp.addEventListener('input', () => { form.classList.remove('is-bad'); errKey = ''; err.textContent = ''; });
    const fail = (k) => {
      errKey = k; paint();
      form.classList.add('is-bad');
      form.classList.remove('is-shake'); void form.offsetWidth; form.classList.add('is-shake');
      inp.focus(); inp.select();
    };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = inp.value.trim();
      if (!v) { fail('empty'); return; }
      let h = '';
      try { h = await sha(v); } catch (er) {}
      if (h !== HASH) { fail('bad'); return; }
      try { localStorage.setItem(LS, HASH); } catch (er) {}
      inp.blur();
      window.scrollTo(0, 0);
      root.classList.remove('ra-locked');
      g.classList.add('is-out');
      document.dispatchEvent(new Event('ra:unlock'));
      setTimeout(() => g.remove(), 600);
    });
    // фокус в поле только на компьютере: на телефоне клавиатура сразу закрыла бы пол-экрана
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) inp.focus();
  };
  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build, { once: true });
})();
