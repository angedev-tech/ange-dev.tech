// ============================================================
// admin/js/supabaseClient.js
// Supabase client initialization using runtime config from config.js
// Only the ANON key is used in the browser. service_role key is NEVER exposed.
// ============================================================

(function () {
  'use strict';

  const config = window.ADMIN_CONFIG || {};

  // ------------------------------------------------------------
  // 1. Vérification de la configuration
  // ------------------------------------------------------------
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    console.error(
      '[Supabase] Configuration manquante. Vérifiez que admin/js/config.js est chargé avant admin/js/supabaseClient.js et que supabaseUrl et supabaseAnonKey sont renseignés (URL du projet + clé publique anon).'
    );
    window.supabaseReady = false;
    window.supabaseInitError = 'Configuration manquante : supabaseUrl et/ou supabaseAnonKey non définis dans window.ADMIN_CONFIG.';
    return;
  }

  // ------------------------------------------------------------
  // 2. Vérification que la bibliothèque CDN est chargée
  //    (distincte de l'instance client créée ci-dessous)
  // ------------------------------------------------------------
  const supabaseLib = window.supabase;

  if (!supabaseLib || typeof supabaseLib.createClient !== 'function') {
    console.error(
      '[Supabase] La bibliothèque @supabase/supabase-js n\'est pas chargée. Vérifiez que le script CDN est chargé avant admin/js/supabaseClient.js.'
    );
    window.supabaseReady = false;
    window.supabaseInitError = 'Bibliothèque Supabase non chargée : le CDN @supabase/supabase-js@2 est introuvable.';
    return;
  }

  const { createClient } = supabaseLib;

  // ------------------------------------------------------------
  // 3. Création de l'instance client Supabase
  // ------------------------------------------------------------
  try {
    window.supabase = createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'ange-dev-admin-auth'
      }
    });

    if (!window.supabase || typeof window.supabase.auth !== 'object') {
      throw new Error('L\'instance client Supabase n\'a pas de propriété auth.');
    }

    window.supabaseReady = true;
    window.supabaseInitError = null;
    console.log('[Supabase] Client initialisé avec succès');
  } catch (err) {
    console.error('[Supabase] Erreur lors de l\'initialisation du client:', err);
    window.supabaseReady = false;
    window.supabaseInitError = err.message || 'Erreur inconnue lors de la création du client Supabase.';
    window.supabase = undefined;
  }
})();
