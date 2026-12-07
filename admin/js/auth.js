// ============================================================
// admin/js/auth.js
// Authentication: login, logout, session management
// ============================================================

(function () {
  'use strict';

  const loginForm = document.getElementById('adminLoginForm');
  const loginError = document.getElementById('loginError');
  const loginBtn = document.getElementById('loginBtn');
  const logoutBtn = document.getElementById('logoutBtn');

  // ------------------------------------------------------------
  // Vérification que le client Supabase est initialisé
  // ------------------------------------------------------------
  function supabaseReady() {
    if (!window.supabaseReady || !window.supabase || !window.supabase.auth) {
      console.error(
        '[Auth] Client Supabase non initialisé. Vérifiez admin/js/supabaseClient.js et admin/js/config.js. Erreur: ' +
        (window.supabaseInitError || 'inconnue')
      );
      return false;
    }
    return true;
  }

  // ------------------------------------------------------------
  // Login
  // ------------------------------------------------------------
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (!supabaseReady()) {
        if (loginError) {
          loginError.textContent = 'Erreur de configuration : le client Supabase n\'est pas initialisé.';
          loginError.style.display = 'block';
        }
        if (loginBtn) {
          loginBtn.disabled = false;
          loginBtn.textContent = 'Se connecter';
        }
        return;
      }

      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;

      // Reset UI
      if (loginError) loginError.style.display = 'none';
      if (loginBtn) {
        loginBtn.disabled = true;
        loginBtn.textContent = 'Connexion en cours...';
      }

      try {
        const { data, error } = await window.supabase.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;

        // Check admin role via RPC
        const { data: isAdmin, error: rpcError } = await window.supabase.rpc('is_admin');

        if (rpcError) throw rpcError;

        if (!isAdmin) {
          await window.supabase.auth.signOut();
          if (loginError) {
            loginError.textContent = 'Accès non autorisé. Ce compte ne dispose pas des privilèges administrateur.';
            loginError.style.display = 'block';
          }
          return;
        }

        // Successful admin login
        window.location.href = '/admin-angedev.tech';
      } catch (err) {
        console.error('[Auth] Login error:', err);
        if (loginError) {
          loginError.textContent = err.message || 'Échec de la connexion. Vérifiez vos identifiants.';
          loginError.style.display = 'block';
        }
      } finally {
        if (loginBtn) {
          loginBtn.disabled = false;
          loginBtn.textContent = 'Se connecter';
        }
      }
    });
  }

  // ------------------------------------------------------------
  // Logout
  // ------------------------------------------------------------
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async (e) => {
      e.preventDefault();

      if (!supabaseReady()) {
        console.error('[Auth] Logout impossible : client Supabase non initialisé.');
        window.location.href = '/admin-angedev.tech/login.html';
        return;
      }

      try {
        await window.supabase.auth.signOut();
      } catch (err) {
        console.error('[Auth] Logout error:', err);
      } finally {
        window.location.href = '/admin-angedev.tech/login.html';
      }
    });
  }

  // ------------------------------------------------------------
  // Get current session
  // ------------------------------------------------------------
  window.getAdminSession = async function () {
    if (!supabaseReady()) {
      console.error('[Auth] getAdminSession : client Supabase non initialisé.');
      return null;
    }
    const { data: { session } } = await window.supabase.auth.getSession();
    return session;
  };

  // ------------------------------------------------------------
  // Verify admin role
  // ------------------------------------------------------------
  window.verifyAdminRole = async function () {
    if (!supabaseReady()) {
      console.error('[Auth] verifyAdminRole : client Supabase non initialisé.');
      return false;
    }
    const { data: isAdmin, error } = await window.supabase.rpc('is_admin');
    if (error) return false;
    return isAdmin === true;
  };
})();
