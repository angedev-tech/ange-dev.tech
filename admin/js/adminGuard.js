// ============================================================
// admin/js/adminGuard.js
// Session validation on every admin page.
// Redirects to login if no valid admin session exists.
// ============================================================

(function () {
  'use strict';

  const isLoginPage = window.location.pathname.endsWith('/admin-angedev.tech/login.html');
  const isLogoutPage = window.location.pathname.endsWith('/admin/logout.html');

  async function initGuard() {
    if (!window.supabaseReady || !window.supabase || !window.supabase.auth) {
      console.error('[AdminGuard] Client Supabase non initialisé. Vérifiez admin/js/supabaseClient.js et admin/js/config.js.');
      if (!isLoginPage && !isLogoutPage) {
        window.location.href = '/admin-angedev.tech/login.html';
      }
      return;
    }

    const { data: { session }, error } = await window.supabase.auth.getSession();

    if (error || !session) {
      if (!isLoginPage && !isLogoutPage) {
        window.location.href = '/admin-angedev.tech/login.html';
      }
      return;
    }

    // If on login page but already authenticated, redirect to dashboard
    if (isLoginPage) {
      const isAdmin = await window.verifyAdminRole();
      if (isAdmin) {
        window.location.href = '/admin-angedev.tech';
      }
      return;
    }

    // Verify admin role for all other admin pages
    const isAdmin = await window.verifyAdminRole();
    if (!isAdmin) {
      await window.supabase.auth.signOut();
      window.location.href = '/admin-angedev.tech/login.html?error=unauthorized';
    }
  }

  initGuard();
})();
