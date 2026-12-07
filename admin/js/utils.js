// ============================================================
// admin/js/utils.js
// Utility functions: formatting, date helpers, storage helpers
// ============================================================

(function () {
  'use strict';

  // ------------------------------------------------------------
  // Format date to French locale
  // ------------------------------------------------------------
  window.formatDate = function (dateString, options = {}) {
    if (!dateString) return '-';
    const { dateStyle = 'medium', timeStyle } = options;
    const opts = { dateStyle };
    if (timeStyle) opts.timeStyle = timeStyle;
    try {
      return new Date(dateString).toLocaleDateString('fr-FR', opts);
    } catch (e) {
      return dateString;
    }
  };

  // ------------------------------------------------------------
  // Format currency
  // ------------------------------------------------------------
  window.formatPrice = function (amount, currency = 'EUR') {
    if (amount == null) return '-';
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: currency
    }).format(amount);
  };

  // ------------------------------------------------------------
  // Truncate text
  // ------------------------------------------------------------
  window.truncateText = function (text, maxLength = 100) {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength).trim() + '...';
  };

  // ------------------------------------------------------------
  // Generate slug from text
  // ------------------------------------------------------------
  window.generateSlug = function (text) {
    if (!text) return '';
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  };

  // ------------------------------------------------------------
  // Local storage helpers (theme, preferences)
  // ------------------------------------------------------------
  window.storage = {
    get: function (key, defaultValue = null) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : defaultValue;
      } catch (e) {
        return defaultValue;
      }
    },
    set: function (key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch (e) {
        return false;
      }
    },
    remove: function (key) {
      try {
        localStorage.removeItem(key);
        return true;
      } catch (e) {
        return false;
      }
    }
  };

  // ------------------------------------------------------------
  // Debounce helper
  // ------------------------------------------------------------
  window.debounce = function (func, wait) {
    let timeout;
    return function (...args) {
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(this, args), wait);
    };
  };

  // ------------------------------------------------------------
  // Check if value is empty
  // ------------------------------------------------------------
  window.isEmpty = function (value) {
    if (value === null || value === undefined) return true;
    if (typeof value === 'string') return value.trim() === '';
    if (Array.isArray(value)) return value.length === 0;
    if (typeof value === 'object') return Object.keys(value).length === 0;
    return false;
  };

  window.getAdminUserId = async function () {
    if (!window.supabaseReady || !window.supabase || !window.supabase.auth) {
      throw new Error('Le client Supabase n’est pas initialisé.');
    }
    const { data, error } = await window.supabase.auth.getSession();
    if (error) throw error;
    const session = data && data.session;
    const userId = session && session.user && session.user.id;
    if (!userId) throw new Error('Session administrateur introuvable. Reconnectez-vous puis réessayez.');
    return userId;
  };

  const adminStorageBuckets = {
    'project-images': { maxSize: 5 * 1024 * 1024, allowedTypes: ['image/jpeg', 'image/png', 'image/webp'] },
    'skill-icons': { maxSize: 3 * 1024 * 1024, allowedTypes: ['image/jpeg', 'image/png', 'image/webp'] },
    'certificate-images': { maxSize: 5 * 1024 * 1024, allowedTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] },
    'gallery-images': { maxSize: 10 * 1024 * 1024, allowedTypes: ['image/jpeg', 'image/png', 'image/webp'] },
    'profile-avatars': { maxSize: 3 * 1024 * 1024, allowedTypes: ['image/jpeg', 'image/png', 'image/webp'] }
  };

  window.uploadAdminAsset = async function (bucket, file, userId) {
    if (!file) return null;
    if (!window.supabaseReady || !window.supabase || !window.supabase.storage) {
      throw new Error('Le stockage Supabase n’est pas initialisé.');
    }
    const rules = adminStorageBuckets[bucket];
    if (!rules) throw new Error('Bucket de stockage non autorisé : ' + bucket);
    const fileErrors = window.validateFile(file, rules);
    if (fileErrors.length) throw new Error(fileErrors.join('. '));
    if (!userId) throw new Error('Identifiant administrateur manquant pour le téléversement.');

    const extensionStart = file.name.lastIndexOf('.');
    const extension = extensionStart >= 0
      ? file.name.slice(extensionStart + 1).toLowerCase().replace(/[^a-z0-9]/g, '')
      : '';
    const baseName = file.name
      .replace(/\.[^.]+$/, '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'fichier';
    const uniquePart = Date.now() + '-' + Math.random().toString(36).slice(2, 10);
    const path = userId + '/' + uniquePart + '-' + baseName + (extension ? '.' + extension : '');
    const { error } = await window.supabase.storage.from(bucket).upload(path, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false
    });
    if (error) throw error;

    const { data } = window.supabase.storage.from(bucket).getPublicUrl(path);
    if (!data || !data.publicUrl) throw new Error('Supabase n’a pas retourné l’URL du fichier envoyé.');
    return { path, url: data.publicUrl };
  };

  window.removeAdminAsset = async function (bucket, url) {
    if (!url) return false;
    if (!window.supabaseReady || !window.supabase || !window.supabase.storage) {
      throw new Error('Le stockage Supabase n’est pas initialisé.');
    }
    if (!adminStorageBuckets[bucket]) throw new Error('Bucket de stockage non autorisé : ' + bucket);
    const marker = '/storage/v1/object/public/' + bucket + '/';
    const markerIndex = url.indexOf(marker);
    if (markerIndex === -1) return false;
    let path;
    try {
      path = decodeURIComponent(url.slice(markerIndex + marker.length).split('?')[0]);
    } catch (error) {
      throw new Error('Chemin du fichier Supabase invalide.');
    }
    if (!path) return false;
    const { error } = await window.supabase.storage.from(bucket).remove([path]);
    if (error) throw error;
    return true;
  };
})();
