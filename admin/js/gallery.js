// ============================================================
// admin/js/gallery.js
// Gallery CRUD operations
// ============================================================

(function () {
  'use strict';

  const tableContainer = document.getElementById('galleryTableContainer');
  const btnAdd = document.getElementById('btnAddGallery');
  let items = [];

  function supabaseReady() {
    if (!window.supabaseReady || !window.supabase) {
      console.error('[Gallery] Client Supabase non initialisé. Vérifiez admin/js/supabaseClient.js et admin/js/config.js.');
      return false;
    }
    return true;
  }

  async function loadGallery() {
    if (!tableContainer) {
      console.error('[Gallery] Conteneur de la table introuvable.');
      return;
    }
    if (!supabaseReady()) {
      window.showAdminTableMessage('galleryTableContainer', 'Client Supabase non initialisé.', loadGallery);
      return;
    }
    tableContainer.setAttribute('aria-busy', 'true');
    window.showAdminTableMessage('galleryTableContainer', 'Chargement de la galerie…');
    try {
      const { data, error } = await window.supabase
        .from('gallery')
        .select('*')
        .order('display_order', { ascending: true });

      if (error) throw error;
      items = data || [];
      renderTable();
    } catch (err) {
      console.error('[Gallery] Load error:', err);
      window.showAdminTableMessage('galleryTableContainer', 'Erreur de chargement : ' + (err.message || 'vérifiez les droits d’accès.'), loadGallery);
    } finally {
      tableContainer.removeAttribute('aria-busy');
    }
  }

  function nextDisplayOrder() {
    return items.reduce((max, item) => Math.max(max, Number(item.display_order) || 0), -1) + 1;
  }

  function normalizeMediaUrl(value, label) {
    const candidate = String(value || '').trim();
    if (!candidate) return null;

    let parsed;
    try {
      parsed = new URL(candidate);
    } catch (error) {
      throw new Error('L’URL de ' + label + ' est invalide.');
    }

    if (!['https:', 'http:'].includes(parsed.protocol)) {
      throw new Error('L’URL de ' + label + ' doit commencer par https:// ou http://.');
    }

    return parsed.href;
  }

  function renderTable() {
    const columns = [
      { key: 'title', label: 'Titre' },
      { key: 'category', label: 'Catégorie' },
      { key: 'media_type', label: 'Type', render: (value) => value === 'video' ? 'Vidéo' : 'Image' },
      { key: 'image_url', label: 'Miniature', render: (value) => value ? 'Disponible' : '—' },
      { key: 'published', label: 'Publié', type: 'boolean' }
    ];
    const rowActions = [
      { key: 'edit', label: 'Modifier', style: 'outline', handler: openGalleryForm },
      { key: 'delete', label: 'Supprimer', style: 'error', handler: confirmDelete }
    ];
    window.buildTable('galleryTableContainer', columns, items, {
      rowActions,
      emptyMessage: 'Aucune image trouvée.',
      ariaLabel: 'Galerie'
    });
  }

  function openGalleryForm(item) {
    const isEditing = Boolean(item);
    window.showAdminForm({
      title: isEditing ? 'Modifier l’image' : 'Ajouter une image',
      submitText: isEditing ? 'Enregistrer les modifications' : 'Ajouter à la galerie',
      fallbackFocus: btnAdd,
      fields: [
        { name: 'title', label: 'Titre', required: true, value: item && item.title },
        {
          name: 'category',
          label: 'Catégorie',
          value: item && item.category,
          placeholder: 'Choisir ou saisir une catégorie',
          help: 'Sélectionnez une suggestion ou saisissez une catégorie personnalisée.',
          suggestions: [
            'Événements',
            'Communauté',
            'Portraits',
            'Formations',
            'Projets',
            'Coulisses'
          ]
        },
        {
          name: 'media_type',
          label: 'Type de média',
          type: 'select',
          value: item ? (item.media_type || 'image') : 'image',
          options: [
            { value: 'image', label: 'Image' },
            { value: 'video', label: 'Vidéo' }
          ]
        },
        { name: 'display_order', label: 'Ordre d’affichage', type: 'number', min: 0, step: 1, required: true, value: item ? item.display_order : nextDisplayOrder() },
        {
          name: 'video_url',
          label: 'URL de la vidéo',
          type: 'url',
          value: item && item.video_url,
          placeholder: 'https://…',
          help: 'Obligatoire pour un média de type vidéo.',
          wide: true
        },
        {
          name: 'image_file',
          label: 'Image ou miniature',
          type: 'file',
          accept: 'image/jpeg,image/png,image/webp',
          help: 'JPEG, PNG ou WebP · 10 Mo maximum. Facultatif pour une vidéo.',
          wide: true
        },
        {
          name: 'image_url',
          label: 'URL de l’image ou miniature',
          type: 'url',
          value: item && item.image_url,
          placeholder: 'https://…',
          wide: true
        },
        { name: 'published', label: 'Publier cette image', type: 'checkbox', value: item ? item.published : false }
      ],
      onSubmit: (values) => saveGalleryItem(values, item)
    });
  }

  async function saveGalleryItem(values, item) {
    const title = values.title.trim();
    const displayOrder = Number(values.display_order);
    if (!title) throw new Error('Le titre est obligatoire.');
    if (!Number.isInteger(displayOrder) || displayOrder < 0) throw new Error('L’ordre d’affichage doit être un entier positif.');
    const userId = await window.getAdminUserId();
    let uploaded = null;
    const mediaType = values.media_type === 'video' ? 'video' : 'image';
    let imageUrl = normalizeMediaUrl(
      values.image_url || (item && item.image_url),
      'image'
    );
    const videoUrl = mediaType === 'video'
      ? normalizeMediaUrl(values.video_url, 'la vidéo')
      : null;

    if (mediaType === 'image' && !values.image_file && !imageUrl) {
      throw new Error('Ajoutez un fichier ou une URL d’image.');
    }

    if (mediaType === 'video' && !videoUrl) {
      throw new Error('Ajoutez une URL de vidéo.');
    }

    try {
      if (values.image_file) {
        uploaded = await window.uploadAdminAsset('gallery-images', values.image_file, userId);
        imageUrl = uploaded.url;
      }
      const payload = {
        title,
        media_type: mediaType,
        video_url: videoUrl,
        category: values.category.trim() || null,
        image_url: imageUrl,
        published: values.published,
        display_order: displayOrder
      };
      const result = item
        ? await window.supabase.from('gallery').update(payload).eq('id', item.id)
        : await window.supabase.from('gallery').insert({ ...payload, owner_id: userId });
      if (result.error) throw result.error;
    } catch (error) {
      if (uploaded) {
        try {
          await window.removeAdminAsset('gallery-images', uploaded.url);
        } catch (cleanupError) {
          console.error('[Gallery] Could not clean up uploaded image:', cleanupError);
        }
      }
      throw error;
    }

    window.showToast(item ? 'Image mise à jour.' : 'Image ajoutée à la galerie.', 'success');
    await loadGallery();
  }

  async function confirmDelete(item) {
    window.showConfirm({
      title: 'Supprimer l\'image',
      message: 'Supprimer "' + item.title + '" ?',
      onConfirm: async () => {
        if (!supabaseReady()) {
          window.showToast('Erreur de configuration : client Supabase non initialisé.', 'error');
          return;
        }
        try {
          const { error } = await window.supabase.from('gallery').delete().eq('id', item.id);
          if (error) throw error;
          window.showToast('Image supprimée.', 'success');
          await loadGallery();
        } catch (err) {
          console.error('[Gallery] Delete error:', err);
          window.showToast('Suppression impossible : ' + (err.message || 'vérifiez les droits d’accès.'), 'error', 7000);
        }
      }
    });
  }

  if (btnAdd) btnAdd.addEventListener('click', () => openGalleryForm(null));
  else console.error('[Gallery] Bouton d’ajout introuvable.');

  loadGallery();
})();
