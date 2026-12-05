// Filtres de la galerie
document.addEventListener('click', (event) => {
  const filter = event.target.closest('[data-project-filter]');
  if (!filter) return;

  const category = filter.dataset.projectFilter;
  document.querySelectorAll('[data-project-filter]').forEach((button) => {
    const isActive = button === filter;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });
  document.querySelectorAll('.project-card[data-project-category]').forEach((card) => {
    card.hidden = category !== 'all' && card.dataset.projectCategory !== category;
  });
});

// 10. YOUTHCONNECT MODAL
// ============================================================
(function () {
  const overlay = document.getElementById('yc-detail-modal');
  if (!overlay) return;

  window.ycOpen = function (e) {
    if (e) e.preventDefault();
    overlay.classList.add('yc-open');
    document.body.style.overflow = 'hidden';
  };

  window.ycClose = function () {
    overlay.classList.remove('yc-open');
    document.body.style.overflow = '';
  };

  overlay.addEventListener('click', function (e) {
    if (e.target === overlay) window.ycClose();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && overlay.classList.contains('yc-open')) {
      window.ycClose();
    }
  });
})();
