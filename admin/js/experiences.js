// ============================================================
// admin/js/experiences.js
// Experiences CRUD operations
// ============================================================

(function () {
  'use strict';

  const tableContainer = document.getElementById('experiencesTableContainer');
  const btnAdd = document.getElementById('btnAddExp');
  let items = [];

  function supabaseReady() {
    if (!window.supabaseReady || !window.supabase) {
      console.error('[Experiences] Client Supabase non initialisé. Vérifiez admin/js/supabaseClient.js et admin/js/config.js.');
      return false;
    }
    return true;
  }

  async function loadExperiences() {
    if (!tableContainer) {
      console.error('[Experiences] Conteneur de la table introuvable.');
      return;
    }
    if (!supabaseReady()) {
      window.showAdminTableMessage('experiencesTableContainer', 'Client Supabase non initialisé.', loadExperiences);
      return;
    }
    tableContainer.setAttribute('aria-busy', 'true');
    window.showAdminTableMessage('experiencesTableContainer', 'Chargement du parcours…');
    try {
      const { data, error } = await window.supabase
        .from('experiences')
        .select('*')
        .order('display_order', { ascending: true });

      if (error) throw error;
      items = data || [];
      renderTable();
    } catch (err) {
      console.error('[Experiences] Load error:', err);
      window.showAdminTableMessage('experiencesTableContainer', 'Erreur de chargement : ' + (err.message || 'vérifiez les droits d’accès.'), loadExperiences);
    } finally {
      tableContainer.removeAttribute('aria-busy');
    }
  }

  function nextDisplayOrder() {
    return items.reduce((max, item) => Math.max(max, Number(item.display_order) || 0), -1) + 1;
  }

  function renderTable() {
    const columns = [
      { key: 'title', label: 'Titre' },
      { key: 'organization', label: 'Organisme' },
      { key: 'entry_type', label: 'Type' },
      { key: 'start_date', label: 'Début', type: 'date' },
      { key: 'end_date', label: 'Fin', render: (value, row) => row.current ? 'En cours' : (value ? window.formatDate(value) : '—') },
      { key: 'published', label: 'Publié', type: 'boolean' }
    ];
    const rowActions = [
      { key: 'edit', label: 'Modifier', style: 'outline', handler: openExperienceForm },
      { key: 'delete', label: 'Supprimer', style: 'error', handler: confirmDelete }
    ];
    window.buildTable('experiencesTableContainer', columns, items, {
      rowActions,
      emptyMessage: 'Aucune entrée trouvée.',
      ariaLabel: 'Parcours'
    });
  }

  function openExperienceForm(item) {
    const isEditing = Boolean(item);
    window.showAdminForm({
      title: isEditing ? 'Modifier le parcours' : 'Nouvelle entrée de parcours',
      submitText: isEditing ? 'Enregistrer les modifications' : 'Ajouter au parcours',
      fallbackFocus: btnAdd,
      fields: [
        { name: 'title', label: 'Intitulé', required: true, value: item && item.title },
        { name: 'organization', label: 'Organisation', value: item && item.organization },
        { name: 'entry_type', label: 'Type d’entrée', value: item && item.entry_type, placeholder: 'Ex. : emploi, formation' },
        { name: 'display_order', label: 'Ordre d’affichage', type: 'number', min: 0, step: 1, required: true, value: item ? item.display_order : nextDisplayOrder() },
        { name: 'start_date', label: 'Date de début', type: 'date', value: item && item.start_date },
        { name: 'end_date', label: 'Date de fin', type: 'date', value: item && item.end_date },
        { name: 'description', label: 'Description', type: 'textarea', rows: 5, value: item && item.description, wide: true },
        { name: 'current', label: 'En cours actuellement', type: 'checkbox', value: item ? item.current : false },
        { name: 'published', label: 'Publier cette entrée', type: 'checkbox', value: item ? item.published : false }
      ],
      onSubmit: (values) => saveExperience(values, item)
    });
  }

  async function saveExperience(values, item) {
    const title = values.title.trim();
    const displayOrder = Number(values.display_order);
    if (!title) throw new Error('L’intitulé est obligatoire.');
    if (!Number.isInteger(displayOrder) || displayOrder < 0) throw new Error('L’ordre d’affichage doit être un entier positif.');
    if (values.start_date && values.end_date && values.end_date < values.start_date && !values.current) {
      throw new Error('La date de fin ne peut pas précéder la date de début.');
    }
    const userId = await window.getAdminUserId();
    const payload = {
      title,
      organization: values.organization.trim() || null,
      entry_type: values.entry_type.trim() || null,
      start_date: values.start_date || null,
      end_date: values.current ? null : (values.end_date || null),
      current: values.current,
      description: values.description.trim() || null,
      published: values.published,
      display_order: displayOrder
    };
    const result = item
      ? await window.supabase.from('experiences').update(payload).eq('id', item.id)
      : await window.supabase.from('experiences').insert({ ...payload, owner_id: userId });
    if (result.error) throw result.error;
    window.showToast(item ? 'Entrée de parcours mise à jour.' : 'Entrée ajoutée au parcours.', 'success');
    await loadExperiences();
  }

  async function confirmDelete(item) {
    window.showConfirm({
      title: 'Supprimer l\'entrée',
      message: 'Supprimer "' + item.title + '" ?',
      onConfirm: async () => {
        if (!supabaseReady()) {
          window.showToast('Erreur de configuration : client Supabase non initialisé.', 'error');
          return;
        }
        try {
          const { error } = await window.supabase.from('experiences').delete().eq('id', item.id);
          if (error) throw error;
          window.showToast('Entrée supprimée.', 'success');
          await loadExperiences();
        } catch (err) {
          console.error('[Experiences] Delete error:', err);
          window.showToast('Suppression impossible : ' + (err.message || 'vérifiez les droits d’accès.'), 'error', 7000);
        }
      }
    });
  }

  if (btnAdd) btnAdd.addEventListener('click', () => openExperienceForm(null));
  else console.error('[Experiences] Bouton d’ajout introuvable.');

  loadExperiences();
})();
