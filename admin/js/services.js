// ============================================================
// admin/js/services.js
// Services CRUD operations
// ============================================================

(function () {
  'use strict';

  const tableContainer = document.getElementById('servicesTableContainer');
  const btnAdd = document.getElementById('btnAddService');
  let services = [];

  function supabaseReady() {
    if (!window.supabaseReady || !window.supabase) {
      console.error('[Services] Client Supabase non initialisé. Vérifiez admin/js/supabaseClient.js et admin/js/config.js.');
      return false;
    }
    return true;
  }

  async function loadServices() {
    if (!tableContainer) {
      console.error('[Services] Conteneur de la table introuvable.');
      return;
    }
    if (!supabaseReady()) {
      window.showAdminTableMessage('servicesTableContainer', 'Client Supabase non initialisé.', loadServices);
      return;
    }
    tableContainer.setAttribute('aria-busy', 'true');
    window.showAdminTableMessage('servicesTableContainer', 'Chargement des services…');
    try {
      const { data, error } = await window.supabase
        .from('services')
        .select('*')
        .order('display_order', { ascending: true });

      if (error) throw error;
      services = data || [];
      renderTable();
    } catch (err) {
      console.error('[Services] Load error:', err);
      window.showAdminTableMessage('servicesTableContainer', 'Erreur de chargement : ' + (err.message || 'vérifiez les droits d’accès.'), loadServices);
    } finally {
      tableContainer.removeAttribute('aria-busy');
    }
  }

  function nextDisplayOrder() {
    return services.reduce((max, service) => Math.max(max, Number(service.display_order) || 0), -1) + 1;
  }

  function renderTable() {
    const columns = [
      { key: 'title', label: 'Titre' },
      { key: 'icon', label: 'Icône' },
      { key: 'display_order', label: 'Ordre', render: (value, row) => row.display_order == null ? 0 : row.display_order },
      { key: 'visible', label: 'Visible', type: 'boolean' }
    ];
    const rowActions = [
      { key: 'edit', label: 'Modifier', style: 'outline', handler: openServiceForm },
      { key: 'delete', label: 'Supprimer', style: 'error', handler: confirmDelete }
    ];
    window.buildTable('servicesTableContainer', columns, services, {
      rowActions,
      emptyMessage: 'Aucun service trouvé.',
      ariaLabel: 'Services'
    });
  }

  function openServiceForm(service) {
    const isEditing = Boolean(service);
    window.showAdminForm({
      title: isEditing ? 'Modifier le service' : 'Nouveau service',
      submitText: isEditing ? 'Enregistrer les modifications' : 'Créer le service',
      fallbackFocus: btnAdd,
      fields: [
        { name: 'title', label: 'Nom du service', required: true, value: service && service.title, wide: true },
        { name: 'icon', label: 'Icône Font Awesome', value: service && service.icon, placeholder: 'Ex. : fa-solid fa-laptop-code', help: 'Nom de classe d’icône, sans HTML.' },
        { name: 'display_order', label: 'Ordre d’affichage', type: 'number', min: 0, step: 1, required: true, value: service ? service.display_order : nextDisplayOrder() },
        { name: 'description', label: 'Description', type: 'textarea', rows: 5, value: service && service.description, wide: true },
        { name: 'visible', label: 'Afficher ce service', type: 'checkbox', value: service ? service.visible : false }
      ],
      onSubmit: (values) => saveService(values, service)
    });
  }

  async function saveService(values, service) {
    const title = values.title.trim();
    const displayOrder = Number(values.display_order);
    if (!title) throw new Error('Le nom du service est obligatoire.');
    if (!Number.isInteger(displayOrder) || displayOrder < 0) throw new Error('L’ordre d’affichage doit être un entier positif.');
    const userId = await window.getAdminUserId();
    const payload = {
      title,
      description: values.description.trim() || null,
      icon: values.icon.trim() || null,
      visible: values.visible,
      display_order: displayOrder
    };
    const result = service
      ? await window.supabase.from('services').update(payload).eq('id', service.id)
      : await window.supabase.from('services').insert({ ...payload, owner_id: userId });
    if (result.error) throw result.error;
    window.showToast(service ? 'Service mis à jour.' : 'Service créé.', 'success');
    await loadServices();
  }

  async function confirmDelete(svc) {
    window.showConfirm({
      title: 'Supprimer le service',
      message: 'Supprimer "' + svc.title + '" ?',
      onConfirm: async () => {
        if (!supabaseReady()) {
          window.showToast('Erreur de configuration : client Supabase non initialisé.', 'error');
          return;
        }

        try {
          const { error } = await window.supabase
            .from('services')
            .delete()
            .eq('id', svc.id);

          if (error) throw error;

          window.showToast('Service supprimé.', 'success');
          await loadServices();
        } catch (err) {
          console.error('[Services] Delete error:', err);
          window.showToast(
            'Suppression impossible : ' + (err.message || 'vérifiez les droits d’accès.'),
            'error',
            7000
          );
        }
      }
    });
  }

  if (btnAdd) btnAdd.addEventListener('click', () => openServiceForm(null));
  else console.error('[Services] Bouton d’ajout introuvable.');

  loadServices();
})();
