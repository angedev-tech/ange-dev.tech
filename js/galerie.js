const galleryGrid = document.querySelector('[data-gallery-grid]');
let galleryFilters = [...document.querySelectorAll('[data-gallery-filter]')];
let galleryCards = galleryGrid ? [...galleryGrid.querySelectorAll('.gallery-card[data-gallery-category]')] : [];
const galleryScrollButtons = document.querySelectorAll('[data-gallery-scroll]');
const galleryCounter = document.querySelector('[data-gallery-counter]');
const galleryProgress = document.querySelector('[data-gallery-progress]');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const galleryFilterGroup = document.querySelector('.gallery-filters');

let revealObserver = null;
if (galleryGrid && galleryCards.length && !reduceMotion && 'IntersectionObserver' in window) {
  galleryGrid.classList.add('is-reveal-ready');
  revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -4% 0px' });
}

let activeFilter = 'all';
let filterTransition = 0;
let scrollUpdateFrame = 0;
let suppressNextClick = false;

function updateScrollControls() {
  if (!galleryGrid) return;

  const visibleCards = galleryCards.filter((card) => !card.hidden);
  const maxScroll = Math.max(0, galleryGrid.scrollWidth - galleryGrid.clientWidth);
  const scrollLeft = Math.max(0, Math.min(maxScroll, galleryGrid.scrollLeft));
  const scrollRatio = maxScroll === 0 ? 1 : scrollLeft / maxScroll;

  galleryScrollButtons.forEach((button) => {
    const isPrevious = button.dataset.galleryScroll === 'previous';
    button.disabled = isPrevious ? scrollLeft <= 2 : scrollLeft >= maxScroll - 2;
  });

  if (galleryProgress) galleryProgress.style.width = `${scrollRatio * 100}%`;
  if (!galleryCounter) return;
  if (!visibleCards.length) {
    galleryCounter.textContent = '0 / 0';
    return;
  }

  const firstVisibleIndex = visibleCards.findIndex((card) => card.offsetLeft + card.offsetWidth > scrollLeft + 1);
  let lastVisibleIndex = firstVisibleIndex;
  visibleCards.forEach((card, index) => {
    if (card.offsetLeft < scrollLeft + galleryGrid.clientWidth - 1) lastVisibleIndex = index;
  });
  const first = Math.max(0, firstVisibleIndex) + 1;
  const last = Math.max(first - 1, lastVisibleIndex + 1);
  galleryCounter.textContent = `${first}–${last} / ${visibleCards.length}`;
}

function refreshGalleryElements() {
  galleryFilters = [...document.querySelectorAll('[data-gallery-filter]')];
  galleryCards = galleryGrid ? [...galleryGrid.querySelectorAll('.gallery-card[data-gallery-category]')] : [];

  if (revealObserver) {
    galleryCards.forEach((card, index) => {
      card.style.setProperty('--gallery-delay', `${(index % 7) * 55}ms`);
      revealObserver.observe(card);
    });
  }
  updateScrollControls();
}

function scheduleScrollControlUpdate() {
  if (scrollUpdateFrame) return;
  scrollUpdateFrame = window.requestAnimationFrame(() => {
    scrollUpdateFrame = 0;
    updateScrollControls();
  });
}

if (galleryGrid) {
  refreshGalleryElements();

  galleryScrollButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const direction = button.dataset.galleryScroll === 'next' ? 1 : -1;
      const distance = Math.max(260, galleryGrid.clientWidth * 0.82);
      galleryGrid.scrollBy({ left: direction * distance, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  });

  galleryGrid.addEventListener('scroll', scheduleScrollControlUpdate, { passive: true });
  window.addEventListener('resize', scheduleScrollControlUpdate);
  galleryGrid.addEventListener('keydown', (event) => {
    if (event.target !== galleryGrid) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    galleryGrid.scrollBy({ left: direction * Math.max(260, galleryGrid.clientWidth * 0.82), behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  let dragStart = null;
  let isDragging = false;

  galleryGrid.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || !event.isPrimary || event.target.closest('video, audio, input, select, textarea')) return;
    dragStart = { x: event.clientX, y: event.clientY, scrollLeft: galleryGrid.scrollLeft, pointerId: event.pointerId };
    isDragging = false;
  });

  galleryGrid.addEventListener('pointermove', (event) => {
    if (!dragStart || event.pointerId !== dragStart.pointerId) return;
    const deltaX = event.clientX - dragStart.x;
    const deltaY = event.clientY - dragStart.y;

    if (!isDragging && Math.abs(deltaY) > 8 && Math.abs(deltaY) > Math.abs(deltaX)) {
      dragStart = null;
      return;
    }
    if (!isDragging && Math.abs(deltaX) > 7) {
      isDragging = true;
      galleryGrid.classList.add('is-dragging');
      galleryGrid.setPointerCapture(event.pointerId);
    }
    if (isDragging) {
      galleryGrid.scrollLeft = dragStart.scrollLeft - deltaX;
      event.preventDefault();
    }
  });

  const finishDrag = (event) => {
    if (!dragStart || event.pointerId !== dragStart.pointerId) return;
    if (isDragging) {
      suppressNextClick = true;
      galleryGrid.classList.remove('is-dragging');
      if (galleryGrid.hasPointerCapture(event.pointerId)) galleryGrid.releasePointerCapture(event.pointerId);
      window.setTimeout(() => { suppressNextClick = false; }, 0);
    }
    dragStart = null;
    isDragging = false;
  };

  galleryGrid.addEventListener('pointerup', finishDrag);
  galleryGrid.addEventListener('pointercancel', finishDrag);
}

if (galleryFilterGroup) {
  galleryFilterGroup.addEventListener('click', (event) => {
    const filter = event.target.closest('[data-gallery-filter]');
    if (!filter || !galleryFilterGroup.contains(filter)) return;

    const category = filter.dataset.galleryFilter;
    activeFilter = category;
    const transitionId = ++filterTransition;

    galleryFilters = [...galleryFilterGroup.querySelectorAll('[data-gallery-filter]')];
    galleryFilters.forEach((button) => {
      const isActive = button === filter;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });

    galleryCards.forEach((card) => {
      const shouldShow = category === 'all' || card.dataset.galleryCategory === category;

      if (!shouldShow) {
        if (card.hidden) return;
        card.classList.remove('is-visible');

        if (!galleryGrid.classList.contains('is-reveal-ready')) {
          card.hidden = true;
          return;
        }

        window.setTimeout(() => {
          const stillFilteredOut = activeFilter !== 'all' && card.dataset.galleryCategory !== activeFilter;
          if (transitionId === filterTransition && stillFilteredOut) card.hidden = true;
        }, 280);
        return;
      }

      if (card.hidden) {
        card.hidden = false;
        if (galleryGrid.classList.contains('is-reveal-ready')) {
          card.classList.remove('is-visible');
          void card.offsetWidth;
          window.requestAnimationFrame(() => card.classList.add('is-visible'));
        } else {
          card.classList.add('is-visible');
        }
      } else if (galleryGrid.classList.contains('is-reveal-ready')) {
        card.classList.add('is-visible');
      }
    });

    if (galleryGrid) {
      galleryGrid.scrollTo({ left: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      scheduleScrollControlUpdate();
    }
  });
}

window.addEventListener('public-gallery-updated', () => {
  if (!galleryGrid) return;
  activeFilter = 'all';
  filterTransition += 1;
  refreshGalleryElements();
  galleryGrid.scrollTo({ left: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
});

const lightbox = document.getElementById('galleryLightbox');
if (galleryGrid && lightbox) {
  const image = lightbox.querySelector('.gallery-lightbox__image');
  const counter = lightbox.querySelector('.gallery-lightbox__counter');
  const closeButton = lightbox.querySelector('[data-lightbox-close]');
  const previousButton = lightbox.querySelector('[data-lightbox-previous]');
  const nextButton = lightbox.querySelector('[data-lightbox-next]');
  let currentIndex = 0;
  let activePhotoButtons = [];
  let returnFocusTo = null;
  let imageTransitionFrame = 0;

  function showPhoto(index) {
    if (!activePhotoButtons.length) return;
    currentIndex = (index + activePhotoButtons.length) % activePhotoButtons.length;
    const photoButton = activePhotoButtons[currentIndex];
    image.classList.add('is-changing');
    image.src = photoButton.dataset.galleryImage;
    image.alt = photoButton.dataset.galleryAlt;
    counter.textContent = `Photo ${currentIndex + 1} sur ${activePhotoButtons.length}`;

    window.cancelAnimationFrame(imageTransitionFrame);
    imageTransitionFrame = window.requestAnimationFrame(() => {
      image.classList.remove('is-changing');
    });
  }

  function openLightbox(button) {
    activePhotoButtons = [...galleryGrid.querySelectorAll('[data-gallery-image]')]
      .filter((photoButton) => !photoButton.closest('.gallery-card').hidden);
    currentIndex = activePhotoButtons.indexOf(button);
    returnFocusTo = button;
    showPhoto(currentIndex);
    lightbox.showModal();
    closeButton.focus();
  }

  galleryGrid.addEventListener('click', (event) => {
    if (suppressNextClick) {
      event.preventDefault();
      event.stopPropagation();
      suppressNextClick = false;
      return;
    }
    const button = event.target.closest('[data-gallery-image]');
    if (button) openLightbox(button);
  });

  closeButton.addEventListener('click', () => lightbox.close());
  previousButton.addEventListener('click', () => showPhoto(currentIndex - 1));
  nextButton.addEventListener('click', () => showPhoto(currentIndex + 1));

  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) lightbox.close();
  });

  document.addEventListener('keydown', (event) => {
    if (!lightbox.open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      lightbox.close();
    } else if (event.key === 'ArrowLeft') {
      showPhoto(currentIndex - 1);
      event.preventDefault();
    } else if (event.key === 'ArrowRight') {
      showPhoto(currentIndex + 1);
      event.preventDefault();
    }
  });

  lightbox.addEventListener('cancel', (event) => {
    event.preventDefault();
    lightbox.close();
  });

  lightbox.addEventListener('close', () => {
    image.classList.remove('is-changing');
    image.removeAttribute('src');
    if (returnFocusTo && returnFocusTo.isConnected) returnFocusTo.focus();
  });
}
