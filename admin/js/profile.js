// ============================================================
// admin/js/profile.js
// Current-user profile management
// ============================================================

(function () {
  'use strict';

  const form = document.getElementById('profileForm');
  const nameInput = document.getElementById('profName');
  const emailInput = document.getElementById('profEmail');
  const roleInput = document.getElementById('profRole');
  const avatarButton = document.getElementById('avatarUpload');
  const avatarFile = document.getElementById('avatarFile');
  const avatarPreview = document.getElementById('avatarPreview');
  const avatarLabel = document.getElementById('avatarUploadLabel');
  const feedback = document.getElementById('profileFeedback');
  const submitButton = form && form.querySelector('button[type="submit"]');

  let session = null;
  let profile = null;
  let localAvatarUrl = null;

  function supabaseReady() {
    if (!window.supabaseReady || !window.supabase || !window.supabase.auth) {
      throw new Error(window.supabaseInitError || 'Le client Supabase n’est pas initialisé.');
    }
  }

  function setFeedback(message, type, retry) {
    if (!feedback) return;
    feedback.replaceChildren();
    feedback.hidden = !message;
    feedback.className = 'profile-feedback' + (type ? ' profile-feedback--' + type : '');
    feedback.setAttribute('role', type === 'error' ? 'alert' : 'status');
    if (!message) return;

    const text = document.createElement('span');
    text.textContent = message;
    feedback.appendChild(text);
    if (retry) {
      const retryButton = document.createElement('button');
      retryButton.type = 'button';
      retryButton.className = 'btn btn--outline btn--sm';
      retryButton.textContent = 'Réessayer';
      retryButton.addEventListener('click', loadProfile);
      feedback.appendChild(retryButton);
    }
  }

  function setAvatarPreview(url, isLocal) {
    if (localAvatarUrl) {
      URL.revokeObjectURL(localAvatarUrl);
      localAvatarUrl = null;
    }
    if (!url || !avatarPreview) {
      if (avatarPreview) {
        avatarPreview.removeAttribute('src');
        avatarPreview.hidden = true;
      }
      return;
    }

    if (isLocal) {
      localAvatarUrl = url;
    } else {
      let parsedUrl;
      try {
        parsedUrl = new URL(url, window.location.href);
      } catch (error) {
        console.error('[Profile] URL de photo invalide:', error);
        avatarPreview.removeAttribute('src');
        avatarPreview.hidden = true;
        return;
      }
      if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
        avatarPreview.removeAttribute('src');
        avatarPreview.hidden = true;
        return;
      }
      url = parsedUrl.href;
    }

    avatarPreview.src = url;
    avatarPreview.hidden = false;
  }

  function updateHeader(profileName) {
    const headerName = document.getElementById('adminUserName');
    const headerAvatar = document.getElementById('adminAvatar');
    const displayName = profileName || (session && session.user && session.user.email) || 'Administrateur';
    if (headerName) headerName.textContent = displayName;
    if (headerAvatar) headerAvatar.textContent = displayName.trim().charAt(0).toUpperCase() || 'A';
  }

  async function loadProfile() {
    if (!form || !nameInput || !emailInput || !roleInput || !feedback) {
      console.error('[Profile] Éléments du formulaire de profil introuvables.');
      return;
    }
    if (submitButton) submitButton.disabled = true;
    if (avatarButton) avatarButton.disabled = true;
    if (nameInput) nameInput.disabled = true;
    form.setAttribute('aria-busy', 'true');
    setFeedback('Chargement du profil…', 'info');

    try {
      supabaseReady();
      const { data: sessionData, error: sessionError } = await window.supabase.auth.getSession();
      if (sessionError) throw sessionError;
      session = sessionData && sessionData.session;
      const userId = session && session.user && session.user.id;
      if (!userId) throw new Error('Session introuvable. Reconnectez-vous puis réessayez.');

      const { data, error } = await window.supabase
        .from('profiles')
        .select('full_name,avatar_url,role')
        .eq('id', userId)
        .single();
      if (error) throw error;
      if (!data) throw new Error('Profil introuvable pour ce compte.');

      profile = data;
      nameInput.value = profile.full_name || '';
      emailInput.value = session.user.email || '';
      emailInput.readOnly = true;
      roleInput.value = profile.role === 'admin'
        ? 'Administrateur'
        : profile.role === 'editor' ? 'Éditeur' : 'Rôle non reconnu';
      roleInput.readOnly = true;
      setAvatarPreview(profile.avatar_url, false);
      updateHeader(profile.full_name);
      setFeedback('', null);
      nameInput.disabled = false;
      if (submitButton) submitButton.disabled = false;
      if (avatarButton) avatarButton.disabled = false;
    } catch (error) {
      console.error('[Profile] Load error:', error);
      setFeedback('Impossible de charger le profil : ' + (error.message || 'vérifiez les droits d’accès.'), 'error', true);
    } finally {
      form.removeAttribute('aria-busy');
    }
  }

  if (avatarButton && avatarFile) {
    avatarButton.addEventListener('click', () => {
      if (!avatarButton.disabled) avatarFile.click();
    });

    avatarFile.addEventListener('change', () => {
      const file = avatarFile.files && avatarFile.files[0];
      if (!file) return;
      const errors = window.validateFile(file, {
        allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
        maxSize: 3 * 1024 * 1024
      });
      if (errors.length) {
        avatarFile.value = '';
        if (avatarLabel) avatarLabel.textContent = 'Sélectionner une image (JPG, PNG, WEBP — max 3 Mo)';
        setAvatarPreview(profile && profile.avatar_url, false);
        setFeedback(errors.join('. '), 'error');
        return;
      }

      const previewUrl = URL.createObjectURL(file);
      setAvatarPreview(previewUrl, true);
      if (avatarLabel) avatarLabel.textContent = file.name;
      setFeedback('', null);
    });
  }

  if (form) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!profile || !session) {
        setFeedback('Le profil doit être chargé avant de pouvoir être enregistré.', 'error');
        return;
      }
      if (!form.reportValidity()) return;

      const fullName = nameInput.value.trim();
      if (!fullName) {
        setFeedback('Le nom complet est obligatoire.', 'error');
        nameInput.focus();
        return;
      }

      const userId = session.user.id;
      const selectedFile = avatarFile && avatarFile.files && avatarFile.files[0];
      let uploadedAvatar = null;
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'Enregistrement…';
      }
      nameInput.disabled = true;
      if (avatarButton) avatarButton.disabled = true;
      form.setAttribute('aria-busy', 'true');
      setFeedback('Enregistrement du profil…', 'info');

      try {
        if (selectedFile) {
          uploadedAvatar = await window.uploadAdminAsset('profile-avatars', selectedFile, userId);
        }

        const payload = { full_name: fullName };
        if (uploadedAvatar) payload.avatar_url = uploadedAvatar.url;
        const { data, error } = await window.supabase
          .from('profiles')
          .update(payload)
          .eq('id', userId)
          .select('id')
          .single();
        if (error) throw error;
        if (!data) throw new Error('Aucun profil n’a été mis à jour.');

        profile.full_name = fullName;
        if (uploadedAvatar) {
          profile.avatar_url = uploadedAvatar.url;
          avatarFile.value = '';
          if (avatarLabel) avatarLabel.textContent = 'Sélectionner une image (JPG, PNG, WEBP — max 3 Mo)';
          setAvatarPreview(profile.avatar_url, false);
        }
        updateHeader(fullName);
        setFeedback('Profil enregistré.', 'success');
      } catch (error) {
        if (uploadedAvatar) {
          try {
            await window.removeAdminAsset('profile-avatars', uploadedAvatar.url);
          } catch (cleanupError) {
            console.error('[Profile] Impossible de nettoyer la nouvelle photo après échec:', cleanupError);
          }
        }
        console.error('[Profile] Save error:', error);
        setFeedback('Enregistrement impossible : ' + (error.message || 'vérifiez les droits d’accès.'), 'error');
      } finally {
        nameInput.disabled = false;
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.textContent = 'Enregistrer les modifications';
        }
        if (avatarButton && profile) avatarButton.disabled = false;
        form.removeAttribute('aria-busy');
      }
    });
  } else {
    console.error('[Profile] Formulaire introuvable.');
  }

  loadProfile();
})();
