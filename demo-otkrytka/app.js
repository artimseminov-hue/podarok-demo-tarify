/* js\core.js */
/* =====================================================================
   ЯДРО ШАБЛОНА: общие помощники, навигация, музыка, замок, вибрация.
   Контент берётся из window.GIFT_CONTENT (его делает build.js из content.json).
   Обычно этот файл править не нужно — всё меняется в content.json.
   ===================================================================== */
(function () {
  'use strict';

  const G = (window.Gift = window.Gift || {});
  G.chapters = G.chapters || {};   // сюда регистрируются типы глав (js/chapters/*.js)
  const C = (G.content = window.GIFT_CONTENT || {});
  G.preview = !!window.GIFT_PREVIEW;
  const hasGsap = typeof window.gsap !== 'undefined';

  /* ---------- Режим «облегчённых эффектов» ----------
     Включается, если человек попросил меньше анимаций в системе
     или телефон явно слабый (мало ядер и памяти). */
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const weak = (navigator.hardwareConcurrency || 8) <= 4 && (navigator.deviceMemory || 8) <= 3;
  // Если телефон на мгновение «подвис», GSAP по умолчанию замедляет все анимации, и они могут
  // надолго застрять на полпути. Отключаем это: после паузы анимация сразу догоняет нужный момент.
  if (window.gsap) gsap.ticker.lagSmoothing(0);
  G.lite = reduced || weak || /[?&]lite\b/.test(location.search);
  G.reduced = reduced;
  if (G.lite) document.documentElement.classList.add('lite');

  /* ---------- Мелкие помощники ---------- */
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  G.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);
  // Текст с переносами строк: \n -> <br>
  G.escBr = s => G.esc(s).replace(/\n/g, '<br>');
  G.html = str => { const t = document.createElement('template'); t.innerHTML = str.trim(); return t.content.firstElementChild; };
  G.$ = (sel, root = document) => root.querySelector(sel);
  G.$$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  // Русские окончания: plural(5, ['день','дня','дней']) -> 'дней'
  G.plural = (n, forms) => {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  };

  // Дата начала отношений -> объект Date (в полночь) или null, если дата неверная.
  G.startDate = (() => {
    const s = String(C.startDate || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const [y, m, d] = s.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? dt : null;
  })();
  G.daysTogether = () => {
    if (!G.startDate) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(0, Math.round((today - G.startDate) / 86400000));
  };

  // Подставляет {days}, {daysWord}, {recipient}, {sender} в строку из content.json
  G.fill = s => {
    const days = G.daysTogether();
    return String(s ?? '')
      .replace(/\{days\}/g, days == null ? '' : days.toLocaleString('ru-RU'))
      .replace(/\{daysWord\}/g, days == null ? '' : G.plural(days, ['день', 'дня', 'дней']))
      .replace(/\{recipient\}/g, C.recipient || '')
      .replace(/\{sender\}/g, C.sender || '');
  };

  // Вибрация телефона (где поддерживается; на iPhone её нет — просто ничего не случится)
  G.vibrate = pattern => {
    if (C.haptics === false || G.reduced) return;
    // Браузер разрешает вибрацию только после первого касания
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try { navigator.vibrate && navigator.vibrate(pattern); } catch (e) { /* молча */ }
  };

  // Разбивает текст элемента на слова <span class="w"> (для появления по словам)
  G.splitWords = el => {
    if (!el || el.dataset.splitDone) return [];
    el.dataset.splitDone = '1';
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(part));
            else { const w = document.createElement('span'); w.className = 'w'; w.textContent = part; frag.appendChild(w); }
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el);
    return G.$$('.w', el);
  };

  // Группирует слова по строкам (по их высоте на экране) — для проявления письма построчно
  G.splitLines = el => {
    const words = G.splitWords(el);
    const lines = [];
    let top = null;
    words.forEach(w => {
      const t = w.offsetTop;
      if (top === null || Math.abs(t - top) > 4) { lines.push([]); top = t; }
      lines[lines.length - 1].push(w);
    });
    return lines;
  };

  // Плавное появление текста по словам во всех [data-split] внутри root
  G.revealText = (root, delay = 0.15) => {
    G.$$('[data-split]', root).forEach((el, i) => {
      const words = G.splitWords(el);
      if (!hasGsap || G.lite) return;
      gsap.from(words, { opacity: 0, y: 14, duration: 0.6, ease: 'power2.out', stagger: 0.035, delay: delay + i * 0.25 });
    });
    G.$$('[data-rise]', root).forEach((el, i) => {
      if (!hasGsap || G.lite) return;
      gsap.from(el, { opacity: 0, y: 24, duration: 0.8, ease: 'power3.out', delay: delay + 0.1 + i * 0.12 });
    });
  };

  // Маленький взрыв сердечек из точки (x, y) — для «вау»-моментов
  G.hearts = (x, y, n = 12) => {
    if (!hasGsap || G.reduced) return;
    for (let i = 0; i < n; i++) {
      const h = document.createElement('div');
      h.className = 'burst-heart';
      h.textContent = i % 3 ? '♥' : '✦';
      h.style.left = x + 'px'; h.style.top = y + 'px';
      document.body.appendChild(h);
      const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 90;
      gsap.fromTo(h, { x: 0, y: 0, scale: 0.4, opacity: 1 },
        { x: Math.cos(a) * r, y: Math.sin(a) * r - 40, scale: 0.8 + Math.random() * 0.8, opacity: 0,
          rotation: (Math.random() - 0.5) * 90, duration: 1 + Math.random() * 0.6, ease: 'power2.out', onComplete: () => h.remove() });
    }
  };

  // Заглушка, если фото нет или оно не загрузилось
  G.img = (src, alt = '', cls = '') => src
    ? `<img class="${cls}" src="${G.esc(src)}" alt="${G.esc(alt)}" decoding="async" draggable="false" onerror="this.classList.add('broken')">`
    : `<div class="${cls} img-placeholder"><span>✦</span>${G.esc(alt || 'здесь будет фото')}</div>`;

  // Подпись внизу («Сделано с любовью в @имя_бота»)
  G.footerHtml = () => {
    const f = C.footer || {};
    if (f.enabled === false) return '';
    const handle = G.esc(f.handle || '');
    const link = f.url ? `<a href="${G.esc(f.url)}" target="_blank" rel="noopener">${handle}</a>` : handle;
    return `<p class="credit">${G.esc(f.text || 'Сделано с любовью в')} ${link}</p>`;
  };

  // Предзагрузка фото следующей главы (чтобы не ждать при переходе)
  G.collectMedia = obj => {
    const out = [];
    const walk = v => {
      if (typeof v === 'string') { if (/^media\//.test(v)) out.push(v); }
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    walk(obj);
    return out;
  };
  const preloaded = new Set();
  G.preload = ch => {
    if (!ch) return;
    G.collectMedia(ch).forEach(src => {
      if (preloaded.has(src) || !/\.(webp|jpe?g|png|gif|avif)$/i.test(src)) return;
      preloaded.add(src);
      const i = new Image(); i.decoding = 'async'; i.src = src;
    });
  };

  /* ---------- Кнопка звука (музыка и эффекты — в js/audio.js) ---------- */
  const musicBtn = G.$('#musicBtn');
  const ICON_ON = '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>';
  const ICON_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
  function setupSoundButton() {
    if (!G.sound || (!G.sound.hasMusic && !G.sound.sfxOn)) return;   // нет ни музыки, ни эффектов — кнопки нет
    musicBtn.hidden = false;
    musicBtn.innerHTML = ICON_ON;
    musicBtn.addEventListener('click', () => { musicBtn.innerHTML = G.sound.toggle() ? ICON_OFF : ICON_ON; });
  }

  /* ---------- Список глав ----------
     Собирается в boot(), когда все типы глав уже зарегистрированы. */
  let list = [], numbered = [], total = 0;
  function buildList() {
    list = (Array.isArray(C.chapters) ? C.chapters : []).filter(ch => {
      if (G.chapters[ch.type]) return true;
      console.warn('Неизвестный тип главы:', ch.type);
      return false;
    });
    G.list = list;
    // Номера глав: обложка не считается, остальные — 1, 2, 3…
    numbered = list.filter(ch => ch.type !== 'cover' && ch.type !== 'previewEnd');
    total = numbered.length;
  }

  /* ---------- Навигация ---------- */
  const stage = G.$('#stage'), topbar = G.$('#topbar'), nav = G.$('#bottomNav');
  const prevBtn = G.$('#prevBtn'), nextBtn = G.$('#nextBtn');
  let index = -1, current = null, busy = false, started = false;

  function makeCtx(ch, i) {
    const cleanups = [];
    return {
      content: C, ch, index: i,
      number: numbered.indexOf(ch) + 1, total,
      lite: G.lite,
      next: () => go(index + 1), prev: () => go(index - 1),
      restart: () => go(0), start: startJourney,
      onLeave: fn => cleanups.push(fn),
      _cleanup: () => { cleanups.splice(0).forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); }
    };
  }

  function go(i, opts = {}) {
    if (busy || i < 0 || i >= list.length || i === index) return;
    const dir = i > index ? 1 : -1;
    const ch = list[i];
    const mod = G.chapters[ch.type];
    const ctx = makeCtx(ch, i);

    // Экран главы: отдельный прокручиваемый слой
    const screen = document.createElement('section');
    screen.className = `screen ch-${ch.type}`;
    screen.dataset.type = ch.type;
    const inner = document.createElement('div');
    inner.className = 'screen-inner';
    const body = mod.render(ch, ctx);
    if (typeof body === 'string') inner.innerHTML = body; else inner.appendChild(body);
    screen.appendChild(inner);
    stage.appendChild(screen);
    fitScreen(screen);

    const old = current;
    current = { screen, ch, ctx, mod };
    index = i;
    updateChrome();
    if (old) { try { old.mod.leave && old.mod.leave(old.screen, old.ch, old.ctx); } catch (e) { console.error(e); } old.ctx._cleanup(); }

    busy = true;
    // Переход берём из главы (её поле transition), иначе «fade»
    const type = opts.instant ? 'none' : (ch.transition || C.defaultTransition || 'fade');
    G.transition(old && old.screen, screen, type, dir).then(() => {
      busy = false;
      if (old) old.screen.remove();
      try { mod.enter && mod.enter(screen, ch, ctx); } catch (e) { console.error(e); }
      G.revealText(screen);
    });
    G.preload(list[i + 1]);
    if (G.bg) G.bg.kick(type === 'zoom' ? 1 : 0.4);
  }
  G.go = go;

  // Если глава не влезает над нижней панелью — уменьшаем фото и кружки (до 55%).
  // Не хватило и этого — глава прокручивается внутри себя.
  function fitScreen(screen) {
    if (screen.dataset.type === 'cover' || !screen.querySelector('.circle-wrap, .story-media .frame, .tl-photo')) return;
    let k = 1;
    screen.style.setProperty('--mk', 1);
    while (screen.scrollHeight > screen.clientHeight + 1 && k > 0.56) {
      k -= 0.05;
      screen.style.setProperty('--mk', k.toFixed(2));
    }
  }
  addEventListener('resize', () => { if (current) fitScreen(current.screen); });

  function updateChrome() {
    const ch = list[index];
    const isCover = ch.type === 'cover';
    topbar.hidden = isCover;
    nav.hidden = isCover;
    const n = numbered.indexOf(ch) + 1;
    G.$('#progressBar').style.width = (n > 0 ? (n / total) * 100 : 100) + '%';
    G.$('#progressLabel').textContent = n > 0 ? `${n} / ${total}` : '';
    prevBtn.disabled = index <= 0;
    nextBtn.disabled = index >= list.length - 1;
    G.$('#navHint').textContent = n === 1 && matchMedia('(pointer: coarse)').matches ? 'листай свайпом' : '';
    // Глава finale загружает three.js заранее, за 2 главы до себя
    const fin = list.findIndex(c => c.type === 'finale');
    if (fin >= 0 && index >= fin - 2 && G.loadThree) G.loadThree();
  }

  // Нажатие «Начать» на обложке (музыка уже играет — её включило «Открыть подарок»)
  function startJourney() {
    if (!started) { started = true; G.vibrate(30); }
    go(index + 1);
  }

  prevBtn.addEventListener('click', () => go(index - 1));
  nextBtn.addEventListener('click', () => go(index + 1));
  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    if (!G.$('#lock').hidden) return;
    if (e.key === 'ArrowRight') { list[index] && list[index].type === 'cover' ? startJourney() : go(index + 1); }
    if (e.key === 'ArrowLeft') go(index - 1);
  });

  // Свайп влево/вправо. Внутри [data-noswipe] (полароиды, карусель, скретч) свайп не листает главы.
  let sx = 0, sy = 0, st = 0, swipeOk = false;
  stage.addEventListener('touchstart', e => {
    const t = e.touches[0];
    swipeOk = e.touches.length === 1 && !e.target.closest('[data-noswipe]');
    sx = t.clientX; sy = t.clientY; st = Date.now();
  }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (!swipeOk) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Date.now() - st > 700 || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (list[index].type === 'cover') return;   // с обложки — только кнопкой «Начать»
    go(dx < 0 ? index + 1 : index - 1);
  }, { passive: true });

  // Общие кнопки внутри глав: data-action="next|prev|restart|start"
  stage.addEventListener('click', e => {
    const a = e.target.closest('[data-action]');
    if (!a) return;
    const act = a.dataset.action;
    if (act === 'next') go(index + 1);
    if (act === 'prev') go(index - 1);
    if (act === 'restart') go(0);
    if (act === 'start') startJourney();
  });

  /* ---------- Замок с паролем (сюрприз, а не защита!) ---------- */
  function normalize(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[\s.,\-\/\\:]+/g, ''); }
  function showLock(done) {
    const p = C.password;
    const lock = G.$('#lock');
    lock.hidden = false;
    lock.innerHTML = `
      <div class="lock-card">
        <div class="lock-icon"><svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg></div>
        <h2>${G.esc(p.title || 'Это только для тебя')}</h2>
        <p class="muted">${G.esc(p.hint || 'Введи нашу дату')}</p>
        <form class="lock-form" autocomplete="off">
          <input class="lock-input" inputmode="${G.esc(p.inputmode || 'text')}" placeholder="${G.esc(p.placeholder || '')}" aria-label="Ответ">
          <button class="button primary" type="submit">Открыть</button>
        </form>
        <p class="lock-error" aria-live="polite"></p>
      </div>`;
    const form = G.$('.lock-form', lock), input = G.$('.lock-input', lock), err = G.$('.lock-error', lock);
    const answers = [].concat(p.answer || []).map(normalize);
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (answers.includes(normalize(input.value))) {
        G.vibrate([20, 40, 20]);
        const finish = () => { lock.hidden = true; lock.innerHTML = ''; done(); };
        if (hasGsap) gsap.to(G.$('.lock-card', lock), { scale: 1.08, opacity: 0, duration: 0.5, ease: 'power2.in', onComplete: finish });
        else finish();
      } else {
        err.textContent = p.wrong || 'Почти! Попробуй ещё раз 💛';
        G.vibrate(80);
        if (hasGsap) gsap.fromTo(G.$('.lock-card', lock), { x: -10 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.3)' });
      }
    });
    setTimeout(() => input.focus(), 300);
  }
  G.showLock = showLock;

  /* ---------- Запуск ---------- */
  G.boot = () => {
    buildList();
    if (!list.length) {
      stage.innerHTML = '<div class="screen"><div class="screen-inner"><p>В content.json нет глав.</p></div></div>';
      return;
    }
    if (G.preview) {
      const wm = G.$('#watermark');
      wm.hidden = false;
      wm.innerHTML = '<span>превью</span>'.repeat(18);
    }
    if (G.sound) G.sound.prepare();
    setupSoundButton();
    // Загрузка → (замок) → «Нажми, чтобы открыть подарок» → интро → обложка. Всё это — в js/intro.js
    G.intro.run(() => go(0, { instant: false }));
  };
})();

;
/* js\audio.js */
/* =====================================================================
   ЗВУК: музыка + тихие звуковые эффекты (синтез Web Audio, без файлов).
   - Музыка: music.file в content.json; плавно стартует по «Открыть подарок»,
     в конце трека плавно затухает и начинается заново (music.loopFrom).
   - Эффекты: по умолчанию выключены, звучит только музыка. Включить: "sfx": true. Громкость ≈ 20–25% от музыки, в момент эффекта
     музыка чуть приглушается и возвращается (ducking).
   - Общая кнопка звука выключает и музыку, и эффекты.
   ===================================================================== */
(function () {
  'use strict';
  const G = window.Gift;
  const C = G.content;
  const M = C.music || {};

  /* --- Настройки, которые можно подкрутить --- */
  const SFX_LEVEL = 0.6;      // громкость эффектов относительно музыки (пики эффектов ≈ 20–25% от музыки)
  const FADE_IN = 1.6;        // с — плавный старт музыки
  const LOOP_FADE = 2.5;      // с — затухание перед повтором трека

  const musicVol = Math.min(1, Math.max(0, M.volume ?? 0.5));
  const S = (G.sound = { ready: false, muted: false, hasMusic: !!M.file, sfxOn: C.sfx === true });   // эффекты выключены, пока в content.json не написано "sfx": true
  let ctx = null, master, musicGain, sfxGain, noiseBuf, el = null, viaWebAudio = false, looping = false;

  /* ---------- Подготовка (на загрузке): трек начинает буферизоваться ---------- */
  S.prepare = () => {
    if (!M.file || el) return;
    el = new Audio();
    el.preload = 'auto';
    el.src = M.file;
    el.addEventListener('timeupdate', checkLoop);
    el.addEventListener('ended', () => restartLoop(true));
    S.el = el;
  };

  /* ---------- Включение по первому нажатию (обход запрета автоплея) ---------- */
  S.unlock = () => {
    if (S.ready) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      try {
        ctx = new AC();
        if (ctx.state === 'suspended') ctx.resume();
        master = ctx.createGain(); master.connect(ctx.destination);
        musicGain = ctx.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
        sfxGain = ctx.createGain(); sfxGain.gain.value = (S.hasMusic ? musicVol : 0.35) * SFX_LEVEL; sfxGain.connect(master);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        // Музыку пропускаем через Web Audio — так громкость работает и на iPhone.
        // Сайт, открытый файлом (file://), так не умеет — там остаётся обычная громкость.
        if (el && location.protocol !== 'file:') {
          ctx.createMediaElementSource(el).connect(musicGain);
          viaWebAudio = true;
        }
      } catch (e) { console.warn('Web Audio недоступен:', e); ctx = null; }
    }
    S.ready = true;
    S.ctx = ctx;
  };

  /* ---------- Музыка ---------- */
  const now = () => (ctx ? ctx.currentTime : 0);
  function setMusicVolume(v, time = 0.5) {
    if (viaWebAudio) {
      const g = musicGain.gain; g.cancelScheduledValues(now()); g.setValueAtTime(g.value, now()); g.linearRampToValueAtTime(v, now() + time);
    } else if (el && window.gsap) gsap.to(el, { volume: Math.min(1, v), duration: time });
    else if (el) el.volume = Math.min(1, v);
  }
  // Запуск с нужной секунды (для синхронизации интро с «дропом»)
  S.startMusic = (offset = 0) => {
    if (!el) return Promise.resolve(false);
    try { el.currentTime = offset; } catch (e) { /* ещё не загрузилось — сыграет с начала */ }
    if (!viaWebAudio) el.volume = 0;
    const p = el.play();
    setMusicVolume(S.muted ? 0 : musicVol, FADE_IN);
    return (p && p.then) ? p.then(() => true).catch(() => false) : Promise.resolve(true);
  };
  S.musicTime = () => (el ? el.currentTime : 0);
  S.musicPlaying = () => !!el && !el.paused && el.readyState >= 3;

  // Плавный повтор: перед концом трека затухание, затем снова с music.loopFrom
  function checkLoop() {
    if (!el || looping || !el.duration) return;
    const end = Math.min(el.duration, M.end || el.duration);
    if (el.currentTime > end - LOOP_FADE - 0.2) restartLoop(false);
  }
  function restartLoop(immediate) {
    if (!el || looping) return;
    looping = true;
    setMusicVolume(0, immediate ? 0.05 : LOOP_FADE);
    setTimeout(() => {
      try { el.currentTime = M.loopFrom || 0; } catch (e) { /* пусто */ }
      el.play().catch(() => {});
      setMusicVolume(S.muted ? 0 : musicVol, LOOP_FADE);
      setTimeout(() => { looping = false; }, LOOP_FADE * 1000);
    }, immediate ? 60 : LOOP_FADE * 1000);
  }

  // Приглушение музыки на время эффекта
  let duckTimer = 0;
  S.duck = (depth = 0.7, hold = 0.35) => {
    if (S.muted || !el || el.paused) return;
    setMusicVolume(musicVol * depth, 0.06);
    clearTimeout(duckTimer);
    duckTimer = setTimeout(() => setMusicVolume(musicVol, 0.5), hold * 1000);
  };
  // Видеокружок со звуком — музыку почти убираем
  G.duckMusic = on => { if (!S.muted && el) setMusicVolume(on ? musicVol * 0.12 : musicVol, 0.4); };

  // Общая кнопка звука
  S.toggle = () => {
    S.muted = !S.muted;
    if (master) { const g = master.gain; g.cancelScheduledValues(now()); g.setValueAtTime(g.value, now()); g.linearRampToValueAtTime(S.muted ? 0 : 1, now() + 0.3); }
    if (el) {
      if (S.muted) { setMusicVolume(0, 0.3); setTimeout(() => S.muted && el.pause(), 350); }
      else { el.play().catch(() => {}); setMusicVolume(musicVol, 0.8); }
    }
    return S.muted;
  };

  /* ---------- Синтез эффектов ---------- */
  const T = () => ctx.currentTime + 0.01;
  function out(pan) {
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(sfxGain); return p; }
    return sfxGain;
  }
  function gainEnv(t, attack, peak, decay, dest) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(dest);
    return g;
  }
  function noise(t, dur, dest) {
    const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    n.playbackRate.value = 0.8 + Math.random() * 0.4;
    n.connect(dest); n.start(t, Math.random()); n.stop(t + dur + 0.05);
    return n;
  }
  function osc(t, dur, type, f0, f1, dest) {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(dest); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  function filter(type, f0, f1, dur, t, q = 1, dest) {
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    f.connect(dest);
    return f;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);

  const SFX = {
    // Мягкий «динь» колокольчика
    ding() {
      const t = T();
      [[1, 0.32, 2.2], [2.01, 0.12, 1.4], [3.02, 0.06, 0.9], [4.17, 0.03, 0.6]].forEach(([k, a, d]) => {
        const g = gainEnv(t, 0.006, a, d, out());
        osc(t, d + 0.1, 'sine', 1046.5 * k, 0, g);
        osc(t, d + 0.1, 'sine', 1046.5 * k * 1.003, 0, g);
      });
      return [0.8, 0.6];
    },
    // Нарастающий низкий whoosh (полёт)
    whooshRise({ dur = 2.6 } = {}) {
      const t = T();
      const g = ctx.createGain(); g.connect(out());
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.45, t + dur * 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      noise(t, dur, filter('bandpass', 160, 1300, dur, t, 1.1, g));
      osc(t, dur, 'sine', 42, 85, gainEnv(t, dur * 0.6, 0.25, dur * 0.4, out()));
      return [0.85, dur];
    },
    // Короткий свист пролетающего фото
    whistle({ pitch = 1, pan = 0 } = {}) {
      const t = T(), d = 0.38;
      const g = gainEnv(t, d * 0.45, 0.2, d * 0.55, out(pan));
      noise(t, d, filter('bandpass', 1500 * pitch, 3200 * pitch, d, t, 7, g));
      return null;
    },
    // Мерцающий перезвон (сбор сердца)
    shimmer({ dur = 1.6 } = {}) {
      const t = T();
      const notes = [1046.5, 1174.7, 1318.5, 1568, 1760, 2093, 2349, 2637];
      for (let i = 0; i < 11; i++) {
        const tt = t + (i / 11) * dur + rnd(0, 0.06);
        const f = notes[Math.floor(Math.random() * notes.length)];
        const g = gainEnv(tt, 0.004, rnd(0.06, 0.11), 0.7, out(rnd(-0.6, 0.6)));
        osc(tt, 0.8, 'sine', f, 0, g); osc(tt, 0.5, 'sine', f * 2.01, 0, gainEnv(tt, 0.004, 0.025, 0.4, out()));
      }
      noise(t, dur, filter('highpass', 6000, 6000, dur, t, 0.7, gainEnv(t, dur * 0.5, 0.05, dur * 0.5, out())));
      return [0.85, dur];
    },
    // Обратный райзер перед вспышкой
    swell({ dur = 1 } = {}) {
      const t = T();
      const g = ctx.createGain(); g.connect(out());
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + dur); g.gain.setValueAtTime(0.0001, t + dur + 0.02);
      const f = filter('lowpass', 350, 7000, dur, t, 0.9, g);
      noise(t, dur, f);
      osc(t, dur, 'sawtooth', 110, 220, gainEnv(t, dur, 0.06, 0.02, f));
      return [0.75, dur];
    },
    // Мягкий глухой удар (вспышка)
    impact() {
      const t = T();
      osc(t, 1.2, 'sine', 72, 30, gainEnv(t, 0.005, 0.9, 1.1, out()));
      noise(t, 0.35, filter('lowpass', 420, 120, 0.3, t, 0.7, gainEnv(t, 0.003, 0.35, 0.3, out())));
      return [0.55, 0.6];
    },
    // Искорки (частицы собираются в имена)
    sparkle({ dur = 1.4, n = 18 } = {}) {
      const t = T();
      for (let i = 0; i < n; i++) {
        const tt = t + rnd(0, dur);
        osc(tt, 0.08, 'sine', rnd(2600, 6200), 0, gainEnv(tt, 0.002, rnd(0.03, 0.07), 0.07, out(rnd(-0.8, 0.8))));
      }
      return null;
    },
    // Тихий whoosh перехода
    whoosh({ low = false, up = true } = {}) {
      const t = T(), d = low ? 0.6 : 0.45;
      const g = gainEnv(t, d * 0.45, low ? 0.28 : 0.2, d * 0.55, out());
      noise(t, d, filter(low ? 'lowpass' : 'bandpass', up ? (low ? 250 : 450) : 1700, up ? (low ? 900 : 1700) : 450, d, t, low ? 0.7 : 1.2, g));
      return [0.85, 0.3];
    },
    // Шелест страницы / бумаги
    page({ dur = 0.42, bursts = 9, center = 3400 } = {}) {
      const t = T();
      const g = ctx.createGain(); g.gain.value = 0.0001; g.connect(out());
      for (let i = 0; i < bursts; i++) {
        const tt = t + (i / bursts) * dur + rnd(0, 0.02);
        const a = rnd(0.08, 0.26) * Math.sin(Math.PI * (i + 0.5) / bursts);
        g.gain.setTargetAtTime(Math.max(0.0001, a), tt, 0.004);
        g.gain.setTargetAtTime(0.0001, tt + 0.018, 0.012);
      }
      noise(t, dur + 0.1, filter('highpass', 1100, 1100, dur, t, 0.7, filter('bandpass', center, center * 0.8, dur, t, 0.8, g)));
      return [0.85, dur];
    },
    // Шелест конверта — длиннее и ниже
    paper() { return SFX.page({ dur: 0.8, bursts: 15, center: 2600 }); },
    // Переворот карточки
    flip() {
      const t = T();
      noise(t, 0.2, filter('highpass', 2200, 4200, 0.18, t, 0.7, gainEnv(t, 0.06, 0.16, 0.12, out())));
      osc(t + 0.12, 0.1, 'sine', 170, 95, gainEnv(t + 0.12, 0.004, 0.08, 0.08, out()));
      return null;
    },
    // Клик «печатает…»
    click() {
      const t = T();
      noise(t, 0.02, filter('bandpass', 3200, 3200, 0.01, t, 2, gainEnv(t, 0.001, 0.09, 0.012, out())));
      return null;
    },
    // Мягкий «бульк» нового сообщения
    bloop({ me = false } = {}) {
      const t = T();
      const f0 = me ? 780 : 640, f1 = me ? 520 : 360;
      osc(t, 0.14, 'sine', f0, f1, gainEnv(t, 0.004, 0.2, 0.16, out()));
      osc(t, 0.1, 'sine', f0 * 2, f1 * 2, gainEnv(t, 0.004, 0.04, 0.1, out()));
      return null;
    },
    // Шуршание при стирании скретч-слоя (короткое зерно)
    scratch() {
      const t = T();
      noise(t, 0.08, filter('bandpass', rnd(2400, 4600), 0, 0.07, t, 1.4, gainEnv(t, 0.01, 0.07, 0.06, out(rnd(-0.3, 0.3)))));
      return null;
    },
    // Мягкий «пуф» салюта
    puff({ pan = 0 } = {}) {
      const t = T();
      noise(t, 0.3, filter('lowpass', 950, 230, 0.25, t, 0.7, gainEnv(t, 0.008, 0.3, 0.28, out(pan))));
      osc(t, 0.16, 'sine', 190, 90, gainEnv(t, 0.004, 0.07, 0.14, out(pan)));
      return [0.85, 0.25];
    }
  };

  // Сыграть эффект по имени: Gift.sound.play('ding')
  S.play = (name, opts) => {
    if (!S.sfxOn || !ctx || S.muted || !SFX[name]) return;
    if (ctx.state === 'suspended') ctx.resume();
    try {
      const duck = SFX[name](opts || {});
      if (duck) S.duck(duck[0], duck[1]);
    } catch (e) { console.warn('звук', name, e); }
  };
})();

;
/* js\background.js */
/* =====================================================================
   ФОН: звёзды и мягкое боке на canvas.
   Слои на разной «глубине» медленно смещаются за пальцем / мышью
   и за наклоном телефона (гироскоп; на iPhone спрашиваем разрешение).
   Цвета берутся из CSS-переменных темы (--star, --bokeh-1, --bokeh-2).
   ===================================================================== */
(function () {
  'use strict';
  const G = window.Gift;
  const canvas = document.getElementById('bg');
  const ctx = canvas.getContext('2d');
  // Сколько звёзд и боке в каждой теме
  const THEME_PARAMS = {
    plum:  { stars: 90,  bokeh: 10 },
    dawn:  { stars: 50,  bokeh: 14 },
    cream: { stars: 25,  bokeh: 16 },
    sky:   { stars: 170, bokeh: 6 }
  };
  const theme = document.documentElement.dataset.theme;
  const params = THEME_PARAMS[theme] || THEME_PARAMS.plum;

  let W = 0, H = 0, dpr = 1, stars = [], bokeh = [], sprites = {};
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  let speed = 0;            // «рывок» при переходе между главами
  let running = true, last = 0;

  const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#fff';

  // Заранее рисуем размытый кружок в отдельный canvas — так быстрее, чем blur в каждом кадре
  function sprite(color) {
    const s = document.createElement('canvas');
    s.width = s.height = 128;
    const c = s.getContext('2d');
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, color); g.addColorStop(0.45, color + '88'); g.addColorStop(1, color + '00');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    return s;
  }
  function hex(c) { // приводит цвет к #rrggbb, чтобы дописывать прозрачность
    const m = c.match(/^#([0-9a-f]{3})$/i);
    return m ? '#' + m[1].split('').map(x => x + x).join('') : c.slice(0, 7);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, G.lite ? 1 : 1.5);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seed() {
    const k = Math.min(1.4, (W * H) / (390 * 844));
    const lite = G.lite ? 0.5 : 1;
    stars = Array.from({ length: Math.round(params.stars * k * lite) }, () => ({
      x: Math.random() * W, y: Math.random() * H, z: 0.2 + Math.random() * 0.8,
      r: 0.4 + Math.random() * 1.2, p: Math.random() * Math.PI * 2
    }));
    bokeh = Array.from({ length: Math.round(params.bokeh * lite) }, (_, i) => ({
      x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 0.7,
      r: 30 + Math.random() * 90, c: i % 2 ? 'b1' : 'b2', p: Math.random() * Math.PI * 2,
      vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 4
    }));
    sprites = { b1: sprite(hex(css('--bokeh-1'))), b2: sprite(hex(css('--bokeh-2'))) };
  }

  function frame(t) {
    if (!running) return;
    requestAnimationFrame(frame);
    draw(t);
  }
  function draw(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    tilt.x += (tilt.tx - tilt.x) * 0.04;
    tilt.y += (tilt.ty - tilt.y) * 0.04;
    speed *= 0.94;
    ctx.clearRect(0, 0, W, H);
    const starColor = css('--star');

    // Боке — крупные мягкие пятна
    ctx.globalCompositeOperation = 'lighter';
    for (const b of bokeh) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.p += dt * 0.3;
      if (b.x < -b.r) b.x = W + b.r; if (b.x > W + b.r) b.x = -b.r;
      if (b.y < -b.r) b.y = H + b.r; if (b.y > H + b.r) b.y = -b.r;
      const ox = tilt.x * 40 * b.z, oy = tilt.y * 40 * b.z;
      const r = b.r * (1 + speed * 0.3 * b.z);
      ctx.globalAlpha = 0.22 + 0.12 * Math.sin(b.p);
      ctx.drawImage(sprites[b.c], b.x + ox - r, b.y + oy - r, r * 2, r * 2);
    }
    // Звёзды — мерцают; при «рывке» разлетаются от центра (эффект полёта)
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = starColor;
    const cx = W / 2, cy = H / 2;
    for (const s of stars) {
      s.p += dt * (0.8 + s.z);
      if (speed > 0.02) {
        s.x += (s.x - cx) * speed * 0.06 * s.z;
        s.y += (s.y - cy) * speed * 0.06 * s.z;
        if (s.x < 0 || s.x > W || s.y < 0 || s.y > H) { s.x = cx + (Math.random() - 0.5) * W * 0.3; s.y = cy + (Math.random() - 0.5) * H * 0.3; }
      }
      const ox = tilt.x * 18 * s.z, oy = tilt.y * 18 * s.z;
      ctx.globalAlpha = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(s.p))) * s.z;
      ctx.beginPath();
      ctx.arc(s.x + ox, s.y + oy, s.r * s.z * (1 + speed), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Палец / мышь
  addEventListener('pointermove', e => {
    tilt.tx = (e.clientX / W - 0.5) * 2;
    tilt.ty = (e.clientY / H - 0.5) * 2;
  }, { passive: true });

  // Наклон телефона
  function onOrient(e) {
    if (e.gamma == null) return;
    tilt.tx = Math.max(-1, Math.min(1, e.gamma / 30));
    tilt.ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
  }
  let tiltAsked = false;
  function requestTilt() {
    if (tiltAsked || G.reduced) return;
    tiltAsked = true;
    const DOE = window.DeviceOrientationEvent;
    if (!DOE) return;
    if (typeof DOE.requestPermission === 'function') {
      // iPhone: спрашиваем разрешение (только по нажатию кнопки)
      DOE.requestPermission().then(r => { if (r === 'granted') addEventListener('deviceorientation', onOrient); }).catch(() => {});
    } else {
      addEventListener('deviceorientation', onOrient);
    }
  }

  // Пауза, когда вкладка скрыта — бережём батарею
  document.addEventListener('visibilitychange', () => {
    if (G.reduced) return;
    const wasRunning = running;
    running = !document.hidden;
    if (running && !wasRunning) requestAnimationFrame(frame);
  });
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); seed(); if (G.reduced) draw(0); }, 200); });

  resize(); seed();
  if (G.reduced) { running = false; draw(0); } // без движения: один статичный кадр
  else requestAnimationFrame(frame);

  G.bg = {
    kick: (k = 1) => { if (!G.lite) speed = Math.max(speed, k); },
    requestTilt
  };
})();

;
/* js\transitions.js */
/* =====================================================================
   ПЕРЕХОДЫ МЕЖДУ ГЛАВАМИ.
   Тип задаётся в content.json у главы: "transition": "zoom" | "page" | "fade" | "heart" | "curtain" | "warp" | "cube".
   zoom — влетаем в следующую главу; page — перелистывание страницы;
   fade — мягкое растворение с параллаксом (по умолчанию);
   heart — глава раскрывается из сердца; curtain — театральный занавес; warp — рывок вперёд; cube — красивый 3D-поворот, главы как грани куба.
   ===================================================================== */
(function () {
  'use strict';
  const G = window.Gift;
  const hasGsap = typeof window.gsap !== 'undefined';
  // Маска-сердце для перехода heart
  const HEART_MASK = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 92"><path d="M50 90C22 68 2 50 2 28 2 13 14 2 28 2c9 0 17 5 22 12C55 7 63 2 72 2c14 0 26 11 26 26 0 22-20 40-48 62z"/></svg>') + '")';

  function done(oldEl, newEl, resolve) {
    if (newEl) gsap.set(newEl, { clearProps: 'transform,opacity,transformOrigin,zIndex,filter' });
    if (oldEl) oldEl.style.visibility = 'hidden';
    resolve();
  }

  G.transition = (oldEl, newEl, type, dir) => new Promise(resolve => {
    if (!hasGsap || type === 'none') { if (oldEl) oldEl.style.visibility = 'hidden'; return resolve(); }

    // Первый экран — просто мягко проявляем
    if (!oldEl) {
      gsap.fromTo(newEl, { opacity: 0, scale: 1.04 }, { opacity: 1, scale: 1, duration: 1.1, ease: 'power2.out', onComplete: () => done(null, newEl, resolve) });
      return;
    }

    oldEl.style.pointerEvents = 'none';
    const tl = gsap.timeline({ onComplete: () => done(oldEl, newEl, resolve) });

    // Тихий звук перехода (для page — шелест страницы)
    if (G.sound) {
      const S = { page: ['page'], curtain: ['whoosh', { low: true }], warp: ['whooshRise', { dur: 0.9 }], heart: ['shimmer', { dur: 0.9 }] }[type] || ['whoosh', { up: dir > 0 }];
      G.sound.play(S[0], S[1]);
    }

    // Облегчённый режим: короткое растворение без движения
    if (G.lite) {
      tl.to(oldEl, { opacity: 0, duration: 0.3 })
        .fromTo(newEl, { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.1);
      return;
    }

    if (type === 'zoom') {
      const outScale = dir > 0 ? 1.9 : 0.6, inScale = dir > 0 ? 0.55 : 1.7;
      tl.to(oldEl, { scale: outScale, opacity: 0, duration: 0.75, ease: 'power2.in' })
        .fromTo(newEl, { scale: inScale, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.9, ease: 'power3.out' }, 0.38);
      return;
    }

    if (type === 'page') {
      // Страница поворачивается вокруг левого края, как в книге
      if (dir > 0) {
        gsap.set(oldEl, { transformOrigin: '0% 50%', zIndex: 3 });
        gsap.set(newEl, { zIndex: 1 });
        tl.to(oldEl, { rotationY: -100, opacity: 0.2, duration: 0.95, ease: 'power2.inOut' })
          .fromTo(newEl, { scale: 0.94, opacity: 0.2 }, { scale: 1, opacity: 1, duration: 0.95, ease: 'power2.out' }, 0.1);
      } else {
        gsap.set(newEl, { transformOrigin: '0% 50%', zIndex: 3 });
        gsap.set(oldEl, { zIndex: 1 });
        tl.fromTo(newEl, { rotationY: -100, opacity: 0.2 }, { rotationY: 0, opacity: 1, duration: 0.95, ease: 'power2.inOut' })
          .to(oldEl, { scale: 0.94, opacity: 0, duration: 0.8, ease: 'power2.in' }, 0);
      }
      return;
    }

    if (type === 'heart') {
      // Новая глава раскрывается из сердца в центре экрана
      const m = { s: 0 };
      const setMask = v => { newEl.style.webkitMaskSize = newEl.style.maskSize = v + '%'; };
      newEl.style.webkitMaskImage = newEl.style.maskImage = HEART_MASK;
      newEl.style.webkitMaskRepeat = newEl.style.maskRepeat = 'no-repeat';
      newEl.style.webkitMaskPosition = newEl.style.maskPosition = '50% 45%';
      setMask(0);
      gsap.set(newEl, { zIndex: 3 });
      tl.to(oldEl, { scale: 0.92, opacity: 0.35, duration: 1.1, ease: 'power2.inOut' }, 0)
        .to(m, { s: 420, duration: 1.1, ease: 'power3.in', onUpdate: () => setMask(m.s) }, 0)
        .call(() => { ['webkitMaskImage', 'maskImage', 'webkitMaskSize', 'maskSize', 'webkitMaskRepeat', 'maskRepeat', 'webkitMaskPosition', 'maskPosition'].forEach(k => { newEl.style[k] = ''; }); });
      return;
    }

    if (type === 'cube') {
      // 3D-поворот: главы — грани куба, он плавно отъезжает, поворачивается и снова приближается
      const half = Math.round(innerWidth / 2);
      const origin = `50% 50% ${-half}px`;
      const both = [oldEl, newEl];
      gsap.set(both, { transformOrigin: origin, transformPerspective: 1100, backfaceVisibility: 'hidden' });
      gsap.set(newEl, { rotationY: dir > 0 ? 90 : -90, opacity: 1, zIndex: 2 });
      gsap.set(oldEl, { zIndex: 1 });
      const D = 1.15;
      tl.to(oldEl, { rotationY: dir > 0 ? -90 : 90, opacity: 0.25, duration: D, ease: 'power2.inOut' }, 0)
        .to(newEl, { rotationY: 0, duration: D, ease: 'power2.inOut' }, 0)
        // лёгкий «отъезд камеры» в середине поворота
        .to(both, { scale: 0.86, duration: D / 2, ease: 'sine.out' }, 0)
        .to(both, { scale: 1, duration: D / 2, ease: 'sine.in' }, D / 2)
        .set(oldEl, { clearProps: 'transform,transformOrigin,backfaceVisibility,opacity,zIndex' })
        .set(newEl, { clearProps: 'backfaceVisibility' });
      return;
    }

    if (type === 'curtain') {
      // Театральный занавес: сходится, сцена меняется, расходится
      const cur = G.html('<div class="curtain" aria-hidden="true"><i class="cl"></i><i class="cr"></i></div>');
      document.body.appendChild(cur);
      const [cl, cr] = cur.children;
      gsap.set(newEl, { opacity: 0 });
      tl.fromTo(cl, { xPercent: -102 }, { xPercent: 0, duration: 0.6, ease: 'power2.in' }, 0)
        .fromTo(cr, { xPercent: 102 }, { xPercent: 0, duration: 0.6, ease: 'power2.in' }, 0)
        .set(oldEl, { opacity: 0 }).set(newEl, { opacity: 1 })
        .call(() => G.sound && G.sound.play('whoosh', { low: true, up: false }), null, '+=0.1')
        .to(cl, { xPercent: -102, duration: 0.8, ease: 'power2.out' }, '+=0.05')
        .to(cr, { xPercent: 102, duration: 0.8, ease: 'power2.out' }, '<')
        .call(() => cur.remove());
      return;
    }

    if (type === 'warp') {
      // Рывок в гиперпространство: звёзды разлетаются, экран растягивается
      if (G.bg) G.bg.kick(3);
      tl.to(oldEl, { scaleX: 0.55, scaleY: 1.6, opacity: 0, duration: 0.45, ease: 'power3.in' }, 0)
        .fromTo(newEl, { scale: 2.3, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.9, ease: 'expo.out' }, 0.35);
      return;
    }

    // fade: растворение + параллакс (картинки едут сильнее, чем текст)
    tl.to(oldEl, { opacity: 0, x: -dir * 50, duration: 0.6, ease: 'power2.in' })
      .fromTo(newEl, { opacity: 0, x: dir * 70 }, { opacity: 1, x: 0, duration: 0.9, ease: 'power3.out' }, 0.3);
    const media = G.$$('.media, .polaroid, .frame', newEl).slice(0, 6);
    if (media.length) tl.from(media, { x: dir * 90, duration: 1.1, ease: 'power3.out', stagger: 0.06, clearProps: 'transform' }, 0.3);
  });
})();

;
/* js\intro.js */
/* =====================================================================
   ЗАГРУЗКА → (ЗАМОК) → «НАЖМИ, ЧТОБЫ ОТКРЫТЬ ПОДАРОК» → ШОК-ИНТРО → ОБЛОЖКА
   Интро (≈ 9 с, three.js):
     0–1.0 с  открытый космос: чёткие звёзды, медленный дрейф;
     1.0–3.6  полёт по «картинной галерее»: фото висят по стенам коридора слева и справа;
     3.6–5.3  облёт камерой, фото слетаются в объёмное сердце;
     5.3–6.0  сердце делает оборот;
     6.0      ВСПЫШКА → сердце распадается на частицы;
     6.0–8.2  из частиц проявляются имена и «N дней вместе»;
     9.0      плавный переход на обложку.
   Музыка: music.start — с этой секунды трек начинает играть и дальше идёт как есть.
   (Если start не задан, а задан music.introDrop, трек стартует так, чтобы дроп совпал со вспышкой.)
   На слабых телефонах — 2D-версия, при «уменьшить движение» — только имена.
   Поля content.json: intro.enabled, intro.photos, intro.title, intro.subtitle, intro.tapText
   ===================================================================== */
(function () {
  'use strict';
  const G = window.Gift;
  const C = G.content;
  const I = C.intro || {};
  const hasGsap = typeof window.gsap !== 'undefined';

  /* --- Ключевые моменты интро (секунды). Вспышка = дроп трека. --- */
  const T_SPACE = 1.0, T_HEART = 3.6, T_SPIN = 5.3, T_FLASH = 6.0, T_NAMES = 8.2, T_DONE = 9.0, T_END = 10.0;
  const SEEN_KEY = 'gift-intro-seen:' + location.pathname;
  const seenBefore = (() => { try { return localStorage.getItem(SEEN_KEY) === '1'; } catch (e) { return false; } })();
  const markSeen = () => { try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) { /* приватный режим */ } };

  const $ = G.$;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const clamp01 = x => Math.min(1, Math.max(0, x));
  const easeOut = x => 1 - Math.pow(1 - x, 3);
  const easeInOut = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  const titleText = () => G.fill(I.title || (C.sender ? '{recipient} и {sender}' : '{recipient}'));
  const subText = () => G.fill(I.subtitle || (G.startDate ? '{days} {daysWord} вместе' : (C.occasion || '')));

  /* ---------- 1. Экран загрузки ---------- */
  function loadImg(src) {
    return new Promise(res => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  }
  function webglOk() {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }

  async function preload(mode) {
    const bar = $('#loaderBar');
    const tasks = [];
    const thumbs = I.thumbs || [];
    const imgs = [];
    thumbs.forEach(src => tasks.push(loadImg(src).then(im => { if (im) imgs.push(im); })));
    const cover = (G.list[0] || {}).photo;
    if (cover) tasks.push(loadImg(cover));
    // Шрифт имён — обязательно с кириллицей (иначе браузер грузит только латиницу, и частицы нарисуются запасным шрифтом)
    if (document.fonts && document.fonts.load) tasks.push(document.fonts.load('600 60px Hand', 'Аа' + titleText()).catch(() => {}));
    // Рамка полароида (шаблон владельца), прозрачный фон
    let frame = null;
    tasks.push(loadImg('vendor/polaroid-frame.webp').then(im => { frame = im; }));
    let threeOk = false;
    if (mode === '3d' && G.loadThree) tasks.push(G.loadThree().then(() => { threeOk = true; }).catch(() => {}));
    let done = 0;
    const total = tasks.length || 1;
    tasks.forEach(p => p.then(() => { done++; bar.style.width = Math.round((done / total) * 100) + '%'; }));
    await Promise.race([Promise.all(tasks), sleep(15000)]);   // слишком долго — идём дальше без отставших
    await sleep(350);
    return { imgs, threeOk, frame };
  }

  function hideLoader() {
    const l = $('#loader');
    if (!l) return Promise.resolve();
    return new Promise(res => {
      if (hasGsap) gsap.to(l, { opacity: 0, duration: 0.5, onComplete: () => { l.remove(); res(); } });
      else { l.remove(); res(); }
    });
  }

  /* ---------- 2. «Нажми, чтобы открыть подарок» ---------- */
  function gate() {
    return new Promise(res => {
      const g = $('#gate');
      const cover = G.list[0] && G.list[0].type === 'cover' ? G.list[0] : {};
      const sub = cover.recipientLine || (C.recipient ? C.recipient : '');
      g.hidden = false;
      g.innerHTML = `
        <button class="gate-btn" aria-label="Открыть подарок">
          <span class="gate-ring"></span><span class="gate-ring r2"></span>
          <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="20" width="34" height="22" rx="3"/><rect x="4" y="13" width="40" height="8" rx="2"/><path d="M24 13v29M24 13c-3-7-12-8-12-3s8 3 12 3zM24 13c3-7 12-8 12-3s-8 3-12 3z"/></svg>
        </button>
        <p class="gate-text">${G.esc(G.fill(I.tapText || 'Нажми, чтобы открыть подарок'))}</p>
        ${sub ? `<p class="gate-sub hand">${G.esc(G.fill(sub))}</p>` : ''}
        <p class="gate-hint muted">${G.sound && G.sound.hasMusic ? 'со звуком 🎧' : ''}</p>`;
      if (hasGsap && !G.reduced) gsap.from(g.children, { opacity: 0, y: 20, stagger: 0.12, duration: 0.8, ease: 'power3.out' });
      const go = () => {
        g.removeEventListener('click', go);
        // Всё, что браузер разрешает только по нажатию, — здесь, синхронно
        if (G.sound) G.sound.unlock();
        if (G.bg) G.bg.requestTilt();
        G.vibrate(25);
        if (G.sound) G.sound.play('ding');
        const fin = () => { g.hidden = true; g.innerHTML = ''; };
        if (hasGsap) gsap.to(g, { opacity: 0, duration: 0.6, onComplete: fin }); else fin();
        res();
      };
      g.addEventListener('click', go);
    });
  }

  // Музыка стартует так, чтобы «дроп» трека пришёлся на вспышку
  async function startMusicSynced(useDrop) {
    if (!G.sound || !G.sound.hasMusic) return null;
    const M = C.music || {};
    const start = Number(M.start), drop = Number(M.introDrop);
    const offset = M.start !== undefined && M.start !== null && start >= 0 ? start
      : useDrop && drop > 0 ? Math.max(0, drop - T_FLASH) : 0;
    G.sound.startMusic(offset);
    // Ждём, пока музыка реально заиграет (до 1,5 с), чтобы интро шло точно в такт
    const t0 = performance.now();
    while (performance.now() - t0 < 1500) {
      if (G.sound.musicPlaying() && G.sound.musicTime() > offset + 0.02) return offset;
      await sleep(30);
    }
    return G.sound.musicPlaying() ? offset : null;
  }

  /* ---------- Общая разметка интро ---------- */
  function introShell() {
    const box = $('#intro');
    box.hidden = false;
    box.innerHTML = `
      <div class="intro-stage"></div>
      <div class="intro-flash"></div>
      <div class="intro-names"><p class="intro-title hand"></p><p class="intro-sub serif"></p></div>
      ${seenBefore ? '<button class="intro-skip">Пропустить →</button>' : ''}`;
    box.querySelector('.intro-title').textContent = titleText();
    box.querySelector('.intro-sub').textContent = subText();
    return box;
  }
  function flash(box) {
    const f = box.querySelector('.intro-flash');
    if (!hasGsap) return;
    gsap.fromTo(f, { opacity: 0 }, { opacity: 1, duration: 0.07, ease: 'power2.in', onComplete: () => gsap.to(f, { opacity: 0, duration: 0.9, ease: 'power2.out' }) });
  }
  function showNames(box, delay = 0) {
    const n = box.querySelector('.intro-names');
    n.classList.add('show');
    if (!hasGsap) return;
    // В 3D текст стоит ровно там, где собрались частицы, — только проявляем
    if (n.classList.contains('aligned')) gsap.fromTo(n.children, { opacity: 0 }, { opacity: 1, duration: 1.1, stagger: 0.2, delay, ease: 'power1.out' });
    else gsap.fromTo(n.children, { opacity: 0, y: 12, letterSpacing: '0.12em' }, { opacity: 1, y: 0, letterSpacing: '0em', duration: 1.4, stagger: 0.35, delay, ease: 'power2.out' });
  }
  function closeIntro(box) {
    return new Promise(res => {
      if (hasGsap) gsap.to(box, { opacity: 0, duration: 0.9, ease: 'power1.inOut', onComplete: () => { box.hidden = true; box.innerHTML = ''; box.style.opacity = ''; res(); } });
      else { box.hidden = true; box.innerHTML = ''; res(); }
    });
  }

  // Карточка-«полароид» на canvas. variant меняет кадрирование и отражение,
  // чтобы повторы одних и тех же фото не бросались в глаза.
  // Окно под фото в рамке-шаблоне (доли от размера рамки vendor/polaroid-frame.webp)
  const WIN = { x: 0.0608, y: 0.0536, w: 0.877, h: 0.742 };
  function polaroidCanvas(img, variant, frame) {
    const W = 320, H = 388, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    if (frame) x.drawImage(frame, 0, 0, W, H);
    else { x.fillStyle = '#fdfaf5'; x.fillRect(0, 0, W, H); }
    const bx = Math.round(W * WIN.x), by = Math.round(H * WIN.y), bw = Math.round(W * WIN.w), bh = Math.round(H * WIN.h);
    if (img) {
      const zoom = [1, 1.35, 1.18, 1.5][variant % 4];
      const s = Math.max(bw / img.width, bh / img.height) * zoom;
      const dw = img.width * s, dh = img.height * s;
      const ox = [0.5, 0.25, 0.75, 0.4][variant % 4], oy = [0.5, 0.35, 0.6, 0.45][(variant >> 1) % 4];
      x.save(); x.beginPath(); x.rect(bx, by, bw, bh); x.clip();
      if (variant % 2) { x.translate(bx * 2 + bw, 0); x.scale(-1, 1); }
      x.drawImage(img, bx + (bw - dw) * ox, by + (bh - dh) * oy, dw, dh);
      x.restore();
    } else {
      const g = x.createLinearGradient(0, 0, bw, bh);
      g.addColorStop(0, css('--accent-2') || '#c9828d'); g.addColorStop(1, css('--gold') || '#e8caa1');
      x.fillStyle = g; x.fillRect(bx, by, bw, bh);
      x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '90px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('♥', W / 2, by + bh / 2);
    }
    return c;
  }

  // Точка на контуре сердца (t: 0..2π), размер ≈ ±1 по x
  function heartXY(t) {
    const s = Math.sin(t);
    return [16 * s * s * s / 16, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 + 0.1];
  }

  // Точки контура сердца, равномерно по длине линии (без сгущений у «ямки» и острия)
  function heartOutline(n) {
    const M = 1200, pts = [], acc = [0];
    for (let i = 0; i <= M; i++) pts.push(heartXY((i / M) * Math.PI * 2));
    for (let i = 1; i <= M; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = acc[M], out = [];
    let j = 0;
    for (let k = 0; k < n; k++) {
      const want = (k / n) * L;
      while (j < M && acc[j + 1] < want) j++;
      const u = (want - acc[j]) / Math.max(1e-6, acc[j + 1] - acc[j]);
      out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u]);
    }
    return out;
  }
  const HEART_POLY = heartOutline(240);
  function inHeart(x, y) {
    let inside = false;
    for (let i = 0, j = HEART_POLY.length - 1; i < HEART_POLY.length; j = i++) {
      const [xi, yi] = HEART_POLY[i], [xj, yj] = HEART_POLY[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  // Точки текста: рисуем имена на canvas и берём закрашенные пиксели
  function textPoints(title, sub) {
    const W = 1000, H = 440, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    let f1 = 150; x.font = `600 ${f1}px Hand, cursive`;
    while (x.measureText(title).width > W * 0.94 && f1 > 50) { f1 -= 6; x.font = `600 ${f1}px Hand, cursive`; }
    x.fillText(title, W / 2, H * 0.36);
    let f2 = 78; x.font = `${f2}px Georgia, serif`;
    while (x.measureText(sub).width > W * 0.94 && f2 > 30) { f2 -= 4; x.font = `${f2}px Georgia, serif`; }
    x.fillText(sub, W / 2, H * 0.78);
    const d = x.getImageData(0, 0, W, H).data;
    const pts = [];
    let minX = W, maxX = 0;
    for (let yy = 0; yy < H; yy += 4) for (let xx = 0; xx < W; xx += 4) {
      if (d[(yy * W + xx) * 4 + 3] > 120) { pts.push([xx, yy]); if (xx < minX) minX = xx; if (xx > maxX) maxX = xx; }
    }
    return { pts, W, H, minX, maxX, f1, f2, y1: H * 0.36, y2: H * 0.78 };
  }

  /* ---------- 3a. Интро на three.js ---------- */
  async function intro3D(imgs, musicOffset, onDone, frameImg) {
    const THREE = window.THREE;
    const box = introShell();
    const host = box.querySelector('.intro-stage');
    let W = innerWidth, H = innerHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.setSize(W, H);
    renderer.setClearColor(0x000000, 0);   // фон — градиент темы из CSS (.intro)
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, W / H, 0.05, 400);
    camera.position.set(0, 0, 7);
    const accent = new THREE.Color(css('--accent') || '#e7a5ac'), gold = new THREE.Color(css('--gold') || '#e8caa1');
    const mobile = Math.min(W, H) < 600;

    const starCol = new THREE.Color(css('--star') || '#ffe9dc');
    // Звёзды: яркие точки (видны чётко) + слабые «штрихи», когда летим быстро
    const NS = mobile ? 900 : 1400;
    const sPos = new Float32Array(NS * 6), sCol = new Float32Array(NS * 6), stars = [];
    for (let i = 0; i < NS; i++) {
      const a = Math.random() * Math.PI * 2, r = 2.2 + Math.pow(Math.random(), 0.7) * 16;
      stars.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: -Math.random() * 170 + 6 });
      const c = Math.random() < 0.2 ? gold : (Math.random() < 0.15 ? accent : starCol);
      sCol.set([c.r, c.g, c.b, c.r * 0.05, c.g * 0.05, c.b * 0.05], i * 6);
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
    const sMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const starLines = new THREE.LineSegments(sGeo, sMat);
    scene.add(starLines);
    // Звёзды-точки: две «величины» (мелкие частые и крупные редкие), мерцают
    const starSpr = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.95)');
      g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
    const dotSets = [[0, 0.6, mobile ? 0.3 : 0.24], [0.6, 0.93, mobile ? 0.55 : 0.45], [0.93, 1, mobile ? 1.0 : 0.85]].map(([from, to, size]) => {
      const a = Math.floor(NS * from), b = Math.floor(NS * to), n = b - a;
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const k = (a + i) * 6; col.set([sCol[k], sCol[k + 1], sCol[k + 2]], i * 3); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const mat = new THREE.PointsMaterial({ size, map: starSpr, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      scene.add(new THREE.Points(geo, mat));
      return { a, n, pos, geo, mat, size };
    });

    // Фото: даже если их 3–4, в сцене всегда ≥ 12 карточек (повторы с другим кадром).
    // При малом числе фото все карточки стоят по контуру сердца — так форма читается.
    const few = imgs.length < 6;
    const P = few ? 12 : Math.min(20, Math.max(16, imgs.length * 2));
    const group = new THREE.Group();
    scene.add(group);
    const cards = [];
    const WALL_X = mobile ? 0.95 : 1.7, WALL_SCALE = mobile ? 1.55 : 1.7;
    const planeGeo = new THREE.PlaneGeometry(mobile ? 0.5 : 0.62, (mobile ? 0.5 : 0.62) * 388 / 320);
    for (let i = 0; i < P; i++) {
      const img = imgs.length ? imgs[i % imgs.length] : null;
      const variant = imgs.length ? Math.floor(i / Math.max(1, imgs.length)) : i;
      const tex = new THREE.CanvasTexture(polaroidCanvas(img, variant, frameImg));
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: true });
      const m = new THREE.Mesh(planeGeo, mat);
      // Галерея: фото висят на двух стенах коридора (слева/справа по очереди),
      // повёрнуты к центру и чуть к зрителю — камера пролетает между ними
      const side = i % 2 ? 1 : -1, pair = Math.floor(i / 2), pairs = Math.ceil(P / 2);
      m.position.set(side * WALL_X, (pair % 2 ? 0.22 : -0.12) + side * 0.04, -3 - pair * (24 / Math.max(1, pairs - 1)));
      m.rotation.set(0, -side * 1.05, 0);
      m.scale.setScalar(WALL_SCALE);
      m.userData = { passed: false, start: null, startRot: null };
      group.add(m);
      cards.push(m);
    }
    // Места карточек на объёмном сердце: внешний контур + внутренний (ближе/дальше по z)
    const K = mobile ? 1.4 : 1.6;
    const outer = few ? P : Math.ceil(P * 0.75);
    const outerPts = heartOutline(outer), innerPts = heartOutline(Math.max(1, P - outer));
    cards.forEach((m, i) => {
      const inner = i >= outer;
      const [hx, hy] = inner ? innerPts[(i - outer + 1) % innerPts.length] : outerPts[i];
      const k = inner ? K * 0.5 : K;
      m.userData.target = new THREE.Vector3(hx * k, hy * k, inner ? -0.35 : 0.06 + Math.sin(i * 1.7) * 0.12);
      m.userData.targetRot = new THREE.Vector3(0, -hx * 0.5, -hx * 0.15);
      m.userData.delay = (i / P) * 0.45;
    });

    // Контур сердца из частиц: проявляется, пока фото слетаются, и держит форму
    const NO = mobile ? 520 : 760;
    const oPos = new Float32Array(NO * 3), oCol = new Float32Array(NO * 3);
    heartOutline(NO).forEach(([hx, hy], i) => {
      const j = (Math.random() - 0.5) * 0.05;
      oPos.set([hx * K * (1 + j), hy * K * (1 + j), (Math.random() - 0.5) * 0.12], i * 3);
      const c = accent.clone().lerp(gold, Math.random() * 0.7);
      oCol.set([c.r, c.g, c.b], i * 3);
    });
    const oGeo = new THREE.BufferGeometry();
    oGeo.setAttribute('position', new THREE.BufferAttribute(oPos, 3));
    oGeo.setAttribute('color', new THREE.BufferAttribute(oCol, 3));
    const oMat = new THREE.PointsMaterial({ size: mobile ? 0.095 : 0.075, map: starSpr, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    group.add(new THREE.Points(oGeo, oMat));

    // Частицы для распада сердца и сборки имён
    const NP = mobile ? 2600 : 4200;
    const pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3);
    const pStart = new Float32Array(NP * 3), pBurst = new Float32Array(NP * 3), pTarget = new Float32Array(NP * 3), pDelay = new Float32Array(NP);
    const vis = (() => { const d = camera.position.z; const h = 2 * d * Math.tan((camera.fov * Math.PI / 180) / 2); return { w: h * camera.aspect, h }; })();
    const tp = textPoints(titleText(), subText());
    const scale = Math.min(vis.w * 0.88, 7) / Math.max(1, tp.maxX - tp.minX);
    const cx = (tp.minX + tp.maxX) / 2, cy = tp.H / 2;
    // Чёткий текст поверх частиц: тот же шрифт, размер и место, что у частиц
    {
      const k = scale / (vis.h / innerHeight);   // экранных px на 1 px canvas
      const names = box.querySelector('.intro-names');
      names.classList.add('aligned');
      const [tEl, sEl] = names.children;
      Object.assign(tEl.style, { fontSize: tp.f1 * k + 'px', top: innerHeight / 2 + (tp.y1 - cy) * k + 'px', left: innerWidth / 2 + (tp.W / 2 - cx) * k + 'px' });
      Object.assign(sEl.style, { fontSize: tp.f2 * k + 'px', top: innerHeight / 2 + (tp.y2 - cy) * k + 'px', left: innerWidth / 2 + (tp.W / 2 - cx) * k + 'px' });
    }
    for (let i = 0; i < NP; i++) {
      let hx, hy;
      do { hx = Math.random() * 2.2 - 1.1; hy = Math.random() * 2.6 - 1.2; } while (!inHeart(hx, hy));
      const sx = hx * K, sy = hy * K, sz = (Math.random() - 0.5) * 0.5;
      pStart.set([sx, sy, sz], i * 3);
      const len = Math.hypot(sx, sy, sz) || 1, f = 1.5 + Math.random() * 3.5;
      pBurst.set([sx + (sx / len) * f + (Math.random() - 0.5), sy + (sy / len) * f + (Math.random() - 0.5), sz + (Math.random() - 0.5) * 4], i * 3);
      const q = tp.pts.length ? tp.pts[Math.floor(Math.random() * tp.pts.length)] : [cx, cy];
      pTarget.set([(q[0] - cx) * scale, -(q[1] - cy) * scale, (Math.random() - 0.5) * 0.08], i * 3);
      pDelay[i] = Math.random() * 0.25;
      const c = accent.clone().lerp(gold, Math.random());
      pCol.set([c.r, c.g, c.b], i * 3);
    }
    pPos.set(pStart);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    const spr = document.createElement('canvas'); spr.width = spr.height = 64;
    const sx2 = spr.getContext('2d'), gr = sx2.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    sx2.fillStyle = gr; sx2.fillRect(0, 0, 64, 64);
    const sprTex = new THREE.CanvasTexture(spr);
    const pMat = new THREE.PointsMaterial({ size: mobile ? 0.055 : 0.045, map: sprTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const particles = new THREE.Points(pGeo, pMat);
    particles.visible = false;
    scene.add(particles);

    // События на шкале времени (срабатывают один раз, когда время их проходит)
    const events = [
      [0.05, () => G.sound && G.sound.play('whooshRise', { dur: 2.7 })],
      [T_HEART + 0.05, () => G.sound && G.sound.play('shimmer', { dur: 1.7 })],
      [T_FLASH - 1.0, () => G.sound && G.sound.play('swell', { dur: 1.0 })],
      [T_FLASH, () => { G.sound && G.sound.play('impact'); flash(box); G.vibrate([40, 30, 20]); group.visible = false; particles.visible = true; }],
      [T_FLASH + 0.8, () => G.sound && G.sound.play('sparkle', { dur: 1.8 })],
      [T_NAMES, () => showNames(box)],
      [T_DONE, () => { markSeen(); onDone(); closeIntro(box).then(cleanup); }]
    ];

    // Часы интро: идут вместе с музыкой (если она играет), иначе — по реальному времени
    const tmpV = new THREE.Vector3();
    let wall0 = performance.now(), t = 0, prevT = 0, travel = 0, raf = 0, alive = true;
    // Для проверки: ?slow=6 в адресе замедляет интро в 6 раз (без синхронизации с музыкой)
    const slow = Number((/[?&]slow=(\d+(\.\d+)?)/.exec(location.search) || [])[1]) || 1;
    G.intro.debugT = () => t;
    function clock() {
      let w = (performance.now() - wall0) / 1000 / slow;
      if (slow === 1 && musicOffset != null && G.sound.musicPlaying()) {
        const m = G.sound.musicTime() - musicOffset;
        if (m > 0 && m < T_END + 1 && Math.abs(m - w) > 0.12) { wall0 = performance.now() - m * 1000; w = m; }
      }
      return Math.max(prevT, w);
    }
    // Скорость полёта: медленный дрейф в космосе → разгон по галерее → торможение у сердца
    const speed = tt => (tt < T_SPACE - 0.1 ? 1.4 : tt < T_SPACE + 0.5 ? 1.4 + 10.6 * easeInOut((tt - T_SPACE + 0.1) / 0.6)
      : tt < T_HEART - 0.4 ? 12 : tt < T_HEART ? 12 - 10 * easeOut((tt - T_HEART + 0.4) / 0.4) : Math.max(0.6, 2 - (tt - T_HEART)));

    function frame() {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      t = clock();
      const dt = Math.min(0.1, t - prevT);
      prevT = t;
      events.forEach(e => { if (!e[2] && t >= e[0]) { e[2] = true; e[1](); } });

      // Звёзды
      const v = speed(t);
      travel += v * dt;
      const len = 0.02 + v * 0.03;
      for (let i = 0; i < NS; i++) {
        const s = stars[i];
        s.z += v * dt;
        if (s.z > 8) s.z -= 175;
        sPos.set([s.x, s.y, s.z, s.x, s.y, s.z - len], i * 6);
      }
      sGeo.attributes.position.needsUpdate = true;
      const fade = t < T_FLASH ? 1 : Math.max(0.25, 1 - (t - T_FLASH) * 0.5);
      sMat.opacity = clamp01((v - 3) / 9) * 0.55 * fade;   // штрихи только на скорости
      dotSets.forEach(d => {
        for (let i = 0; i < d.n; i++) { const s = stars[d.a + i]; d.pos[i * 3] = s.x; d.pos[i * 3 + 1] = s.y; d.pos[i * 3 + 2] = s.z; }
        d.geo.attributes.position.needsUpdate = true;
        d.mat.opacity = fade;
        d.mat.size = d.size * (1 + 0.12 * Math.sin(t * 5 + d.a));
      });

      // Фото: тоннель → сердце → оборот
      if (t < T_HEART) {
        cards.forEach(m => {
          m.position.z += v * dt;
          // проявляются, когда начинается галерея
          m.userData.op = clamp01((t - T_SPACE + 0.3) / 0.7) * clamp01((m.position.z + 30) / 8);
          if (!m.userData.passed && m.position.z > camera.position.z - 0.5) {
            m.userData.passed = true;
            if (G.sound) G.sound.play('whistle', { pitch: 0.8 + Math.random() * 0.7, pan: Math.sign(m.position.x) * 0.6 });
          }
        });
      } else {
        cards.forEach((m, i) => {
          const u = m.userData;
          if (!u.start) {
            if (m.position.z < camera.position.z - 1) {
              // ещё висит впереди на стене — слетает со своего места
              u.start = m.position.clone();
              u.startRot = new THREE.Vector3(m.rotation.x, m.rotation.y, m.rotation.z);
            } else {
              // уже позади камеры — прилетает из глубины, далеко от камеры
              const a = (i / P) * Math.PI * 2;
              u.start = new THREE.Vector3(Math.cos(a) * 4.5, Math.sin(a) * 3.5, -7 - (i % 4) * 1.5);
              u.startRot = new THREE.Vector3(m.rotation.x + 2, m.rotation.y + 3, m.rotation.z);
            }
          }
          const k = easeOut(clamp01((t - T_HEART - u.delay) / 1.3));
          m.scale.setScalar(WALL_SCALE + (1 - WALL_SCALE) * k);
          m.position.lerpVectors(u.start, u.target, k);
          m.rotation.set(u.startRot.x + (u.targetRot.x - u.startRot.x) * k, u.startRot.y + (u.targetRot.y - u.startRot.y) * k, u.startRot.z + (u.targetRot.z - u.startRot.z) * k);
          u.op = Math.max(u.op || 0, k);
        });
        oMat.opacity = clamp01((t - T_HEART - 0.4) / 0.8);
        const s = clamp01((t - T_SPIN) / 0.7);
        group.rotation.y = easeInOut(s) * Math.PI * 2;
        group.scale.setScalar(1 + 0.12 * Math.sin(s * Math.PI) + (t > T_SPIN - 0.3 ? 0.04 * Math.sin(t * 18) * s : 0));
      }

      // Карточка ближе ~1,4 к камере плавно гаснет: вблизи перспектива растягивает её в полосу
      cards.forEach(m => {
        m.getWorldPosition(tmpV);
        m.material.opacity = (m.userData.op || 0) * clamp01((tmpV.distanceTo(camera.position) - 1.4) / 1.1);
      });

      // Камера: облёт (уходит в сторону и возвращается фронтально к вспышке)
      if (t >= T_HEART && t < T_FLASH) {
        const s = (t - T_HEART) / (T_FLASH - T_HEART);
        const th = Math.sin(Math.PI * s) * 0.95, r = 7 - 1.2 * Math.sin(Math.PI * s);
        camera.position.set(Math.sin(th) * r, Math.sin(Math.PI * s) * 1.1, Math.cos(th) * r);
        camera.lookAt(0, 0, 0);
      } else if (t >= T_FLASH) {
        camera.position.set(0, 0, 7); camera.lookAt(0, 0, 0);
      }

      // Частицы: взрыв → имена
      if (particles.visible) {
        const u = t - T_FLASH;
        for (let i = 0; i < NP; i++) {
          const j = i * 3;
          if (u < 0.7) {
            const k = easeOut(u / 0.7);
            pPos[j] = pStart[j] + (pBurst[j] - pStart[j]) * k;
            pPos[j + 1] = pStart[j + 1] + (pBurst[j + 1] - pStart[j + 1]) * k;
            pPos[j + 2] = pStart[j + 2] + (pBurst[j + 2] - pStart[j + 2]) * k;
          } else {
            const k = easeInOut(clamp01((u - 0.7 - pDelay[i]) / 1.6));
            pPos[j] = pBurst[j] + (pTarget[j] - pBurst[j]) * k;
            pPos[j + 1] = pBurst[j + 1] + (pTarget[j + 1] - pBurst[j + 1]) * k;
            pPos[j + 2] = pBurst[j + 2] + (pTarget[j + 2] - pBurst[j + 2]) * k;
          }
        }
        pGeo.attributes.position.needsUpdate = true;
        pMat.size = (mobile ? 0.055 : 0.045) * (1 + 0.15 * Math.sin(t * 6));
        pMat.opacity = t < T_NAMES ? 1 : Math.max(0.3, 1 - (t - T_NAMES) * 0.8);   // частицы приглушаются, когда проявляется текст
      }
      renderer.render(scene, camera);
      if (t >= T_END) cleanup();
    }

    const onResize = () => {
      W = innerWidth; H = innerHeight;
      renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix();
    };
    addEventListener('resize', onResize);

    function cleanup() {
      if (!alive) return;
      alive = false;
      cancelAnimationFrame(raf);
      removeEventListener('resize', onResize);
      cards.forEach(m => { m.material.map.dispose(); m.material.dispose(); });
      planeGeo.dispose(); sGeo.dispose(); sMat.dispose(); pGeo.dispose(); pMat.dispose(); sprTex.dispose();
      starSpr.dispose(); oGeo.dispose(); oMat.dispose(); dotSets.forEach(d => { d.geo.dispose(); d.mat.dispose(); });
      renderer.dispose();
      renderer.forceContextLoss();   // освобождаем видеопамять телефона — она нужна финалу
      renderer.domElement.remove();
    }

    // «Пропустить» (только при повторном открытии)
    const skip = box.querySelector('.intro-skip');
    if (skip) skip.addEventListener('click', () => {
      events.forEach(e => { e[2] = true; });
      markSeen(); onDone(); closeIntro(box).then(cleanup);
    });

    raf = requestAnimationFrame(frame);
  }

  /* ---------- 3b. Упрощённое интро (2D) для слабых телефонов ---------- */
  function intro2D(imgs, onDone) {
    const T_FLASH = 5.0, T_DONE = 8.0;   // у 2D-версии своя, более короткая шкала
    const box = introShell();
    box.classList.add('lite-intro');
    const stage = box.querySelector('.intro-stage');
    const srcs = (I.thumbs || []).slice(0, 8);
    const n = Math.max(12, srcs.length);
    const cards = [];
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div');
      d.className = 'intro-card';
      d.innerHTML = srcs.length ? `<img src="${G.esc(srcs[i % srcs.length])}" alt="" style="${i >= srcs.length ? 'transform:scaleX(-1)' : ''}">` : '<span>♥</span>';
      stage.appendChild(d);
      cards.push(d);
    }
    const W = innerWidth, H = innerHeight, k = Math.min(W, H) * 0.34;
    const tl = gsap.timeline({ onComplete: () => { markSeen(); onDone(); closeIntro(box); } });
    tl.call(() => { G.sound && G.sound.play('whooshRise', { dur: 2.6 }); G.bg && G.bg.kick(3); }, null, 0);
    // Полёт: карточки вылетают из центра навстречу и проносятся мимо
    cards.forEach((c, i) => {
      const a = i * 2.399, side = Math.cos(a) * W * 0.55, up = Math.sin(a) * H * 0.4;
      tl.fromTo(c, { x: 0, y: 0, scale: 0.05, opacity: 0, rotation: (i % 2 ? -1 : 1) * 10 },
        { x: side, y: up, scale: 2.6, opacity: 1, duration: 0.9, ease: 'power2.in', onComplete: () => G.sound && G.sound.play('whistle', { pitch: 0.8 + (i % 4) * 0.15, pan: Math.sign(side) * 0.6 }) }, 0.1 + i * 0.22);
      tl.set(c, { opacity: 0 }, 0.1 + i * 0.22 + 0.9);
    });
    tl.call(() => { G.sound && G.sound.play('shimmer', { dur: 1.6 }); G.bg && G.bg.kick(1); }, null, 2.6);
    // Сбор в сердце
    cards.forEach((c, i) => {
      const [hx, hy] = heartOutline(n)[i];   // равномерно по контуру
      tl.fromTo(c, { x: (Math.random() - 0.5) * W * 1.6, y: (Math.random() - 0.5) * H * 1.6, scale: 0.4, opacity: 0, rotation: (Math.random() - 0.5) * 120 },
        { x: hx * k, y: -hy * k, scale: 0.55, opacity: 1, rotation: hx * 12, duration: 1.2, ease: 'power3.out' }, 2.6 + i * 0.05);
    });
    tl.to(stage, { scale: 1.12, duration: 0.35, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 4.3);
    tl.call(() => G.sound && G.sound.play('swell', { dur: 1 }), null, T_FLASH - 1);
    tl.call(() => { G.sound && G.sound.play('impact'); flash(box); G.vibrate([40, 30, 20]); G.hearts(W / 2, H / 2, 22); }, null, T_FLASH);
    tl.to(cards, { scale: 0, opacity: 0, duration: 0.5, stagger: 0.02, ease: 'power2.in' }, T_FLASH);
    tl.call(() => { G.sound && G.sound.play('sparkle', { dur: 1.6 }); showNames(box); }, null, T_FLASH + 0.4);
    tl.to({}, { duration: T_DONE - T_FLASH - 0.4 });
    const skip = box.querySelector('.intro-skip');
    if (skip) skip.addEventListener('click', () => { tl.progress(1); });
  }

  /* ---------- 3c. Без движения (prefers-reduced-motion) — только имена ---------- */
  function introStill(onDone) {
    const box = introShell();
    box.classList.add('lite-intro');
    showNames(box, 0.2);
    setTimeout(() => { markSeen(); onDone(); closeIntro(box); }, 2600);
  }

  /* ---------- Главный сценарий ---------- */
  G.intro = {
    async run(done) {
      const enabled = I.enabled !== false;
      const mode = !enabled ? 'off' : G.reduced ? 'still' : (G.lite || !webglOk() || !hasGsap) ? '2d' : '3d';
      const { imgs, threeOk, frame } = await preload(mode);
      await hideLoader();
      // Замок (если включён) — до «Открыть подарок»
      if (C.password && C.password.enabled && !G.preview) await new Promise(r => G.showLock(r));
      await gate();
      if (mode === 'off') { done(); return; }
      G.introPlayed = true;   // обложка не будет отсчитывать дни заново
      if (mode === 'still') { G.sound && G.sound.startMusic(Number((C.music || {}).start) || 0); introStill(done); return; }
      const musicOffset = await startMusicSynced(true);
      if (mode === '3d' && threeOk) {
        try { await intro3D(imgs, musicOffset, done, frame); return; }
        catch (e) { console.warn('3D-интро не запустилось, показываю 2D:', e); $('#intro').innerHTML = ''; }
      }
      intro2D(imgs, done);
    }
  };
})();

;
/* js\chapters\01-cover.js */
/* ОБЛОЖКА — «N дней вместе», имя, подзаголовок, кнопка «Начать».
   Поля: eyebrow, title (можно {days} {daysWord}), recipientLine, subtitle, button, photo */
(function () {
  const G = window.Gift;
  G.chapters.cover = {
    render(ch) {
      const C = G.content;
      const days = G.daysTogether();
      // Число выводим отдельным span, чтобы красиво «досчитать» до него
      let title = ch.title || '{days} {daysWord} вместе';
      if (days == null) title = ch.titleNoDate || (C.recipient ? `Для ${C.recipient}` : 'Для тебя');
      const parts = String(title).split('{days}').map(p => G.esc(G.fill(p)));
      // После интро число уже показано — сразу пишем итог (без отсчёта заново). Без интро — досчитываем от нуля.
      const start = G.lite || G.introPlayed ? days : 0;
      const h1 = parts.join(`<span class="days-num" data-to="${days}">${start == null ? '' : start.toLocaleString('ru-RU')}</span>`);
      return `
        <div class="cover center">
          ${ch.photo ? `<div class="cover-photo media" data-rise>${G.img(ch.photo, '')}</div>` : '<div class="hero-mark" aria-hidden="true">✦</div>'}
          <p class="eyebrow">${G.esc(G.fill(ch.eyebrow || C.occasion || ''))}</p>
          <h1>${h1}</h1>
          ${ch.recipientLine !== '' ? `<p class="recipient hand">${G.esc(G.fill(ch.recipientLine || '{recipient}'))}</p>` : ''}
          ${ch.subtitle ? `<p class="lead muted" data-split>${G.escBr(G.fill(ch.subtitle))}</p>` : ''}
          <div class="actions"><button class="button primary pulse" data-action="start">${G.esc(ch.button || 'Начать наше путешествие')} <span aria-hidden="true">→</span></button></div>
          ${G.footerHtml()}
        </div>`;
    },
    enter(el) {
      // Число дней «досчитывается» от нуля
      const num = el.querySelector('.days-num');
      if (num && window.gsap && !G.lite && !G.introPlayed) {
        const to = Number(num.dataset.to) || 0, o = { v: 0 };
        gsap.to(o, { v: to, duration: 2.2, ease: 'power3.out', onUpdate: () => { num.textContent = Math.round(o.v).toLocaleString('ru-RU'); } });
      }
    }
  };
})();

;
/* js\chapters\02-story.js */
/* ИСТОРИЯ — заголовок, дата, текст-воспоминание, 1–3 фото или видеокружок.
   Поля: eyebrow, title, date, text, media: [{ type: "photo"|"circle", src, poster, caption }] */
(function () {
  const G = window.Gift;

  function circle(m) {
    // Видеокружок как в Telegram: играет без звука, по нажатию — со звуком
    return `
      <figure class="circle media" data-circle>
        <div class="circle-wrap">
          <video src="${G.esc(m.src)}" ${m.poster ? `poster="${G.esc(m.poster)}"` : ''} muted playsinline loop preload="metadata"></video>
          <svg class="circle-ring" viewBox="0 0 100 100" aria-hidden="true"><circle class="base" cx="50" cy="50" r="48"/><circle class="prog" cx="50" cy="50" r="48"/></svg>
          <span class="circle-sound" aria-hidden="true">🔇</span>
        </div>
        ${m.caption ? `<figcaption class="caption hand">${G.esc(m.caption)}</figcaption>` : ''}
      </figure>`;
  }
  function photo(m, i) {
    return `
      <figure class="frame media" style="--r:${[-3, 2.5, -1.5][i % 3]}deg">
        ${G.img(m.src, m.caption)}
        ${m.caption ? `<figcaption class="caption hand">${G.esc(m.caption)}</figcaption>` : ''}
      </figure>`;
  }

  G.chapters.story = {
    render(ch, ctx) {
      const media = (ch.media || []).slice(0, 3);
      return `
        <div class="story">
          <p class="eyebrow">${G.esc(ch.eyebrow || `Глава ${ctx.number}`)}</p>
          <h2 data-split>${G.esc(G.fill(ch.title))}</h2>
          ${ch.date ? `<p class="date">${G.esc(ch.date)}</p>` : ''}
          <div class="story-media n${media.length}">${media.map((m, i) => (m.type === 'circle' ? circle(m) : photo(m, i))).join('')}</div>
          ${ch.text ? `<p class="lead" data-split>${G.escBr(G.fill(ch.text))}</p>` : ''}
        </div>`;
    },
    enter(el, ch, ctx) {
      G.$$('[data-circle]', el).forEach(fig => {
        const v = fig.querySelector('video');
        const ring = fig.querySelector('.circle-ring .prog');
        const icon = fig.querySelector('.circle-sound');
        const L = 2 * Math.PI * 48;
        ring.style.strokeDasharray = L;
        const tick = () => { if (v.duration) ring.style.strokeDashoffset = L * (1 - v.currentTime / v.duration); };
        v.addEventListener('timeupdate', tick);
        v.play().catch(() => {});
        fig.addEventListener('click', () => {
          if (v.muted) {
            v.muted = false; v.currentTime = 0; v.play().catch(() => {});
            icon.textContent = '🔊'; fig.classList.add('sound'); G.duckMusic(true); G.vibrate(15);
          } else {
            v.muted = true; icon.textContent = '🔇'; fig.classList.remove('sound'); G.duckMusic(false);
          }
        });
        ctx.onLeave(() => { v.pause(); if (!v.muted) G.duckMusic(false); });
      });
    }
  };
})();

;
/* js\chapters\03-chat.js */
/* ПЕРЕПИСКА — сообщения появляются по очереди, перед чужими — «печатает…».
   Поля: eyebrow, title, intro, chatName (имя в шапке чата, по умолчанию — recipient),
         messages: [{ from: "me"|"them", text, time, photo }], after (фраза после переписки)
   "me" — отправитель подарка (sender), "them" — получатель (recipient). */
(function () {
  const G = window.Gift;
  G.chapters.chat = {
    render(ch, ctx) {
      const C = G.content;
      const name = ch.chatName || C.recipient || '';
      return `
        <div class="chat-ch">
          <p class="eyebrow">${G.esc(ch.eyebrow || `Глава ${ctx.number}`)}</p>
          <h2 data-split>${G.esc(G.fill(ch.title || 'С чего всё началось'))}</h2>
          ${ch.intro ? `<p class="muted" data-split>${G.escBr(G.fill(ch.intro))}</p>` : ''}
          <div class="phone" data-rise>
            <div class="phone-head">
              <div class="avatar">${G.esc((name[0] || '♥').toUpperCase())}</div>
              <div><b>${G.esc(name)}</b><small class="status">в сети</small></div>
            </div>
            <div class="phone-body" aria-live="polite"></div>
          </div>
          ${ch.after ? `<p class="lead chat-after hand" style="opacity:0">${G.escBr(G.fill(ch.after))}</p>` : ''}
          <div class="actions"><button class="button small" data-skip>Показать всё сразу</button></div>
        </div>`;
    },
    enter(el, ch, ctx) {
      const body = el.querySelector('.phone-body');
      const status = el.querySelector('.status');
      const skip = el.querySelector('[data-skip]');
      const msgs = ch.messages || [];
      let i = 0, timer = null, stopped = false;

      const bubble = m => {
        const b = document.createElement('div');
        b.className = 'bubble ' + (m.from === 'me' ? 'me' : 'them');
        b.innerHTML = (m.photo ? G.img(m.photo, '', 'bubble-photo') : '') +
          (m.text ? `<span>${G.escBr(m.text)}</span>` : '') +
          (m.time ? `<small>${G.esc(m.time)}</small>` : '');
        return b;
      };
      const scroll = () => { body.scrollTop = body.scrollHeight; };
      const finish = () => {
        stopped = true; clearTimeout(timer);
        G.$$('.typing', body).forEach(t => t.remove());
        while (i < msgs.length) body.appendChild(bubble(msgs[i++]));
        status.textContent = 'в сети';
        scroll(); skip.remove();
        const after = el.querySelector('.chat-after');
        if (after) window.gsap ? gsap.to(after, { opacity: 1, y: 0, duration: 0.8, delay: 0.3 }) : (after.style.opacity = 1);
      };
      const step = () => {
        if (stopped) return;
        if (i >= msgs.length) return finish();
        const m = msgs[i];
        const show = () => {
          if (stopped) return;
          G.$$('.typing', body).forEach(t => t.remove());
          status.textContent = 'в сети';
          const b = bubble(m); body.appendChild(b); i++;
          if (window.gsap && !G.lite) gsap.from(b, { scale: 0.7, opacity: 0, y: 12, duration: 0.35, ease: 'back.out(2)', transformOrigin: m.from === 'me' ? '100% 100%' : '0% 100%' });
          if (m.from !== 'me') G.vibrate(10);
          if (G.sound) G.sound.play('bloop', { me: m.from === 'me' });
          scroll();
          timer = setTimeout(step, 650);
        };
        if (m.from === 'me') { timer = setTimeout(show, 450); return; }
        // «печатает…» — дольше для длинных сообщений
        const t = document.createElement('div');
        t.className = 'bubble them typing';
        t.innerHTML = '<i></i><i></i><i></i>';
        body.appendChild(t); scroll();
        status.textContent = 'печатает…';
        // Тихие клики «печатает…»
        const typingMs = Math.min(2200, 700 + (m.text || '').length * 28);
        for (let k = 0; k < Math.min(7, Math.round(typingMs / 260)); k++) {
          const ct = setTimeout(() => { if (!stopped && t.isConnected && G.sound) G.sound.play('click'); }, 120 + k * (200 + Math.random() * 120));
          ctx.onLeave(() => clearTimeout(ct));
        }
        timer = setTimeout(show, typingMs);
      };
      skip.addEventListener('click', finish);
      if (G.reduced) finish(); else timer = setTimeout(step, 600);
      ctx.onLeave(() => { stopped = true; clearTimeout(timer); });
    }
  };
})();

;
/* js\chapters\04-polaroids.js */
/* ГАЛЕРЕЯ-ПОЛАРОИДЫ — фото разбросаны по «столу», их можно двигать пальцем,
   тап — увеличить с подписью.
   Поля: eyebrow, title, intro, hint, photos: [{ src, caption }]  (лучше 3–8 штук) */
(function () {
  const G = window.Gift;

  // Одинаковый «случайный» разброс при каждом открытии
  const rnd = seed => () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);

  G.openLightbox = (src, caption, fromEl) => {
    const box = G.html(`
      <div class="lightbox" role="dialog" aria-label="Фото">
        <figure class="lightbox-card">
          ${G.img(src, caption)}
          ${caption ? `<figcaption class="hand">${G.esc(caption)}</figcaption>` : ''}
        </figure>
        <p class="lightbox-close muted">нажми, чтобы закрыть</p>
      </div>`);
    document.body.appendChild(box);
    const card = box.querySelector('.lightbox-card');
    const rot = fromEl ? (gsap.getProperty(fromEl, 'rotation') || 0) : 0;
    if (window.gsap && !G.lite) {
      gsap.fromTo(box, { backgroundColor: 'rgba(0,0,0,0)' }, { backgroundColor: 'rgba(0,0,0,0.72)', duration: 0.35 });
      gsap.fromTo(card, { scale: 0.4, rotation: rot, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.55, ease: 'back.out(1.4)' });
    }
    G.vibrate(12);
    const close = () => {
      if (window.gsap && !G.lite) gsap.to(box, { opacity: 0, duration: 0.25, onComplete: () => box.remove() });
      else box.remove();
    };
    box.addEventListener('click', close);
    return close;
  };

  G.chapters.polaroids = {
    render(ch, ctx) {
      const photos = ch.photos || [];
      return `
        <div class="polaroids-ch">
          <p class="eyebrow">${G.esc(ch.eyebrow || `Глава ${ctx.number}`)}</p>
          <h2 data-split>${G.esc(G.fill(ch.title || 'Наши кадры'))}</h2>
          ${ch.intro ? `<p class="muted" data-split>${G.escBr(G.fill(ch.intro))}</p>` : ''}
          <div class="table" data-noswipe>
            ${photos.map((p, i) => `
              <figure class="polaroid" data-i="${i}">
                ${G.img(p.src, p.caption)}
                <figcaption class="hand">${G.esc(p.caption || '')}</figcaption>
              </figure>`).join('')}
          </div>
          <p class="hint muted">${G.esc(ch.hint || 'Двигай фото пальцем, нажми — чтобы рассмотреть')}</p>
        </div>`;
    },
    enter(el, ch, ctx) {
      const table = el.querySelector('.table');
      const cards = G.$$('.polaroid', table);
      const photos = ch.photos || [];
      const r = rnd(7 + cards.length);
      const W = table.clientWidth, H = table.clientHeight;
      const cw = cards[0] ? cards[0].offsetWidth : 150, chh = cards[0] ? cards[0].offsetHeight : 180;
      // Раскладываем по сетке с небольшим «беспорядком»
      const cols = cards.length > 4 ? 3 : 2;
      const rows = Math.ceil(cards.length / cols);
      const pad = 18;   // отступ от краёв стола (повёрнутые углы не вылезают)
      cards.forEach((c, i) => {
        const col = i % cols, row = Math.floor(i / cols);
        const x = pad + (W - cw - pad * 2) * (cols === 1 ? 0.5 : col / (cols - 1)) + (r() - 0.5) * 20;
        const y = pad + (H - chh - pad * 2) * (rows === 1 ? 0.5 : row / (rows - 1)) + (r() - 0.5) * 16;
        const rot = (r() - 0.5) * 22;
        gsap.set(c, { x, y, rotation: rot, zIndex: i + 1 });
        if (!G.lite) gsap.from(c, { y: y - 260 - r() * 120, rotation: rot + (r() - 0.5) * 60, opacity: 0, duration: 0.9, delay: 0.1 + i * 0.12, ease: 'power3.out' });
      });

      let z = cards.length + 1;
      const open = c => G.openLightbox(photos[c.dataset.i].src, photos[c.dataset.i].caption, c);
      if (window.Draggable) {
        const ds = Draggable.create(cards, {
          bounds: table, zIndexBoost: false,
          onPress() { gsap.set(this.target, { zIndex: ++z }); gsap.to(this.target, { scale: 1.06, duration: 0.2 }); },
          onRelease() { gsap.to(this.target, { scale: 1, duration: 0.25 }); },
          onDragEnd() { G.vibrate(8); },
          onClick() { open(this.target); }
        });
        ctx.onLeave(() => ds.forEach(d => d.kill()));
      } else {
        cards.forEach(c => c.addEventListener('click', () => open(c)));
      }
      ctx.onLeave(() => G.$$('.lightbox').forEach(b => b.remove()));
    }
  };
})();

;
/* js\chapters\05-carousel.js */
/* 3D-КАРУСЕЛЬ МОМЕНТОВ — фото по кругу, свайп крутит карусель.
   Поля: eyebrow, title, intro, photos: [{ src, caption }]  (от 3 до 12 штук) */
(function () {
  const G = window.Gift;
  G.chapters.carousel = {
    render(ch, ctx) {
      const photos = ch.photos || [];
      return `
        <div class="carousel-ch">
          <p class="eyebrow">${G.esc(ch.eyebrow || `Глава ${ctx.number}`)}</p>
          <h2 data-split>${G.esc(G.fill(ch.title || 'Моменты'))}</h2>
          ${ch.intro ? `<p class="muted" data-split>${G.escBr(G.fill(ch.intro))}</p>` : ''}
          <div class="carousel" data-noswipe>
            <div class="ring">
              ${photos.map((p, i) => `<figure class="slide" data-i="${i}">${G.img(p.src, p.caption)}</figure>`).join('')}
            </div>
          </div>
          <p class="carousel-caption hand"></p>
          <div class="actions carousel-btns">
            <button class="icon-btn big" data-rot="-1" aria-label="Предыдущее фото"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
            <button class="icon-btn big" data-rot="1" aria-label="Следующее фото"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
          </div>
        </div>`;
    },
    enter(el, ch, ctx) {
      const photos = ch.photos || [];
      const n = photos.length;
      if (!n) return;
      const wrap = el.querySelector('.carousel');
      const ring = el.querySelector('.ring');
      const slides = G.$$('.slide', ring);
      const cap = el.querySelector('.carousel-caption');
      const step = 360 / n;
      const cardW = slides[0].offsetWidth;
      // Радиус круга: чтобы карточки не налезали друг на друга
      const radius = Math.round((cardW / 2) / Math.tan(Math.PI / Math.max(n, 3)) * 1.15);
      slides.forEach((s, i) => { s.style.transform = `rotateY(${i * step}deg) translateZ(${radius}px)`; });
      ring.style.transform = `translateZ(${-radius}px)`;

      const state = { rot: 0 };
      let front = -1;
      const render = () => {
        ring.style.transform = `translateZ(${-radius}px) rotateY(${state.rot}deg)`;
        // Дальние карточки темнее и прозрачнее
        slides.forEach((s, i) => {
          const a = ((i * step + state.rot) % 360 + 360) % 360;
          const k = (Math.cos(a * Math.PI / 180) + 1) / 2;
          s.style.opacity = (0.25 + 0.75 * k).toFixed(2);
          s.style.filter = G.lite ? '' : `brightness(${(0.5 + 0.5 * k).toFixed(2)})`;
        });
        const f = ((Math.round(-state.rot / step) % n) + n) % n;
        if (f !== front) {
          front = f;
          cap.textContent = photos[f].caption || '';
          if (window.gsap && !G.lite) gsap.fromTo(cap, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.4 });
        }
      };
      const snap = (v = 0) => {
        const target = Math.round((state.rot + v * 0.25) / step) * step;
        gsap.to(state, { rot: target, duration: 0.9, ease: 'power3.out', onUpdate: render, onComplete: () => G.vibrate(6) });
      };

      // Медленное автовращение, пока человек не тронул карусель
      let idle = G.reduced ? null : gsap.to(state, { rot: '-=360', duration: 60, ease: 'none', repeat: -1, onUpdate: render });
      const stopIdle = () => { if (idle) { idle.kill(); idle = null; } };

      // Перетаскивание пальцем
      let dragging = false, lastX = 0, lastT = 0, vel = 0;
      wrap.addEventListener('pointerdown', e => {
        stopIdle(); gsap.killTweensOf(state);
        dragging = true; lastX = e.clientX; lastT = performance.now(); vel = 0;
        wrap.setPointerCapture(e.pointerId);
      });
      wrap.addEventListener('pointermove', e => {
        if (!dragging) return;
        const now = performance.now();
        const dx = e.clientX - lastX;
        state.rot += dx * 0.35;
        vel = dx / Math.max(1, now - lastT) * 16 * 0.35;
        lastX = e.clientX; lastT = now;
        render();
      });
      const up = () => { if (!dragging) return; dragging = false; snap(vel * 12); };
      wrap.addEventListener('pointerup', up);
      wrap.addEventListener('pointercancel', up);
      // Тап по передней карточке — открыть крупно
      wrap.addEventListener('click', e => {
        const s = e.target.closest('.slide');
        if (s && Number(s.dataset.i) === front && Math.abs(vel) < 1) G.openLightbox(photos[front].src, photos[front].caption, null);
      });
      G.$$('[data-rot]', el).forEach(b => b.addEventListener('click', () => {
        stopIdle(); gsap.killTweensOf(state);
        state.rot = Math.round(state.rot / step) * step;
        gsap.to(state, { rot: state.rot - Number(b.dataset.rot) * step, duration: 0.8, ease: 'power3.out', onUpdate: render });
      }));
      render();
      if (!G.lite) gsap.from(wrap, { scale: 0.7, opacity: 0, duration: 1.2, ease: 'power3.out' });
      ctx.onLeave(() => { stopIdle(); gsap.killTweensOf(state); G.$$('.lightbox').forEach(b => b.remove()); });
    }
  };
})();

;
/* js\chapters\06-timeline.js */
/* ТАЙМЛАЙН — линия времени с ключевыми датами.
   При прокрутке точки загораются и показывают подпись.
   Поля: eyebrow, title, intro, events: [{ date, title, text, photo }] */
(function () {
  const G = window.Gift;
  G.chapters.timeline = {
    render(ch, ctx) {
      return `
        <div class="timeline-ch">
          <p class="eyebrow">${G.esc(ch.eyebrow || `Глава ${ctx.number}`)}</p>
          <h2 data-split>${G.esc(G.fill(ch.title || 'Наш путь'))}</h2>
          ${ch.intro ? `<p class="muted" data-split>${G.escBr(G.fill(ch.intro))}</p>` : ''}
          <div class="tl">
            <div class="tl-line"><i></i></div>
            ${(ch.events || []).map(e => `
              <article class="tl-event">
                <span class="tl-dot" aria-hidden="true"></span>
                <p class="date">${G.esc(e.date || '')}</p>
                <h3>${G.esc(G.fill(e.title || ''))}</h3>
                <div class="tl-more">
                  ${e.text ? `<p class="muted">${G.escBr(G.fill(e.text))}</p>` : ''}
                  ${e.photo ? `<div class="tl-photo media">${G.img(e.photo, e.title)}</div>` : ''}
                </div>
              </article>`).join('')}
          </div>
        </div>`;
    },
    enter(el, ch, ctx) {
      const events = G.$$('.tl-event', el);
      const line = el.querySelector('.tl-line i');
      const tl = el.querySelector('.tl');
      let lit = 0;
      const light = ev => {
        if (ev.classList.contains('lit')) return;
        ev.classList.add('lit');
        G.vibrate(8);
        lit++;
      };
      // Линия «дорисовывается» по мере прокрутки
      const onScroll = () => {
        const r = tl.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (innerHeight * 0.7 - r.top) / r.height));
        line.style.transform = `scaleY(${p})`;
        // Докрутили до конца — зажигаем все оставшиеся точки
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 4) {
          events.forEach((ev, i) => setTimeout(() => light(ev), i * 120));
          line.style.transform = 'scaleY(1)';
        }
      };
      el.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
      if ('IntersectionObserver' in window) {
        let delay = 0;
        const io = new IntersectionObserver(entries => {
          entries.forEach(en => {
            if (!en.isIntersecting) return;
            // Видимые сразу — загораются по очереди
            setTimeout(() => light(en.target), delay);
            delay += 350;
            setTimeout(() => { delay = 0; }, 400);
            io.unobserve(en.target);
          });
        }, { root: el, rootMargin: '0px 0px -25% 0px', threshold: 0.2 });
        events.forEach(e => io.observe(e));
        ctx.onLeave(() => io.disconnect());
      } else events.forEach(light);
      ctx.onLeave(() => el.removeEventListener('scroll', onScroll));
    }
  };
})();

;
/* js\chapters\07-reasons.js */
/* «ПРИЧИНЫ, ПОЧЕМУ ТЫ МНЕ ДОРОГ(А)» — колода карточек.
   Тап — карточка переворачивается и показывает причину, ещё тап — улетает, открывая следующую.
   Поля: eyebrow, title, intro, cards: [{ text, front }], done (фраза в конце) */
(function () {
  const G = window.Gift;
  G.chapters.reasons = {
    render(ch, ctx) {
      const cards = ch.cards || [];
      return `
        <div class="reasons-ch center">
          <p class="eyebrow">${G.esc(ch.eyebrow || `Глава ${ctx.number}`)}</p>
          <h2 data-split>${G.esc(G.fill(ch.title || 'Почему ты мне дорог(а)'))}</h2>
          ${ch.intro ? `<p class="muted" data-split>${G.escBr(G.fill(ch.intro))}</p>` : ''}
          <div class="deck" data-noswipe>
            <div class="deck-done hand">${G.escBr(G.fill(ch.done || 'И это далеко не все причины ♥'))}</div>
            ${cards.map((c, i) => `
              <button class="rcard" data-i="${i}" style="--i:${i}" aria-label="Причина ${i + 1}">
                <span class="rcard-in">
                  <span class="rcard-face rcard-front"><span class="rcard-num">№ ${i + 1}</span><span class="rcard-heart">♥</span><span class="muted">${G.esc(c.front || 'нажми')}</span></span>
                  <span class="rcard-face rcard-back"><span class="hand">${G.escBr(G.fill(c.text))}</span></span>
                </span>
              </button>`).reverse().join('')}
          </div>
          <p class="deck-count muted"><span>0</span> / ${cards.length}</p>
          <div class="actions"><button class="button small" data-reshuffle hidden>Собрать колоду заново</button></div>
        </div>`;
    },
    enter(el) {
      const deck = el.querySelector('.deck');
      const count = el.querySelector('.deck-count span');
      const again = el.querySelector('[data-reshuffle]');
      const all = () => G.$$('.rcard', deck).sort((a, b) => a.dataset.i - b.dataset.i);
      let pos = 0, seen = 0;
      const layout = (now) => all().forEach((c, i) => {
        const d = i - pos;
        if (d < 0) return;
        const v = { y: d * 6, x: d * 3, rotation: d ? (d % 2 ? 2.5 : -2) : 0, scale: 1 - d * 0.035 };
        now ? gsap.set(c, v) : gsap.to(c, { ...v, duration: 0.4, ease: 'power2.out' });
      });
      layout(true);
      if (!G.lite) gsap.from(all(), { opacity: 0, yPercent: 30, stagger: 0.06, duration: 0.6, ease: 'power3.out' });

      deck.addEventListener('click', e => {
        const c = e.target.closest('.rcard');
        if (!c || Number(c.dataset.i) !== pos) return;
        if (!c.classList.contains('flipped')) {
          c.classList.add('flipped');
          if (G.sound) G.sound.play('flip');
          seen = Math.max(seen, pos + 1);
          count.textContent = seen;
          G.vibrate(15);
          const r = c.getBoundingClientRect();
          G.hearts(r.left + r.width / 2, r.top + r.height / 2, 8);
        } else {
          // Улетает в сторону
          const dir = pos % 2 ? 1 : -1;
          if (G.sound) G.sound.play('whoosh', { up: dir > 0 });
          gsap.to(c, { x: dir * innerWidth, rotation: dir * 30, opacity: 0, duration: 0.6, ease: 'power2.in' });
          pos++;
          layout();
          if (pos >= all().length) { again.hidden = false; G.vibrate([20, 40, 20]); }
        }
      });
      again.addEventListener('click', () => {
        pos = 0; again.hidden = true;
        all().forEach(c => { c.classList.remove('flipped'); gsap.set(c, { opacity: 1, x: 0 }); });
        layout();
      });
    }
  };
})();

;
/* js\chapters\08-scratch.js */
/* СКРЕТЧ-КАРТА — стираешь пальцем слой, под ним фото или фраза-сюрприз.
   Поля: eyebrow, title, intro, cover (надпись на слое), reveal: { photo, text }, after (фраза после) */
(function () {
  const G = window.Gift;
  G.chapters.scratch = {
    render(ch, ctx) {
      const r = ch.reveal || {};
      return `
        <div class="scratch-ch center">
          <p class="eyebrow">${G.esc(ch.eyebrow || `Глава ${ctx.number}`)}</p>
          <h2 data-split>${G.esc(G.fill(ch.title || 'Сюрприз'))}</h2>
          ${ch.intro ? `<p class="muted" data-split>${G.escBr(G.fill(ch.intro))}</p>` : ''}
          <div class="scratch ${r.photo ? 'has-photo' : ''}" data-noswipe>
            <div class="scratch-under">
              ${r.photo ? G.img(r.photo, r.text || '') : ''}
              ${r.text ? `<p class="scratch-text hand">${G.escBr(G.fill(r.text))}</p>` : ''}
            </div>
            <canvas class="scratch-cover" aria-label="Сотри пальцем"></canvas>
          </div>
          <p class="scratch-after lead" style="opacity:0">${G.escBr(G.fill(ch.after || ''))}</p>
        </div>`;
    },
    enter(el, ch) {
      const box = el.querySelector('.scratch');
      const cv = box.querySelector('canvas');
      const c = cv.getContext('2d', { willReadFrequently: true });
      const dpr = Math.min(2, devicePixelRatio || 1);
      const W = box.clientWidth, H = box.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      c.scale(dpr, dpr);
      const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

      // Рисуем «защитный слой»: градиент, блёстки и надпись
      const g = c.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, css('--scratch-1')); g.addColorStop(1, css('--scratch-2'));
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 120; i++) {
        c.fillStyle = `rgba(255,255,255,${Math.random() * 0.5})`;
        c.beginPath(); c.arc(Math.random() * W, Math.random() * H, Math.random() * 1.6, 0, 7); c.fill();
      }
      c.fillStyle = 'rgba(255,255,255,.92)';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `600 ${Math.round(W / 11)}px Hand, cursive`;
      c.fillText(ch.cover || 'сотри меня ♥', W / 2, H / 2);

      c.globalCompositeOperation = 'destination-out';
      c.lineCap = c.lineJoin = 'round';
      c.lineWidth = Math.max(36, W / 9);
      let down = false, lx = 0, ly = 0, opened = false, moves = 0, lastSnd = 0;
      const pt = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      const check = () => {
        // Сколько процентов слоя уже стёрто (проверяем каждую 8-ю точку — быстро)
        const d = c.getImageData(0, 0, cv.width, cv.height).data;
        let clear = 0, tot = 0;
        for (let i = 3; i < d.length; i += 32) { tot++; if (d[i] < 40) clear++; }
        if (clear / tot > 0.5) reveal();
      };
      const reveal = () => {
        if (opened) return;
        opened = true;
        G.vibrate([30, 50, 30]);
        if (G.sound) G.sound.play('sparkle', { dur: 0.9, n: 10 });
        const r = box.getBoundingClientRect();
        G.hearts(r.left + r.width / 2, r.top + r.height / 2, 16);
        gsap.to(cv, { opacity: 0, duration: 0.6, onComplete: () => cv.remove() });
        gsap.to(el.querySelector('.scratch-after'), { opacity: 1, duration: 0.8, delay: 0.3 });
      };
      cv.addEventListener('pointerdown', e => { down = true; [lx, ly] = pt(e); cv.setPointerCapture(e.pointerId); c.beginPath(); c.arc(lx, ly, c.lineWidth / 2, 0, 7); c.fill(); });
      cv.addEventListener('pointermove', e => {
        if (!down) return;
        const [x, y] = pt(e);
        c.beginPath(); c.moveTo(lx, ly); c.lineTo(x, y); c.stroke();
        // Шуршание — не чаще раза в 70 мс
        const nowMs = performance.now();
        if (G.sound && !opened && nowMs - lastSnd > 70 && Math.hypot(x - lx, y - ly) > 2) { lastSnd = nowMs; G.sound.play('scratch'); }
        lx = x; ly = y;
        if (++moves % 12 === 0) { G.vibrate(4); check(); }
      });
      const up = () => { if (down) { down = false; check(); } };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);
    }
  };
})();

;
/* js\chapters\09-quiz.js */
/* МИНИ-КВИЗ «Насколько хорошо ты меня знаешь» — 3–5 вопросов с милой реакцией.
   Поля: eyebrow, title, intro,
         questions: [{ q, options: [...], correct: номер_правильного_с_0 (или null — любой ответ хорош),
                       right: "реакция на верный", wrong: "реакция на неверный" }],
         results: [{ min: 0, text: "..." }, { min: 3, text: "..." }]  — фраза по числу верных ответов */
(function () {
  const G = window.Gift;
  const RIGHT = ['Да! Ты помнишь ♥', 'Конечно! Я так и знал(а) 💛', 'В точку! ✨'];
  const WRONG = ['Почти! Но я всё равно тебя люблю', 'Не угадал(а), но это мило 🙈', 'Мимо — зато теперь знаешь!'];

  G.chapters.quiz = {
    render(ch, ctx) {
      const qs = ch.questions || [];
      return `
        <div class="quiz-ch">
          <p class="eyebrow">${G.esc(ch.eyebrow || `Глава ${ctx.number}`)}</p>
          <h2 data-split>${G.esc(G.fill(ch.title || 'Насколько хорошо ты меня знаешь?'))}</h2>
          ${ch.intro ? `<p class="muted" data-split>${G.escBr(G.fill(ch.intro))}</p>` : ''}
          <div class="quiz-dots">${qs.map(() => '<i></i>').join('')}</div>
          <div class="quiz-box"></div>
        </div>`;
    },
    enter(el, ch) {
      const qs = ch.questions || [];
      const box = el.querySelector('.quiz-box');
      const dots = G.$$('.quiz-dots i', el);
      let n = 0, score = 0, scored = 0;

      const show = () => {
        dots.forEach((d, i) => d.classList.toggle('on', i <= n));
        if (n >= qs.length) return result();
        const q = qs[n];
        box.innerHTML = `
          <div class="question">
            <p class="muted">Вопрос ${n + 1} из ${qs.length}</p>
            <h3>${G.esc(G.fill(q.q))}</h3>
            <div class="choices">${(q.options || []).map((o, i) => `<button class="choice" data-o="${i}" style="--i:${i}">${G.esc(o)}</button>`).join('')}</div>
            <p class="reaction hand" aria-live="polite"></p>
            <div class="actions"><button class="button primary small" data-nextq hidden>${n + 1 < qs.length ? 'Следующий вопрос →' : 'Узнать результат →'}</button></div>
          </div>`;
        // Появление — CSS-анимацией (класс .q-in): её ведёт сам браузер, и на телефоне она не может «застрять» на полпути
        box.firstElementChild.classList.add('q-in');
      };

      const result = () => {
        const res = [...(ch.results || [])].sort((a, b) => (a.min || 0) - (b.min || 0)).filter(r => scored ? score >= (r.min || 0) : true).pop();
        box.innerHTML = `
          <div class="question center">
            ${scored ? `<p class="quiz-score serif">${score} из ${scored}</p>` : ''}
            <p class="lead hand">${G.escBr(G.fill(res ? res.text : 'Ты знаешь меня лучше всех ♥'))}</p>
            <div class="actions"><button class="button small" data-again>Пройти ещё раз</button></div>
          </div>`;
        const r = box.getBoundingClientRect();
        G.hearts(r.left + r.width / 2, r.top + 40, 18);
        G.vibrate([20, 40, 20, 40, 20]);
      };

      box.addEventListener('click', e => {
        if (e.target.closest('[data-again]')) { n = 0; score = 0; scored = 0; return show(); }
        if (e.target.closest('[data-nextq]')) { n++; return show(); }
        const b = e.target.closest('.choice');
        if (!b || box.querySelector('.choice[disabled]')) return;
        const q = qs[n];
        const pick = Number(b.dataset.o);
        const hasCorrect = Number.isInteger(q.correct);
        const ok = !hasCorrect || pick === q.correct;
        G.$$('.choice', box).forEach((c, i) => {
          c.disabled = true;
          if (hasCorrect && i === q.correct) c.classList.add('right');
        });
        b.classList.add(ok ? 'right' : 'wrong', 'picked');
        if (hasCorrect) { scored++; if (ok) score++; }
        const rx = box.querySelector('.reaction');
        rx.textContent = ok ? (q.right || RIGHT[n % RIGHT.length]) : (q.wrong || WRONG[n % WRONG.length]);
        if (ok) { const r = b.getBoundingClientRect(); G.hearts(r.left + r.width / 2, r.top, 10); G.vibrate(20); }
        else { G.vibrate([40, 30, 40]); if (window.gsap) gsap.fromTo(b, { x: -8 }, { x: 0, duration: 0.5, ease: 'elastic.out(1,0.3)' }); }
        rx.classList.toggle('q-pop', false); void rx.offsetWidth; rx.classList.add('q-pop');
        box.querySelector('[data-nextq]').hidden = false;
      });
      show();
    }
  };
})();

;
/* js\chapters\10-letter.js */
/* ПИСЬМО — 3D-конверт. По тапу открывается клапан, письмо выезжает,
   текст проявляется построчно.
   Поля: eyebrow, title, intro, envelopeLabel (надпись на конверте), text, signature */
(function () {
  const G = window.Gift;
  G.chapters.letter = {
    render(ch, ctx) {
      const C = G.content;
      return `
        <div class="letter-ch center">
          <p class="eyebrow">${G.esc(ch.eyebrow || `Глава ${ctx.number}`)}</p>
          <h2 data-split>${G.esc(G.fill(ch.title || 'Письмо для тебя'))}</h2>
          ${ch.intro ? `<p class="muted" data-split>${G.escBr(G.fill(ch.intro))}</p>` : ''}
          <button class="envelope" aria-label="Открыть письмо">
            <span class="env-back"></span>
            <span class="env-paper"><span class="env-lines"></span></span>
            <span class="env-front"></span>
            <span class="env-flap"></span>
            <span class="env-seal">♥</span>
            <span class="env-label hand">${G.esc(G.fill(ch.envelopeLabel || '{recipient}'))}</span>
          </button>
          <p class="env-hint muted">нажми на конверт</p>
          <article class="paper" hidden>
            <div class="paper-text serif">${G.escBr(G.fill(ch.text || ''))}</div>
            <p class="paper-sign hand">${G.escBr(G.fill(ch.signature || 'Твой {sender}'))}</p>
          </article>
        </div>`;
    },
    enter(el, ch, ctx) {
      const env = el.querySelector('.envelope');
      const paper = el.querySelector('.paper');
      const hint = el.querySelector('.env-hint');
      if (!G.lite) gsap.to(env, { y: -6, duration: 1.6, yoyo: true, repeat: -1, ease: 'sine.inOut' });

      env.addEventListener('click', () => {
        if (env.classList.contains('open')) return;
        env.classList.add('open');
        G.vibrate([15, 30, 15]);
        if (G.sound) G.sound.play('paper');
        gsap.killTweensOf(env);
        const showPaper = () => {
          env.hidden = true; hint.hidden = true;
          paper.hidden = false;
          const lines = G.splitLines(paper.querySelector('.paper-text'));
          const sign = paper.querySelector('.paper-sign');
          if (G.lite) return;
          const tl = gsap.timeline();
          tl.from(paper, { y: 80, scale: 0.85, opacity: 0, duration: 0.7, ease: 'power3.out' });
          // Каждая строка проявляется по очереди
          lines.forEach((ws, i) => tl.from(ws, { opacity: 0, y: 6, duration: 0.6, ease: 'power2.out' }, 0.5 + i * 0.32));
          tl.from(sign, { opacity: 0, x: -20, duration: 0.9 }, '>-0.1');
          // Если письмо длинное — плавно прокручиваем вниз вслед за текстом
          tl.eventCallback('onUpdate', () => {
            const scr = el;
            const target = paper.offsetTop + paper.offsetHeight * tl.progress() - scr.clientHeight * 0.6;
            if (target > scr.scrollTop) scr.scrollTop += (target - scr.scrollTop) * 0.05;
          });
          ctx.onLeave(() => tl.kill());
        };
        if (G.lite) return showPaper();
        const tl = gsap.timeline({ onComplete: showPaper });
        tl.to(env.querySelector('.env-seal'), { scale: 0, opacity: 0, duration: 0.3 })
          .to(env.querySelector('.env-label'), { opacity: 0, duration: 0.3 }, 0)
          .to(env.querySelector('.env-flap'), { rotationX: 180, duration: 0.7, ease: 'power2.inOut' }, 0.15)
          .set(env.querySelector('.env-flap'), { zIndex: 0 })
          .to(env.querySelector('.env-paper'), { yPercent: -55, duration: 0.8, ease: 'power2.out' })
          .to(env, { y: 60, opacity: 0, scale: 0.9, duration: 0.5, ease: 'power2.in' }, '+=0.15');
      });
    }
  };
})();

;
/* js\chapters\11-finale.js */
/* ФИНАЛ — частицы собираются в сердце (или в фото), живой счётчик
   «вместе X дней Y часов Z минут», финальная фраза, кнопка «Пройти заново».
   Поля: eyebrow, title, shape: "heart" | "photo", photo (для shape: "photo"),
         counterLabel, phrase, button
   Здесь работает three.js (vendor/three-lite.js) — он грузится заранее, за 2 главы до финала. */
(function () {
  const G = window.Gift;

  // Подгрузка three.js по требованию (один раз)
  let threePromise = null;
  G.loadThree = () => {
    if (window.THREE) return Promise.resolve(window.THREE);
    if (!threePromise) threePromise = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'vendor/three-lite.js'; s.async = true;
      s.onload = () => (window.THREE ? res(window.THREE) : rej(new Error('three.js не загрузился')));
      s.onerror = rej;
      document.head.appendChild(s);
    });
    return threePromise;
  };

  // Точки внутри сердца (классическая формула (x²+y²−1)³ − x²y³ ≤ 0)
  function heartPoints(n) {
    const pts = [];
    while (pts.length < n) {
      const x = (Math.random() * 2 - 1) * 1.25, y = (Math.random() * 2.5 - 1.1);
      const a = x * x + y * y - 1;
      if (a * a * a - x * x * y * y * y <= 0) pts.push([x * 1.45, (y - 0.15) * 1.45, (Math.random() - 0.5) * 0.45]);
    }
    return pts;
  }

  // Точки из фотографии: каждая точка — пиксель уменьшенной картинки
  function photoPoints(src, max) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.sqrt(max / (img.width * img.height));
        const w = Math.max(10, Math.round(img.width * k)), h = Math.max(10, Math.round(img.height * k));
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const c = cv.getContext('2d'); c.drawImage(img, 0, 0, w, h);
        const d = c.getImageData(0, 0, w, h).data;
        const size = 3.4, pts = [], cols = [];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          pts.push([(x / w - 0.5) * size * (w / Math.max(w, h)) * 1.3, -(y / h - 0.5) * size * (h / Math.max(w, h)) * 1.3, (Math.random() - 0.5) * 0.08]);
          cols.push([d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]);
        }
        res({ pts, cols });
      };
      img.onerror = rej;
      img.src = src;
    });
  }

  function spriteTexture(THREE) {
    const s = document.createElement('canvas'); s.width = s.height = 64;
    const c = s.getContext('2d');
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(s); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  async function startParticles(host, ch, ctx) {
    const THREE = await G.loadThree();
    const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const dark = css('color-scheme') !== 'light';
    let data;
    if (ch.shape === 'photo' && ch.photo) {
      data = await photoPoints(ch.photo, G.lite ? 2500 : 6500);
    } else {
      const pts = heartPoints(G.lite ? 1400 : 3600);
      const a = new THREE.Color(css('--accent')), b = new THREE.Color(css('--gold'));
      data = { pts, cols: pts.map(p => { const c = a.clone().lerp(b, Math.min(1, Math.max(0, (p[1] + 1.4) / 2.8))); return [c.r, c.g, c.b]; }) };
    }
    const N = data.pts.length;
    const W = host.clientWidth, H = host.clientHeight;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, G.lite ? 1 : 1.75));
    renderer.setSize(W, H);
    host.appendChild(renderer.domElement);
    // Светящееся сердце видно сразу при входе; частицы собираются поверх, и оно плавно гаснет
    const glow = host.querySelector('.heart-glow');
    if (glow) gsap.to(glow, { opacity: 0, duration: 2.4, delay: 0.6, ease: 'power1.in', onComplete: () => glow.remove() });
    // Контекст WebGL не дали или потеряли (бывает на телефонах) — показываем запасное сердце
    const gl = renderer.getContext();
    if (!gl || gl.isContextLost()) throw new Error('WebGL недоступен');
    renderer.domElement.addEventListener('webglcontextlost', () => { alive = false; host.innerHTML = '<div class="heart-fallback">♥</div>'; });
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 100);
    camera.position.z = W < H ? 6.4 : 5.6;

    const target = new Float32Array(N * 3), from = new Float32Array(N * 3), pos = new Float32Array(N * 3), col = new Float32Array(N * 3), delay = new Float32Array(N);
    data.pts.forEach((p, i) => {
      target.set(p, i * 3); col.set(data.cols[i], i * 3);
      // Старт — частицы разбросаны далеко вокруг
      // Старт — облако вокруг сердца, в кадре: сердце видно с первой секунды
      const r = 2.2 + Math.random() * 2.8, t = Math.random() * Math.PI * 2, u = Math.acos(Math.random() * 2 - 1);
      from[i * 3] = r * Math.sin(u) * Math.cos(t); from[i * 3 + 1] = r * Math.sin(u) * Math.sin(t); from[i * 3 + 2] = r * Math.cos(u) - 2;
      delay[i] = Math.random() * 0.4;
    });
    pos.set(from);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const photo = ch.shape === 'photo';
    const mat = new THREE.PointsMaterial({
      size: photo ? 0.075 : 0.085, map: spriteTexture(THREE), vertexColors: true, transparent: true, depthWrite: false,
      blending: dark && !photo ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true
    });
    const points = new THREE.Points(geo, mat);
    scene.add(points);

    const anim = { p: 0 };
    let assembling = true, raf = 0, alive = true, t0 = performance.now();
    const ease = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const assemble = (dur = 2.6) => {
      assembling = true; anim.p = 0;
      gsap.to(anim, { p: 1, duration: G.reduced ? 0.01 : dur, ease: 'none', onComplete: () => { assembling = false; G.vibrate([25, 60, 25]); } });
    };
    const tilt = { x: 0, y: 0 };
    const onMove = e => { tilt.x = (e.clientX / innerWidth - 0.5); tilt.y = (e.clientY / innerHeight - 0.5); };
    addEventListener('pointermove', onMove, { passive: true });

    const loop = now => {
      if (!alive) return;
      raf = requestAnimationFrame(loop);
      const time = (now - t0) / 1000;
      if (assembling) {
        for (let i = 0; i < N; i++) {
          const k = ease(Math.min(1, Math.max(0, (anim.p * 1.4 - delay[i]) / 1)));
          const j = i * 3;
          pos[j] = from[j] + (target[j] - from[j]) * k;
          pos[j + 1] = from[j + 1] + (target[j + 1] - from[j + 1]) * k;
          pos[j + 2] = from[j + 2] + (target[j + 2] - from[j + 2]) * k;
        }
        geo.attributes.position.needsUpdate = true;
      }
      // Лёгкое «сердцебиение» и покачивание
      const beat = photo ? 1 : 1 + 0.045 * Math.pow(Math.max(0, Math.sin(time * 2.6)), 10);
      points.scale.setScalar(beat);
      points.rotation.y = Math.sin(time * 0.45) * (photo ? 0.18 : 0.4) + tilt.x * 0.4;
      points.rotation.x = tilt.y * 0.25;
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);
    assemble();

    // Тап по сердцу — разлетается и собирается снова
    host.addEventListener('click', () => {
      if (assembling) return;
      for (let i = 0; i < N * 3; i++) from[i] = pos[i] + (Math.random() - 0.5) * 7;
      G.vibrate(30);
      assemble(1.8);
    });

    ctx.onLeave(() => {
      alive = false; cancelAnimationFrame(raf);
      removeEventListener('pointermove', onMove);
      gsap.killTweensOf(anim);
      geo.dispose(); mat.map.dispose(); mat.dispose(); renderer.dispose(); renderer.forceContextLoss();
      renderer.domElement.remove();
    });
  }

  /* --- Салют из сердечек: ракеты взлетают и раскрываются сердцем из маленьких сердечек --- */
  function fireworks(screen, ctx, zone) {
    if (G.reduced) return { launch() {} };
    const cv = document.createElement('canvas');
    cv.className = 'fireworks';
    document.body.appendChild(cv);
    const c = cv.getContext('2d');
    const dpr = Math.min(devicePixelRatio || 1, G.lite ? 1 : 1.5);
    let W = 0, H = 0;
    const size = () => { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size();
    const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const colors = [css('--accent'), css('--gold'), css('--accent-2'), '#ffffff'];
    const heart = new Path2D('M0 0.35C-0.45 0-1 -0.3-0.8 -0.75-0.6-1.1-0.15-1 0-0.65 0.15-1 0.6-1.1 0.8-0.75 1-0.3 0.45 0 0 0.35Z');
    const rockets = [], parts = [];
    let raf = 0, last = performance.now(), alive = true;
    const N = G.lite ? 16 : 28;

    function burst(x, y) {
      const col = colors[Math.floor(Math.random() * colors.length)];
      const sp = 70 + Math.random() * 50;
      for (let k = 0; k < N; k++) {
        const t = (k / N) * Math.PI * 2, s = Math.sin(t);
        const hx = 16 * s * s * s / 16, hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16;
        const j = 0.9 + Math.random() * 0.2;
        parts.push({ x, y, vx: hx * sp * j, vy: -hy * sp * j, life: 1.7, max: 1.7, r: 4 + Math.random() * 3, col: Math.random() < 0.2 ? '#fff' : col, rot: Math.random() * 6 });
      }
      if (G.sound) G.sound.play('puff', { pan: (x / W - 0.5) * 1.2 });
      G.vibrate(8);
    }
    // Взрывы — в верхней части экрана, над счётчиком (в зоне сердца)
    const zoneY = () => { const r = zone && zone.getBoundingClientRect(); const top = r && r.height ? Math.max(40, r.top + r.height * 0.15) : H * 0.14; const bot = r && r.height ? r.bottom - r.height * 0.1 : H * 0.42; return top + Math.random() * Math.max(20, bot - top); };
    function launch(x) {
      x = x ?? W * (0.2 + Math.random() * 0.6);
      rockets.push({ x, y: H + 10, vx: (Math.random() - 0.5) * 30, vy: -(H * 0.95 + Math.random() * H * 0.25), ty: zoneY() });
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    }
    function loop(now) {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      c.clearRect(0, 0, W, H);
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.vy += 900 * dt * 0.35; r.x += r.vx * dt; r.y += r.vy * dt;
        c.globalAlpha = 0.9; c.fillStyle = colors[1];
        c.beginPath(); c.arc(r.x, r.y, 2.2, 0, 7); c.fill();
        c.globalAlpha = 0.35; c.beginPath(); c.arc(r.x - r.vx * 0.02, r.y - r.vy * 0.02, 1.6, 0, 7); c.fill();
        if (r.y <= r.ty || r.vy >= 0) { rockets.splice(i, 1); burst(r.x, r.y); }
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life -= dt;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        p.vx *= 0.985; p.vy = p.vy * 0.985 + 60 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt;
        c.globalAlpha = Math.min(1, p.life / p.max * 1.4);
        c.fillStyle = p.col;
        c.save(); c.translate(p.x, p.y); c.rotate(Math.sin(p.rot) * 0.3); c.scale(p.r, p.r); c.fill(heart); c.restore();
      }
      c.globalAlpha = 1;
      raf = rockets.length || parts.length ? requestAnimationFrame(loop) : 0;
    }
    addEventListener('resize', size);
    // Тап по экрану финала (не по кнопкам) — ещё залп
    const onTap = e => { if (!e.target.closest('button, a')) launch(e.clientX); };
    screen.addEventListener('click', onTap);
    ctx.onLeave(() => { alive = false; cancelAnimationFrame(raf); removeEventListener('resize', size); screen.removeEventListener('click', onTap); cv.remove(); });
    return { launch };
  }

  G.chapters.finale = {
    render(ch) {
      const C = G.content;
      // Сразу настоящие значения счётчика (без нулей до окончания перехода)
      let sec = G.startDate ? Math.max(0, Math.floor((Date.now() - G.startDate) / 1000)) : 0;
      const cd = Math.floor(sec / 86400); sec -= cd * 86400;
      const chh = Math.floor(sec / 3600); sec -= chh * 3600;
      const cm = Math.floor(sec / 60); sec -= cm * 60;
      const n = v => v.toLocaleString('ru-RU');
      return `
        <div class="finale-ch center">
          <div class="finale-canvas" aria-hidden="true"><div class="heart-fallback heart-glow">♥</div></div>
          <p class="eyebrow">${G.esc(G.fill(ch.eyebrow || C.occasion || ''))}</p>
          <h2 data-split>${G.esc(G.fill(ch.title || 'И это только начало'))}</h2>
          ${G.startDate ? `
          <p class="muted">${G.esc(ch.counterLabel || 'мы вместе уже')}</p>
          <div class="counter" aria-live="off">
            <div><b data-c="d">${n(cd)}</b><span data-l="d">${G.plural(cd, ['день', 'дня', 'дней'])}</span></div>
            <div><b data-c="h">${chh}</b><span data-l="h">${G.plural(chh, ['час', 'часа', 'часов'])}</span></div>
            <div><b data-c="m">${cm}</b><span data-l="m">${G.plural(cm, ['минута', 'минуты', 'минут'])}</span></div>
            <div><b data-c="s">${sec}</b><span data-l="s">${G.plural(sec, ['секунда', 'секунды', 'секунд'])}</span></div>
          </div>` : ''}
          ${ch.phrase ? `<p class="lead hand finale-phrase" data-split>${G.escBr(G.fill(ch.phrase))}</p>` : ''}
          <div class="actions"><button class="button primary" data-action="restart">${G.esc(ch.button || 'Пройти заново')} ↺</button></div>
          ${G.footerHtml()}
        </div>`;
    },
    enter(el, ch, ctx) {
      // Живой счётчик
      if (G.startDate) {
        const set = (k, v, forms) => { el.querySelector(`[data-c="${k}"]`).textContent = v.toLocaleString('ru-RU'); el.querySelector(`[data-l="${k}"]`).textContent = G.plural(v, forms); };
        const tick = () => {
          let s = Math.max(0, Math.floor((Date.now() - G.startDate) / 1000));
          const d = Math.floor(s / 86400); s -= d * 86400;
          const h = Math.floor(s / 3600); s -= h * 3600;
          const m = Math.floor(s / 60); s -= m * 60;
          set('d', d, ['день', 'дня', 'дней']);
          set('h', h, ['час', 'часа', 'часов']);
          set('m', m, ['минута', 'минуты', 'минут']);
          set('s', s, ['секунда', 'секунды', 'секунд']);
        };
        tick();
        const id = setInterval(tick, 1000);
        ctx.onLeave(() => clearInterval(id));
      }
      // Салют: несколько залпов после того, как соберётся сердце
      const host = el.querySelector('.finale-canvas');
      const fw = fireworks(el, ctx, host);
      [0.7, 1.5, 2.6, 3.3, 4.1, 5.2].forEach(s => { const id = setTimeout(() => fw.launch(), s * 1000); ctx.onLeave(() => clearTimeout(id)); });
      startParticles(host, ch, ctx).catch(err => {
        console.warn('Частицы недоступны, показываю простое сердце:', err);
        host.innerHTML = '<div class="heart-fallback">♥</div>';
      });
    }
  };
})();

;
/* js\chapters\99-preview-end.js */
/* КОНЕЦ ПРЕВЬЮ — эту главу build.js добавляет сам при сборке с флагом --preview.
   В content.json её писать не нужно. Поля: rest (сколько глав ещё в полной версии) */
(function () {
  const G = window.Gift;
  G.chapters.previewEnd = {
    render(ch) {
      const n = ch.rest || 0;
      return `
        <div class="center">
          <div class="hero-mark" aria-hidden="true">✦</div>
          <p class="eyebrow">превью</p>
          <h2>Так будет выглядеть ваш подарок</h2>
          <p class="lead muted">${n ? `В полной версии — ещё ${n} ${G.plural(n, ['глава', 'главы', 'глав'])} с вашими фото, перепиской, письмом и финалом.` : 'Полная версия откроется после оплаты.'}</p>
          <p class="muted">Водяного знака в полной версии не будет.</p>
          <div class="actions"><button class="button small" data-action="restart">Посмотреть ещё раз</button></div>
        </div>`;
    }
  };
})();

;
/* js\zz-boot.js */
/* Запуск — этот файл идёт последним (после всех глав). */
window.Gift.boot();
