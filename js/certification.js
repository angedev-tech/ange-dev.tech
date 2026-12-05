document.addEventListener('click', (event) => {
  const filter = event.target.closest('[data-certificate-filter]');
  if (!filter) return;

  const type = filter.dataset.certificateFilter;
  document.querySelectorAll('[data-certificate-filter]').forEach((button) => {
    const isActive = button === filter;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });
  document.querySelectorAll('.certification-card').forEach((card) => {
    card.hidden = type !== 'all' && card.dataset.certificateType !== type;
  });
});

