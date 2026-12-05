// ============================================================
// admin/js/certifications.js
// Certification CRUD operations
// ============================================================

(function () {
  'use strict';

  const tableContainer = document.getElementById('certsTableContainer');
  const btnAdd = document.getElementById('btnAddCert');
  let certs = [];

  function supabaseReady() {
    if (!window.supabaseReady || !window.supabase) {
      console.error('[Certs] Client Supabase non initialisé. Vérifiez admin/js/supabaseClient.js et admin/js/config.js.');
      return false;
    }
    return true;
  }

  async function loadCerts() {
    if (!tableContainer) {
      console.error('[Certs] Conteneur de la table introuvable.');
      return;
    }
    if (!supabaseReady()) {
      window.showAdminTableMessage('certsTableContainer', 'Client Supabase non initialisé.', loadCerts);
      return;
    }
    tableContainer.setAttribute('aria-busy', 'true');
    window.showAdminTableMessage('certsTableContainer', 'Chargement des certifications…');
    try {
      const { data, error } = await window.supabase
        .from('certificates')
        .select('*')
        .order('display_order', { ascending: true });

      if (error) throw error;
      certs = data || [];
      renderTable();
    } catch (err) {
      console.error('[Certs] Load error:', err);
      window.showAdminTableMessage('certsTableContainer', 'Erreur de chargement : ' + (err.message || 'vérifiez les droits d’accès.'), loadCerts);
    } finally {
      tableContainer.removeAttribute('aria-busy');
    }
  }

  function nextDisplayOrder() {
    return certs.reduce((max, cert) => Math.max(max, Number(cert.display_order) || 0), -1) + 1;
  }

  function renderTable() {
    const columns = [
      { key: 'title', label: 'Titre' },
      { key: 'issuing_organization', label: 'Organisme' },
      { key: 'certificate_type', label: 'Type', render: (value) => value || '—' },
      { key: 'issue_date', label: 'Date', type: 'date' },
      { key: 'published', label: 'Publié', type: 'boolean' }
    ];
    const rowActions = [
      { key: 'edit', label: 'Modifier', style: 'outline', handler: openCertForm },
      { key: 'delete', label: 'Supprimer', style: 'error', handler: confirmDelete }
    ];
    window.buildTable('certsTableContainer', columns, certs, {
      rowActions,
      emptyMessage: 'Aucune certification trouvée.',
      ariaLabel: 'Certifications'
    });
  }

  function openCertForm(cert) {
    const isEditing = Boolean(cert);
    window.showAdminForm({
      title: isEditing ? 'Modifier la certification' : 'Nouvelle certification',
      submitText: isEditing ? 'Enregistrer les modifications' : 'Créer la certification',
      fallbackFocus: btnAdd,
      fields: [
        { name: 'title', label: 'Titre', required: true, value: cert && cert.title, wide: true },
        { name: 'issuing_organization', label: 'Organisme émetteur', required: true, value: cert && cert.issuing_organization },
        { name: 'certificate_type', label: 'Type de certification', value: cert && cert.certificate_type, placeholder: 'Ex. : diplôme, attestation, certification' },
        { name: 'description', label: 'Description détaillée', type: 'textarea', rows: 5, value: cert && cert.description, wide: true },
        { name: 'issue_date', label: 'Date d’émission', type: 'date', value: cert && cert.issue_date },
        { name: 'credential_id', label: 'Identifiant du justificatif', value: cert && cert.credential_id },
        { name: 'credential_url', label: 'Lien du justificatif', type: 'url', value: cert && cert.credential_url, placeholder: 'https://…', wide: true },
        { name: 'display_order', label: 'Ordre d’affichage', type: 'number', min: 0, step: 1, required: true, value: cert ? cert.display_order : nextDisplayOrder() },
        { name: 'image_file', label: 'Image ou document', type: 'file', accept: 'image/jpeg,image/png,image/webp,application/pdf', help: 'JPEG, PNG, WebP ou PDF · 5 Mo maximum.', wide: true },
        { name: 'image_url', label: 'Ou URL de l’image/document', type: 'url', value: cert && cert.image_url, placeholder: 'https://…', wide: true },
        { name: 'published', label: 'Publier cette certification', type: 'checkbox', value: cert ? cert.published : false }
      ],
      onSubmit: (values) => saveCert(values, cert)
    });
  }

  async function saveCert(values, cert) {
    const title = values.title.trim();
    const organization = values.issuing_organization.trim();
    const displayOrder = Number(values.display_order);
    if (!title || !organization) throw new Error('Le titre et l’organisme émetteur sont obligatoires.');
    if (!Number.isInteger(displayOrder) || displayOrder < 0) throw new Error('L’ordre d’affichage doit être un entier positif.');
    const userId = await window.getAdminUserId();
    let uploaded = null;
    let imageUrl = values.image_url.trim() || (cert && cert.image_url) || null;

    try {
      if (values.image_file) {
        uploaded = await window.uploadAdminAsset('certificate-images', values.image_file, userId);
        imageUrl = uploaded.url;
      }
      const payload = {
        title,
        issuing_organization: organization,
        certificate_type: String(values.certificate_type || '').trim() || null,
        description: String(values.description || '').trim() || null,
        issue_date: values.issue_date || null,
        credential_id: values.credential_id.trim() || null,
        credential_url: values.credential_url.trim() || null,
        image_url: imageUrl,
        published: values.published,
        display_order: displayOrder
      };
      const result = cert
        ? await window.supabase.from('certificates').update(payload).eq('id', cert.id)
        : await window.supabase.from('certificates').insert({ ...payload, owner_id: userId });
      if (result.error) throw result.error;
    } catch (error) {
      if (uploaded) {
        try {
          await window.removeAdminAsset('certificate-images', uploaded.url);
        } catch (cleanupError) {
          console.error('[Certs] Could not clean up uploaded file:', cleanupError);
        }
      }
      throw error;
    }

    window.showToast(cert ? 'Certification mise à jour.' : 'Certification créée.', 'success');
    await loadCerts();
  }

  async function confirmDelete(cert) {
    window.showConfirm({
      title: 'Supprimer la certification',
      message: 'Supprimer "' + cert.title + '" ?',
      onConfirm: async () => {
        if (!supabaseReady()) {
          window.showToast('Erreur de configuration : client Supabase non initialisé.', 'error');
          return;
        }
        try {
          const { error } = await window.supabase.from('certificates').delete().eq('id', cert.id);
          if (error) throw error;
          window.showToast('Certification supprimée.', 'success');
          await loadCerts();
        } catch (err) {
          console.error('[Certs] Delete error:', err);
          window.showToast('Suppression impossible : ' + (err.message || 'vérifiez les droits d’accès.'), 'error', 7000);
        }
      }
    });
  }

  if (btnAdd) btnAdd.addEventListener('click', () => openCertForm(null));
  else console.error('[Certs] Bouton d’ajout introuvable.');

  loadCerts();
})();
