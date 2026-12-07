const header = document.getElementById('header');
const navToggle = document.getElementById('navToggle');
const navList = document.getElementById('navList');
let themeToggle = document.createElement('button');
const isHomePage = document.body.dataset.page === 'accueil';
const pagePrefix = isHomePage ? 'html/' : '';
const homeHref = isHomePage ? 'index.html' : '../index.html';
const logoHref = isHomePage ? 'images/logos/logo-angelo.jpg' : '../images/logos/logo-angelo.jpg';
const projectRequestHref = `${pagePrefix}demander-projet.html`;
const navigationItems = [
  { label: 'Accueil', href: homeHref, page: 'accueil', icon: 'fa-house' },
  { label: 'Projets', href: `${pagePrefix}portfolio.html`, page: 'portfolio', icon: 'fa-cube' },
  { label: 'Services', href: `${pagePrefix}services.html`, page: 'services', icon: 'fa-gear' },
  { label: 'À propos', href: `${pagePrefix}a-propos.html`, page: 'apropos', icon: 'fa-user' },
  { label: 'Galerie', href: `${pagePrefix}galerie.html`, page: 'galerie', icon: 'fa-image' },
  { label: 'Contact', href: `${pagePrefix}contact.html`, page: 'contact', icon: 'fa-envelope' }
];
const explorerItems = [
  { label: 'Compétences', href: `${pagePrefix}competences.html`, page: 'competences' },
  { label: 'Certifications', href: `${pagePrefix}certification.html`, page: 'certification' },
  { label: 'Parcours', href: `${pagePrefix}parcours.html`, page: 'parcours' },
  { label: 'Blog', href: `${pagePrefix}blog.html`, page: 'blog' }
];
const savedTheme = (() => {
  try {
    return localStorage.getItem('portfolio-theme');
  } catch (error) {
    console.warn('Impossible de lire la préférence de thème.', error);
    return null;
  }
})();

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const isDark = theme === 'dark';
  themeToggle.setAttribute('aria-pressed', String(isDark));
  themeToggle.setAttribute('aria-label', isDark ? 'Activer le thème clair' : 'Activer le thème sombre');
  themeToggle.setAttribute('title', isDark ? 'Activer le thème clair' : 'Activer le thème sombre');
  themeToggle.innerHTML = `<i class="fa-solid ${isDark ? 'fa-sun' : 'fa-moon'}" aria-hidden="true"></i>`;
}

setTheme(savedTheme === 'light' ? 'light' : 'dark');

if (navList) {
  const logo = document.querySelector('.nav__logo');
  if (logo) {
    logo.setAttribute('aria-label', 'Angedev.tech, accueil');
    logo.innerHTML = `<span class="brand-mark" aria-hidden="true"><img src="${logoHref}" alt=""></span><span class="brand-copy"><strong>Angedev.tech</strong><small>Développeur web front-end</small></span>`;
  }
  navList.innerHTML = navigationItems.map(({ label, href, page, icon }, index) =>
    `<li class="nav__item" style="--nav-order:${index}"><a href="${href}" class="nav__link" data-page="${page}"><i class="fa-solid ${icon}" aria-hidden="true"></i><span>${label}</span></a></li>`
  ).join('') +
    `<li class="nav__item nav__more" style="--nav-order:${navigationItems.length}"><details class="nav__more-details"><summary class="nav__link nav__more-summary"><i class="fa-solid fa-compass" aria-hidden="true"></i><span>Explorer</span><i class="fa-solid fa-chevron-down nav__more-chevron" aria-hidden="true"></i></summary><ul class="nav__sublist">${explorerItems.map(({ label, href, page }) => `<li><a href="${href}" class="nav__link" data-page="${page}">${label}</a></li>`).join('')}</ul></details></li>` +
    `<li class="nav__actions"><button type="button" class="theme-toggle"></button></li>`;
  themeToggle = navList.querySelector('.theme-toggle');
  setTheme(document.documentElement.dataset.theme);
}

window.addEventListener('scroll', () => {
  if (header) header.classList.toggle('header--scrolled', window.scrollY > 60);
}, { passive: true });

if (header && window.scrollY > 60) header.classList.add('header--scrolled');

if (navToggle && navList) {
  navToggle.setAttribute('aria-controls', navList.id);
  navToggle.setAttribute('aria-expanded', 'false');
  navToggle.addEventListener('click', () => {
    navList.classList.toggle('nav__list--open');
    navToggle.classList.toggle('nav__toggle--open');
    const isOpen = navList.classList.contains('nav__list--open');
    navToggle.setAttribute('aria-expanded', String(isOpen));
    navToggle.setAttribute('aria-label', isOpen ? 'Fermer le menu' : 'Ouvrir le menu');
  });
  navList.addEventListener('click', (event) => {
    if (!event.target.closest('a')) return;
    navList.classList.remove('nav__list--open');
    navToggle.classList.remove('nav__toggle--open');
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Ouvrir le menu');
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const moreDetails = navList.querySelector('.nav__more-details');
    if (moreDetails) moreDetails.open = false;
    navList.classList.remove('nav__list--open');
    navToggle.classList.remove('nav__toggle--open');
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Ouvrir le menu');
  });
}

document.querySelectorAll('.nav__link[data-page]').forEach((link) => {
  const isCurrentPage = link.dataset.page === document.body.dataset.page;
  link.classList.toggle('nav__link--active', isCurrentPage);
  if (isCurrentPage) link.setAttribute('aria-current', 'page');
  else link.removeAttribute('aria-current');
});

const currentExplorerLink = navList && navList.querySelector('.nav__sublist .nav__link--active');
const explorerSummary = navList && navList.querySelector('.nav__more-summary');
if (currentExplorerLink && explorerSummary) explorerSummary.classList.add('nav__link--active');

if (navList && themeToggle) {
  themeToggle.type = 'button';
  themeToggle.className = 'theme-toggle';
  themeToggle.addEventListener('click', () => {
    const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    try {
      localStorage.setItem('portfolio-theme', nextTheme);
    } catch (error) {
      console.warn('Impossible d’enregistrer la préférence de thème.', error);
    }
  });
}

const footer = document.querySelector('.footer');
if (footer) {
  const footerLinks = [
    { label: 'Accueil', href: homeHref },
    { label: 'Produits', href: `${pagePrefix}portfolio.html` },
    { label: 'Services', href: `${pagePrefix}services.html` },
    { label: 'À propos', href: `${pagePrefix}a-propos.html` },
    { label: 'Galerie', href: `${pagePrefix}galerie.html` },
    { label: 'Contact', href: `${pagePrefix}contact.html` }
  ];
  const moreLinks = [
    { label: 'Compétences', href: `${pagePrefix}competences.html` },
    { label: 'Certifications', href: `${pagePrefix}certification.html` },
    { label: 'Parcours', href: `${pagePrefix}parcours.html` },
    { label: 'Blog', href: `${pagePrefix}blog.html` },
    { label: 'Collaboration', href: projectRequestHref },
    { label: 'Confidentialité', href: `${pagePrefix}confidentialite.html` }
  ];
  const socialLinks = [
    { label: 'X', name: 'x', href: 'https://x.com/Ange_Dev0', icon: 'fa-x-twitter' },
    { label: 'Facebook', name: 'facebook', href: 'https://www.facebook.com/share/1BG1mN116X/', icon: 'fa-facebook-f' },
    { label: 'Instagram', name: 'instagram', href: 'https://www.instagram.com/goodfellagf?igsh=eDV4bDE3Z294Mmdv', icon: 'fa-instagram' },
    { label: 'LinkedIn', name: 'linkedin', href: 'https://www.linkedin.com/in/koffi-ang%C3%A9lo-edemnawo-861206448?trk=contact-info', icon: 'fa-linkedin-in' },
    { label: 'TikTok', name: 'tiktok', href: 'https://www.tiktok.com/@ange_dev0?_r=1&_t=ZS-9BD1P42bm4O', icon: 'fa-tiktok' },
    { label: 'WhatsApp', name: 'whatsapp', href: 'https://wa.me/22892603558', icon: 'fa-whatsapp' }
  ];
  const linkList = (links) => links.map(({ label, href }) => `<li><a href="${href}">${label}<i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a></li>`).join('');
  const footerLogo = `<span class="brand-mark" aria-hidden="true"><img src="${logoHref}" alt=""></span><span class="brand-copy"><strong>Angedev.tech</strong><small>Développeur web front-end</small></span>`;

  footer.innerHTML = `
    <div class="container footer__grid">
      <section class="footer__brand" aria-label="Présentation de Angedev.tech">
        <a href="${homeHref}" class="footer__logo" aria-label="Angedev.tech, accueil">${footerLogo}</a>
        <p class="footer__role">Développeur web front-end en formation</p>
        <p>Je crée des solutions web modernes, performantes et accessibles pour un monde numérique meilleur.</p>
        <nav class="footer__social" aria-label="Réseaux sociaux">
          ${socialLinks.map(({ label, name, href, icon }) => `<a href="${href}" target="_blank" rel="noopener noreferrer" aria-label="${label}" data-social="${name}"><i class="fa-brands ${icon}" aria-hidden="true"></i></a>`).join('')}
        </nav>
      </section>
      <nav class="footer__col" aria-label="Liens rapides">
        <h2>Liens rapides</h2>
        <ul>${linkList(footerLinks)}</ul>
        <h3 class="footer__subheading">Explorer aussi</h3>
        <ul>${linkList(moreLinks)}</ul>
      </nav>
      <section class="footer__col">
        <h2>Mes services</h2>
        <ul>
          <li><a href="${pagePrefix}services.html">Sites vitrines<i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a></li>
          <li><a href="${pagePrefix}services.html">Landing pages<i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a></li>
          <li><a href="${pagePrefix}services.html">Portfolio professionnel<i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a></li>
          <li><a href="${pagePrefix}services.html">Intégration HTML/CSS<i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a></li>
          <li><a href="${pagePrefix}services.html">Responsive &amp; maintenance<i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a></li>
        </ul>
      </section>
      <section class="footer__col footer__contact">
        <h2>Contact</h2>
        <ul>
          <li><a href="tel:+22892603558"><i class="fa-solid fa-phone" aria-hidden="true"></i>+228 92 60 35 58</a></li>
          <li><a href="mailto:edemnawokoffiangelo@email.com"><i class="fa-solid fa-envelope" aria-hidden="true"></i>edemnawokoffiangelo@email.com</a></li>
          <li><span><i class="fa-solid fa-location-dot" aria-hidden="true"></i>Lomé, Togo</span></li>
        </ul>
        <a class="footer__contact-button" href="${pagePrefix}contact.html"><i class="fa-regular fa-paper-plane" aria-hidden="true"></i> Me contacter</a>
      </section>
    </div>
    <div class="footer__bottom">
      <div class="container footer__bottom-inner">
        <p>© ${new Date().getFullYear()} Angedev.tech. Tous droits réservés.</p>
        <button class="footer__back-to-top" id="backToTop" type="button" aria-label="Retour en haut"><i class="fa-solid fa-arrow-up" aria-hidden="true"></i></button>
      </div>
    </div>
  `;
}

document.querySelectorAll('.footer__back-to-top').forEach((button) => {
  button.addEventListener('click', () => window.scrollTo({
    top: 0,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  }));
});

document.querySelectorAll('.footer').forEach((element) => {
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    element.classList.add('footer--visible');
    return;
  }

  element.classList.add('footer--reveal');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('footer--visible');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.08 });
  observer.observe(element);
});

const projectCta = document.createElement('a');
const isProjectPage = window.location.pathname.toLowerCase().endsWith('/demander-projet.html');
projectCta.className = 'project-cta';
projectCta.href = isProjectPage
  ? '#dpForm'
  : document.body.dataset.page === 'accueil'
    ? 'html/demander-projet.html'
    : 'demander-projet.html';
projectCta.setAttribute('aria-label', 'Demander un projet');
projectCta.setAttribute('aria-keyshortcuts', 'Space ArrowUp ArrowDown ArrowLeft ArrowRight Escape');
projectCta.setAttribute('title', 'Maintenez le clic pour déplacer · Espace puis les flèches au clavier');
projectCta.innerHTML = '<span>Demander un projet</span><i class="fa-solid fa-arrow-right" aria-hidden="true"></i>';
document.body.appendChild(projectCta);

let activePointerId = null;
let pointerStart = null;
let hasDragged = false;
let suppressClick = false;
let keyboardMoveMode = false;

function positionProjectCta(left, top) {
  const margin = 8;
  const maxLeft = Math.max(margin, window.innerWidth - projectCta.offsetWidth - margin);
  const maxTop = Math.max(margin, window.innerHeight - projectCta.offsetHeight - margin);
  const header = document.querySelector('.header');
  const headerBottom = header ? header.getBoundingClientRect().height + margin : margin;
  const minTop = Math.min(headerBottom, maxTop);
  projectCta.style.left = `${Math.max(margin, Math.min(left, maxLeft))}px`;
  projectCta.style.top = `${Math.max(minTop, Math.min(top, maxTop))}px`;
  projectCta.style.right = 'auto';
  projectCta.style.bottom = 'auto';
}

function finishProjectCtaMove() {
  projectCta.classList.remove('is-dragging');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  projectCta.classList.add('is-dropped');
}

projectCta.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
  activePointerId = event.pointerId;
  const rect = projectCta.getBoundingClientRect();
  pointerStart = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
  hasDragged = false;
  projectCta.classList.add('is-dragging');
  projectCta.setPointerCapture(event.pointerId);
});

projectCta.addEventListener('pointermove', (event) => {
  if (event.pointerId !== activePointerId || !pointerStart) return;
  const deltaX = event.clientX - pointerStart.x;
  const deltaY = event.clientY - pointerStart.y;
  if (!hasDragged && Math.hypot(deltaX, deltaY) < 5) return;
  hasDragged = true;
  positionProjectCta(pointerStart.left + deltaX, pointerStart.top + deltaY);
});

function endProjectCtaPointer(event) {
  if (event.pointerId !== activePointerId) return;
  activePointerId = null;
  pointerStart = null;
  projectCta.classList.remove('is-dragging');
  if (hasDragged) {
    suppressClick = event.type === 'pointerup';
    finishProjectCtaMove();
  }
  hasDragged = false;
}

projectCta.addEventListener('pointerup', endProjectCtaPointer);
projectCta.addEventListener('pointercancel', endProjectCtaPointer);
projectCta.addEventListener('click', (event) => {
  if (!suppressClick) return;
  event.preventDefault();
  event.stopPropagation();
  suppressClick = false;
});
projectCta.addEventListener('animationend', (event) => {
  if (event.animationName === 'projectCtaSettle') projectCta.classList.remove('is-dropped');
});
projectCta.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && keyboardMoveMode) {
    keyboardMoveMode = false;
    projectCta.classList.remove('is-dragging');
    projectCta.setAttribute('aria-label', 'Demander un projet');
    finishProjectCtaMove();
    event.preventDefault();
    return;
  }
  if (event.key === 'Escape' && keyboardMoveMode) {
    keyboardMoveMode = false;
    projectCta.classList.remove('is-dragging');
    projectCta.setAttribute('aria-label', 'Demander un projet');
    event.preventDefault();
    return;
  }
  if (event.key === ' ' && !event.repeat) {
    keyboardMoveMode = !keyboardMoveMode;
    projectCta.classList.toggle('is-dragging', keyboardMoveMode);
    projectCta.setAttribute('aria-label', keyboardMoveMode
      ? 'Mode déplacement activé. Utilisez les flèches pour déplacer, Espace ou Échap pour terminer.'
      : 'Demander un projet');
    if (!keyboardMoveMode) finishProjectCtaMove();
    event.preventDefault();
    return;
  }
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (!keyboardMoveMode || !directions[event.key]) return;
  const [x, y] = directions[event.key];
  const rect = projectCta.getBoundingClientRect();
  const distance = event.shiftKey ? 30 : 10;
  positionProjectCta(rect.left + x * distance, rect.top + y * distance);
  event.preventDefault();
});
projectCta.addEventListener('blur', () => {
  if (!keyboardMoveMode) return;
  keyboardMoveMode = false;
  projectCta.classList.remove('is-dragging');
  projectCta.setAttribute('aria-label', 'Demander un projet');
  finishProjectCtaMove();
});
window.addEventListener('resize', () => {
  if (projectCta.style.left) {
    const rect = projectCta.getBoundingClientRect();
    positionProjectCta(rect.left, rect.top);
  }
});

document.querySelectorAll('img:not([loading])').forEach((image) => {
  if (image.closest('.hero')) return;
  image.loading = 'lazy';
  image.decoding = 'async';
});

const fadeEls = document.querySelectorAll('.service-card, .project-card, .goal-card, .testimonial-card, .stat-card');
if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  fadeEls.forEach((element) => element.classList.add('visible'));
} else {
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (entry.isIntersecting) entry.target.classList.add('visible');
  }), { threshold: 0.1 });
  fadeEls.forEach((element) => {
    element.classList.add('scroll-reveal');
    observer.observe(element);
  });
}

/* ----------------------------------------------------------
   GALERIE PHOTO DU HERO
   Ajoutez ou retirez simplement un objet dans HERO_GALLERY_PHOTOS.
   ---------------------------------------------------------- */
const HERO_GALLERY_PHOTOS = [
  {
    src: 'images/portrait-angelo.jpg',
    alt: 'Portrait professionnel d’Angelo Koffi'
  },
  {
    src: 'images/photo1.jpg',
    alt: 'Angelo Koffi, développeur web front-end'
  },
  {
    src: 'images/photo2.jpg',
    alt: 'Portrait d’Angelo Koffi'
  },
  {
    src: 'images/photo3.jpg',
    alt: 'Angelo Koffi dans son environnement de travail'
  },
  {
    src: 'images/photo4.jpg',
    alt: 'Portrait d’Angelo Koffi'
  }
];

const HERO_GALLERY_OPTIONS = {
  autoRotate: true,
  autoRotateDelay: 6000,
  transitionDelay: 220
};

function initHeroGallery() {
  const gallery = document.querySelector('[data-hero-gallery]');
  const photo = document.getElementById('heroPhoto');
  const imageButton = document.getElementById('heroPhotoButton');
  const previousButton = document.getElementById('heroPhotoPrevious');
  const nextButton = document.getElementById('heroPhotoNext');
  const fullscreenButton = document.getElementById('heroPhotoFullscreen');
  const counter = document.getElementById('photoCounter');
  const status = document.getElementById('heroPhotoStatus');
  const lightbox = document.getElementById('heroPhotoLightbox');
  const lightboxImage = document.getElementById('heroPhotoLightboxImage');
  const lightboxPreviousButton = document.getElementById('heroPhotoLightboxPrevious');
  const lightboxNextButton = document.getElementById('heroPhotoLightboxNext');
  const lightboxCloseButton = document.getElementById('heroPhotoLightboxClose');

  if (!gallery || !photo || !imageButton || !previousButton || !nextButton || !fullscreenButton || !counter || !status ||
    !lightbox || !lightboxImage || !lightboxPreviousButton || !lightboxNextButton || !lightboxCloseButton) return;

  let photos = HERO_GALLERY_PHOTOS.slice();
  let currentIndex = 0;
  let isChanging = false;
  let autoRotateTimer = null;
  let lastFocusedElement = null;
  let wasInterrupted = false;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const getCurrentPhoto = () => photos[currentIndex];
  const isLightboxOpen = () => !lightbox.hidden;

  function updateControls() {
    const hasMultiplePhotos = photos.length > 1;
    previousButton.disabled = !hasMultiplePhotos;
    nextButton.disabled = !hasMultiplePhotos;
    fullscreenButton.disabled = photos.length === 0;
    lightboxPreviousButton.disabled = !hasMultiplePhotos;
    lightboxNextButton.disabled = !hasMultiplePhotos;
  }

  function updateCounter() {
    const total = photos.length;
    const current = total ? currentIndex + 1 : 0;
    counter.textContent = `${current} / ${total}`;
  }

  function updatePhoto({ announce = true } = {}) {
    const currentPhoto = getCurrentPhoto();
    if (!currentPhoto) {
      updateCounter();
      updateControls();
      if (announce) status.textContent = 'Aucune photo de la galerie n’est disponible.';
      return;
    }

    photo.src = currentPhoto.src;
    photo.alt = currentPhoto.alt;
    lightboxImage.src = currentPhoto.src;
    lightboxImage.alt = currentPhoto.alt;
    updateCounter();
    updateControls();

    if (announce) {
      status.textContent = `Photo ${currentIndex + 1} sur ${photos.length}.`;
    }
  }

  function changePhoto(nextIndex, options = {}) {
    if (isChanging || photos.length < 2) return;

    currentIndex = (nextIndex + photos.length) % photos.length;
    isChanging = true;
    gallery.classList.add('is-changing');

    window.setTimeout(() => {
      updatePhoto(options);
      gallery.classList.remove('is-changing');
      isChanging = false;
    }, reducedMotion ? 0 : HERO_GALLERY_OPTIONS.transitionDelay);
  }

  function showNext(options) {
    changePhoto(currentIndex + 1, options);
  }

  function showPrevious(options) {
    changePhoto(currentIndex - 1, options);
  }

  function stopAutoRotate() {
    wasInterrupted = true;
    if (autoRotateTimer) {
      window.clearInterval(autoRotateTimer);
      autoRotateTimer = null;
    }
  }

  function startAutoRotate() {
    if (!HERO_GALLERY_OPTIONS.autoRotate || reducedMotion || wasInterrupted || photos.length < 2) return;
    autoRotateTimer = window.setInterval(() => showNext({ announce: false }), HERO_GALLERY_OPTIONS.autoRotateDelay);
  }

  function openLightbox() {
    stopAutoRotate();
    lastFocusedElement = document.activeElement;
    lightbox.hidden = false;
    document.body.classList.add('is-gallery-lightbox-open');
    lightboxCloseButton.focus();
  }

  function closeLightbox() {
    if (!isLightboxOpen()) return;
    lightbox.hidden = true;
    document.body.classList.remove('is-gallery-lightbox-open');
    if (lastFocusedElement instanceof HTMLElement) lastFocusedElement.focus();
  }

  function preloadPhoto(photoItem) {
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(photoItem);
      image.onerror = () => {
        console.warn(`Image de galerie introuvable : ${photoItem.src}`);
        resolve(null);
      };
      image.src = photoItem.src;
    });
  }

  imageButton.addEventListener('click', () => {
    stopAutoRotate();
    showNext();
  });
  previousButton.addEventListener('click', () => {
    stopAutoRotate();
    showPrevious();
  });
  nextButton.addEventListener('click', () => {
    stopAutoRotate();
    showNext();
  });
  fullscreenButton.addEventListener('click', openLightbox);
  lightboxPreviousButton.addEventListener('click', () => showPrevious());
  lightboxNextButton.addEventListener('click', () => showNext());
  lightboxCloseButton.addEventListener('click', closeLightbox);

  gallery.addEventListener('focusin', stopAutoRotate);
  gallery.addEventListener('pointerdown', stopAutoRotate, { once: true });

  gallery.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      stopAutoRotate();
      showPrevious();
      event.preventDefault();
    }
    if (event.key === 'ArrowRight') {
      stopAutoRotate();
      showNext();
      event.preventDefault();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (!isLightboxOpen()) return;

    if (event.key === 'Escape') {
      closeLightbox();
      return;
    }
    if (event.key === 'ArrowLeft') {
      showPrevious();
      event.preventDefault();
      return;
    }
    if (event.key === 'ArrowRight') {
      showNext();
      event.preventDefault();
      return;
    }
    if (event.key === 'Tab') {
      const focusableElements = [...lightbox.querySelectorAll('button:not(:disabled)')];
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        lastElement.focus();
        event.preventDefault();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        firstElement.focus();
        event.preventDefault();
      }
    }
  });

  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) closeLightbox();
  });

  updatePhoto({ announce: false });
  Promise.all(HERO_GALLERY_PHOTOS.map(preloadPhoto)).then((loadedPhotos) => {
    const currentSource = getCurrentPhoto()?.src;
    photos = loadedPhotos.filter(Boolean);
    currentIndex = Math.max(0, photos.findIndex((photoItem) => photoItem.src === currentSource));
    updatePhoto({ announce: false });
    startAutoRotate();
  });
}

initHeroGallery();
