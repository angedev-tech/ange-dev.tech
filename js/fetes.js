(function () {
  'use strict';

  const MODES = ['auto', 'noel', 'transition', 'nouvel-an', 'off'];
  const MESSAGES = {
    noel: 'Joyeux Noël !',
    transition: 'Cap sur 2027 !',
    'nouvel-an': 'Bonne année 2027 !'
  };
  const DESKTOP = window.matchMedia('(min-width: 801px)');
  const ASSETS = new URL('../images/fetes/', document.currentScript.src);
  // Change to noel, transition, nouvel-an or off to preview; auto uses Africa/Lome.
  const config = Object.assign({ mode: 'auto' }, window.ANGEDEV_FETES_CONFIG || {});
  let activeMode = config.mode;
  let modeTimer = null;

  function isMode(mode) {
    return MODES.indexOf(mode) !== -1;
  }

  function getModeForDate(date) {
    const parts = new Intl.DateTimeFormat('en', {
      timeZone: 'Africa/Lome',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric'
    }).formatToParts(date);
    const values = {};
    parts.forEach((part) => {
      if (part.type !== 'literal') values[part.type] = Number(part.value);
    });

    if (values.year === 2026 && values.month === 12) {
      if (values.day >= 1 && values.day <= 25) return 'noel';
      if (values.day >= 26 && values.day <= 31) return 'transition';
    }
    if (values.year === 2027 && values.month === 1 && values.day >= 1 && values.day <= 7) {
      return 'nouvel-an';
    }
    return 'off';
  }

  function resolvedMode(mode) {
    return mode === 'auto' ? getModeForDate(new Date()) : mode;
  }

  function getNextLocalMidnight() {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en', {
      timeZone: 'Africa/Lome',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hourCycle: 'h23'
    }).formatToParts(now);
    const values = {};
    parts.forEach((part) => {
      if (part.type !== 'literal') values[part.type] = Number(part.value);
    });

    const localNow = Date.UTC(
      values.year,
      values.month - 1,
      values.day,
      values.hour,
      values.minute,
      values.second
    );
    const localMidnight = Date.UTC(values.year, values.month - 1, values.day + 1);
    return localMidnight - (localNow - now.getTime());
  }

  function asset(name) {
    return new URL(name, ASSETS).href;
  }

  function createImage(name, className) {
    const image = document.createElement('img');
    image.className = className;
    image.src = asset(name);
    image.alt = '';
    image.setAttribute('aria-hidden', 'true');
    image.decoding = 'async';
    return image;
  }

  function renderGreeting(mode) {
    const heading = document.querySelector('.hero__content .hero__name');
    if (!heading || !MESSAGES[mode]) return;

    let greeting = document.querySelector('.fetes__greeting');
    if (!greeting) {
      greeting = document.createElement('p');
      greeting.className = 'fetes__greeting';
      greeting.setAttribute('role', 'status');
      greeting.innerHTML = '<svg class="fetes__greeting-star" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m12 1.8 2.8 6.1 6.7.7-5 4.5 1.4 6.6-5.9-3.4-5.9 3.4 1.4-6.6-5-4.5 6.7-.7L12 1.8Z"/></svg><span class="fetes__greeting-text"></span><span class="fetes__greeting-tail" aria-hidden="true">✦</span>';
      if (!DESKTOP.matches) {
        const mobileHanger = document.createElement('span');
        mobileHanger.className = 'fetes__mobile-hanger';
        mobileHanger.setAttribute('aria-hidden', 'true');
        const thread = document.createElement('span');
        thread.className = 'fetes__thread';
        const ornament = createImage(mode === 'noel' ? 'boule-saphir.svg' : 'etoile-doree.svg', '');
        mobileHanger.append(thread, ornament);
        greeting.appendChild(mobileHanger);
      }
      heading.parentNode.insertBefore(greeting, heading);
    }

    greeting.classList.toggle('fetes__greeting--new-year', mode === 'nouvel-an' || mode === 'transition');
    const text = greeting.querySelector('.fetes__greeting-text');
    const localized = typeof window.translateSiteText === 'function'
      ? window.translateSiteText(MESSAGES[mode])
      : MESSAGES[mode];
    text.replaceChildren();
    localized.split(/(2027)/u).forEach((part) => {
      if (part === '2027') {
        const year = document.createElement('span');
        year.className = 'fetes__year';
        year.textContent = part;
        text.appendChild(year);
      } else {
        text.appendChild(document.createTextNode(part));
      }
    });
  }

  function addOrnaments(mode) {
    const portrait = document.querySelector('.hero__portrait-wrap, .hero__visual');
    if (!portrait || !DESKTOP.matches) return;

    const group = document.createElement('div');
    group.className = 'fetes__hangers';
    group.setAttribute('aria-hidden', 'true');
    const ornaments = mode === 'noel'
      ? [
        { file: 'boule-saphir.svg', x: '14%', size: '3.8rem', length: '3.2rem' },
        { file: 'boule-doree.svg', x: '50%', size: '3.1rem', length: '4.8rem' },
        { file: 'boule-code.svg', x: '86%', size: '3.4rem', length: '2.4rem' }
      ]
      : [
        { file: 'etoile-doree.svg', x: '14%', size: '3.8rem', length: '3.3rem' },
        { file: 'etoile-doree.svg', x: '50%', size: '2.9rem', length: '4.7rem' },
        { file: 'etoile-doree.svg', x: '86%', size: '3.7rem', length: '2.5rem' }
      ];

    ornaments.forEach((ornament, index) => {
      const hanger = document.createElement('span');
      hanger.className = 'fetes__hanging';
      hanger.style.setProperty('--fetes-x', ornament.x);
      hanger.style.setProperty('--fetes-size', ornament.size);
      hanger.style.setProperty('--fetes-length', ornament.length);
      hanger.style.animationDelay = `${index * -0.35}s`;
      const thread = document.createElement('span');
      thread.className = 'fetes__thread';
      hanger.append(thread, createImage(ornament.file, ''));
      group.appendChild(hanger);
    });

    portrait.appendChild(group);
  }

  function addAtmosphere(mode) {
    const hero = document.querySelector('.hero');
    if (!hero || !DESKTOP.matches) return;

    const atmosphere = document.createElement('div');
    atmosphere.className = `fetes__atmosphere fetes__atmosphere--${mode}`;
    atmosphere.setAttribute('aria-hidden', 'true');
    const flakeCount = mode === 'noel' ? 22 : 0;
    const snowflakeCount = mode === 'noel' ? 8 : 0;
    const starCount = mode === 'nouvel-an' ? 22 : mode === 'noel' ? 12 : 8;

    for (let index = 0; index < flakeCount; index += 1) {
      const flake = document.createElement('span');
      flake.className = 'fetes__flake';
      flake.style.setProperty('--fetes-top', `${5 + ((index * 37) % 88)}%`);
      flake.style.setProperty('--fetes-left', `${3 + ((index * 53) % 94)}%`);
      flake.style.setProperty('--fetes-size', `${1 + (index % 4)}px`);
      flake.style.setProperty('--fetes-opacity', `${0.22 + (index % 6) * 0.1}`);
      flake.style.setProperty('--fetes-duration', `${3 + (index % 4) * 0.38}s`);
      flake.style.animationDelay = `${(index % 7) * 0.12}s`;
      atmosphere.appendChild(flake);
    }

    for (let index = 0; index < snowflakeCount; index += 1) {
      const snowflake = document.createElement('span');
      snowflake.className = 'fetes__snowflake';
      snowflake.textContent = '❄';
      snowflake.style.setProperty('--fetes-top', `${16 + ((index * 23) % 73)}%`);
      snowflake.style.setProperty('--fetes-left', `${8 + ((index * 37) % 84)}%`);
      snowflake.style.setProperty('--fetes-size', `${11 + (index % 3) * 3}px`);
      snowflake.style.setProperty('--fetes-opacity', `${0.42 + (index % 4) * 0.12}`);
      snowflake.style.setProperty('--fetes-duration', `${3.6 + (index % 3) * 0.4}s`);
      snowflake.style.animationDelay = `${(index % 5) * 0.18}s`;
      atmosphere.appendChild(snowflake);
    }

    for (let index = 0; index < starCount; index += 1) {
      const star = document.createElement('span');
      star.className = 'fetes__twinkle';
      star.textContent = '✦';
      star.style.setProperty('--fetes-top', `${6 + ((index * 31) % 88)}%`);
      star.style.setProperty('--fetes-left', `${4 + ((index * 47) % 92)}%`);
      star.style.setProperty('--fetes-size', `${7 + (index % 3) * 3}px`);
      star.style.animationDelay = `${(index % 8) * 0.2}s`;
      atmosphere.appendChild(star);
    }
    hero.appendChild(atmosphere);
  }

  function addFireworks(mode) {
    const hero = document.querySelector('.hero');
    if (!hero || mode !== 'nouvel-an' || !DESKTOP.matches) return;
    [
      { className: 'fetes__fireworks fetes__fireworks--upper', top: '8%', left: '75%', size: '13rem' },
      { className: 'fetes__fireworks fetes__fireworks--lower', top: '63%', left: '3%', size: '10rem' }
    ].forEach((burst) => {
      const image = createImage('feu-artifice.svg', burst.className);
      image.style.top = burst.top;
      image.style.left = burst.left;
      image.style.width = burst.size;
      hero.appendChild(image);
    });
  }

  function addLogoHat(mode) {
    const logo = document.querySelector('.nav__logo');
    const brandMark = logo && logo.querySelector('.brand-mark');
    if (!logo || !brandMark || mode !== 'noel' || !DESKTOP.matches) return;
    logo.insertBefore(createImage('bonnet.svg', 'fetes__hat'), brandMark.nextSibling);
  }

  function addFooterArt(mode) {
    const footer = document.querySelector('.footer');
    if (!footer || mode !== 'noel' || !DESKTOP.matches) return;
    const art = createImage('guirlande-footer.svg', 'fetes__footer-art');
    footer.insertBefore(art, footer.firstChild);
  }

  function render(mode) {
    document.querySelectorAll('.fetes__hat, .fetes__hangers, .fetes__atmosphere, .fetes__fireworks, .fetes__footer-art, .fetes__greeting')
      .forEach((element) => element.remove());
    if (mode === 'off') {
      document.documentElement.removeAttribute('data-fetes');
      return;
    }

    document.documentElement.dataset.fetes = mode;
    renderGreeting(mode);
    addLogoHat(mode);
    addOrnaments(mode);
    addAtmosphere(mode);
    addFireworks(mode);
    if (mode === 'noel') {
      addFooterArt(mode);
    }
  }

  function scheduleModeUpdate() {
    window.clearTimeout(modeTimer);
    if (activeMode !== 'auto') return;
    const delay = Math.max(1, getNextLocalMidnight() - Date.now() + 250);
    modeTimer = window.setTimeout(() => {
      render(resolvedMode(activeMode));
      scheduleModeUpdate();
    }, delay);
  }

  if (!isMode(activeMode)) throw new RangeError(`Mode festif inconnu : ${activeMode}`);
  const previewMode = new URLSearchParams(window.location.search).get('fetes');
  if (previewMode && isMode(previewMode)) activeMode = previewMode;

  window.getFestiveModeForDate = getModeForDate;
  window.previewFestiveMode = function (mode) {
    if (!isMode(mode)) throw new RangeError(`Mode festif inconnu : ${mode}`);
    activeMode = mode;
    render(resolvedMode(activeMode));
    scheduleModeUpdate();
  };

  render(resolvedMode(activeMode));
  scheduleModeUpdate();

  const languageObserver = new MutationObserver(() => {
    const mode = resolvedMode(activeMode);
    if (mode !== 'off') renderGreeting(mode);
  });
  languageObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  if (typeof DESKTOP.addEventListener === 'function') {
    DESKTOP.addEventListener('change', () => render(resolvedMode(activeMode)));
  } else {
    DESKTOP.addListener(() => render(resolvedMode(activeMode)));
  }
})();
