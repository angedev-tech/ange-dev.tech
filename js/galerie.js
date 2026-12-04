const galleryGrid = document.querySelector('[data-gallery-grid]');
const galleryFilters = document.querySelectorAll('[data-gallery-filter]');
const galleryCards = galleryGrid ? [...galleryGrid.querySelectorAll('.gallery-card[data-gallery-category]')] : [];

galleryFilters.forEach((filter) => {
  filter.addEventListener('click', () => {
    const category = filter.dataset.galleryFilter;
    galleryFilters.forEach((button) => {
      const isActive = button === filter;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });
    galleryCards.forEach((card) => {
      card.hidden = category !== 'all' && card.dataset.galleryCategory !== category;
    });
  });
});

const lightbox = document.getElementById('galleryLightbox');
if (galleryGrid && lightbox) {
  const image = lightbox.querySelector('.gallery-lightbox__image');
  const counter = lightbox.querySelector('.gallery-lightbox__counter');
  const closeButton = lightbox.querySelector('[data-lightbox-close]');
  const previousButton = lightbox.querySelector('[data-lightbox-previous]');
  const nextButton = lightbox.querySelector('[data-lightbox-next]');
  const photoButtons = [...galleryGrid.querySelectorAll('[data-gallery-image]')];
  let currentIndex = 0;
  let activePhotoButtons = photoButtons;
  let returnFocusTo = null;

  function showPhoto(index) {
    currentIndex = (index + activePhotoButtons.length) % activePhotoButtons.length;
    const photoButton = activePhotoButtons[currentIndex];
    image.src = photoButton.dataset.galleryImage;
    image.alt = photoButton.dataset.galleryAlt;
    counter.textContent = `Photo ${currentIndex + 1} sur ${activePhotoButtons.length}`;
  }

  function openLightbox(button) {
    activePhotoButtons = photoButtons.filter((photoButton) => !photoButton.closest('.gallery-card').hidden);
    currentIndex = activePhotoButtons.indexOf(button);
    returnFocusTo = button;
    showPhoto(currentIndex);
    lightbox.showModal();
    closeButton.focus();
  }

  galleryGrid.addEventListener('click', (event) => {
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
    image.removeAttribute('src');
    if (returnFocusTo && returnFocusTo.isConnected) returnFocusTo.focus();
  });
}
