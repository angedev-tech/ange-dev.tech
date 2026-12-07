(function () {
  'use strict';

  const loader = document.querySelector('.site-preloader');
  if (!loader) return;

  const minimumDisplayMs = 350;
  const startedAt = performance.now();
  let finished = false;
  let timeoutId;

  function hideLoader() {
    if (finished) return;
    finished = true;
    window.clearTimeout(timeoutId);
    const remaining = Math.max(0, minimumDisplayMs - (performance.now() - startedAt));
    window.setTimeout(() => {
      loader.classList.add('is-hidden');
      loader.setAttribute('aria-hidden', 'true');
      window.setTimeout(() => loader.remove(), 400);
    }, remaining);
  }

  timeoutId = window.setTimeout(hideLoader, 6500);
  if (document.readyState === 'complete') hideLoader();
  else window.addEventListener('load', hideLoader, { once: true });
})();
