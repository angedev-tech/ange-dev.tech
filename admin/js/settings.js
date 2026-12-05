// ============================================================
// admin/js/settings.js
// Site settings CRUD operations
// ============================================================

(function () {
  'use strict';

  const container = document.getElementById('settingsContainer');
  let settings = [];

  function supabaseReady() {
    if (!window.supabaseReady || !window.supabase) {
      console.error('[Settings] Client Supabase non initialisé.');
      return false;
    }
    return true;
  }

  async function loadSettings() {
    if (!container) {
      console.error('[Settings] Conteneur des réglages introuvable.');
      return;
    }
    if (!supabaseReady()) {
      renderError('Client Supabase non initialisé.');
      return;
    }
    container.setAttribute('aria-busy', 'true');
    renderLoading();
    try {
      const { data, error } = await window.supabase
        .from('settings')
        .select('*')
        .order('key', { ascending: true });
      if (error) throw error;
      settings = data || [];
      renderSettings();
    } catch (error) {
      console.error('[Settings] Load error:', error);
      renderError('Erreur de chargement : ' + (error.message || 'vérifiez les droits d’accès.'));
    } finally {
      container.removeAttribute('aria-busy');
    }
  }

  function renderLoading() {
    const state = document.createElement('div');
    state.className = 'loading-state';
    const spinner = document.createElement('div');
    spinner.className = 'spinner';
    const message = document.createElement('p');
    message.textContent = 'Chargement des réglages…';
    state.append(spinner, message);
    container.replaceChildren(state);
  }

  function renderError(message) {
    const state = document.createElement('div');
    state.className = 'table__empty';
    const text = document.createElement('p');
    text.textContent = message;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'btn btn--outline btn--sm';
    retry.textContent = 'Réessayer';
    retry.addEventListener('click', loadSettings);
    state.append(text, retry);
    container.replaceChildren(state);
  }

  function renderSettings() {
    const toolbar = document.createElement('div');
    toolbar.className = 'admin-settings-toolbar';
    const addButton = document.createElement('button');
    addButton.type = 'button';
    addButton.className = 'btn btn--primary';
    addButton.textContent = 'Ajouter un réglage';
    addButton.addEventListener('click', () => openSettingForm(null));
    toolbar.appendChild(addButton);

    const table = document.createElement('div');
    table.id = 'settingsTableContainer';
    container.replaceChildren(toolbar, table);

    const columns = [
      { key: 'key', label: 'Clé' },
      { key: 'value', label: 'Valeur', render: (value) => window.truncateText(value || '', 120) || '—' },
      { key: 'is_public', label: 'Public', type: 'boolean' },
      { key: 'updated_at', label: 'Mis à jour', type: 'date' }
    ];
    const rowActions = [
      { key: 'edit', label: 'Modifier', style: 'outline', handler: openSettingForm },
      { key: 'delete', label: 'Supprimer', style: 'error', handler: confirmDelete }
    ];
    window.buildTable('settingsTableContainer', columns, settings, {
      rowActions,
      emptyMessage: 'Aucun réglage configuré.',
      ariaLabel: 'Réglages du site'
    });
  }

  function openSettingForm(setting) {
    const isEditing = Boolean(setting);
    window.showAdminForm({
      title: isEditing ? 'Modifier le réglage' : 'Ajouter un réglage',
      submitText: isEditing ? 'Enregistrer les modifications' : 'Créer le réglage',
      fallbackFocus: () => container.querySelector('.admin-settings-toolbar button'),
      fields: [
        { name: 'key', label: 'Clé', required: true, value: setting && setting.key, placeholder: 'Ex. : site_title' },
        { name: 'is_public', label: 'Visible publiquement', type: 'checkbox', value: setting ? setting.is_public : false },
        { name: 'value', label: 'Valeur', type: 'textarea', rows: 6, value: setting && setting.value, wide: true }
      ],
      onSubmit: (values) => saveSetting(values, setting)
    });
  }

  async function saveSetting(values, setting) {
    const key = values.key.trim();
    if (!key) throw new Error('La clé du réglage est obligatoire.');
    const userId = await window.getAdminUserId();
    const payload = {
      key,
      value: values.value.trim() || null,
      is_public: values.is_public,
      updated_by: userId
    };
    const result = setting
      ? await window.supabase.from('settings').update(payload).eq('id', setting.id)
      : await window.supabase.from('settings').insert(payload);
    if (result.error) throw result.error;
    window.showToast(setting ? 'Réglage mis à jour.' : 'Réglage créé.', 'success');
    await loadSettings();
  }

  function confirmDelete(setting) {
    window.showConfirm({
      title: 'Supprimer le réglage',
      message: 'Supprimer le réglage « ' + setting.key + ' » ? Cette action est irréversible.',
      onConfirm: async () => {
        if (!supabaseReady()) {
          window.showToast('Client Supabase non initialisé.', 'error');
          return;
        }
        try {
          const { error } = await window.supabase.from('settings').delete().eq('id', setting.id);
          if (error) throw error;
          window.showToast('Réglage supprimé.', 'success');
          await loadSettings();
        } catch (error) {
          console.error('[Settings] Delete error:', error);
          window.showToast('Suppression impossible : ' + (error.message || 'vérifiez les droits d’accès.'), 'error', 7000);
        }
      }
    });
  }

  loadSettings();
})();
