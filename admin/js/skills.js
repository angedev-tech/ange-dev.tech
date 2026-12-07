// ============================================================
// admin/js/skills.js
// Skills CRUD operations
// ============================================================

(function () {
  'use strict';

  const tableContainer = document.getElementById('skillsTableContainer');
  const btnAdd = document.getElementById('btnAddSkill');
  let skills = [];

  function supabaseReady() {
    if (!window.supabaseReady || !window.supabase || !window.supabase.auth) {
      console.error('[Skills] Client Supabase non initialisé. Vérifiez admin/js/supabaseClient.js et admin/js/config.js.');
      return false;
    }
    return true;
  }

  function showTableMessage(message, retry) {
    if (!tableContainer) return;
    const state = document.createElement('div');
    state.className = 'table__empty';
    const text = document.createElement('p');
    text.textContent = message;
    state.appendChild(text);
    if (retry) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn--outline btn--sm';
      button.textContent = 'Réessayer';
      button.addEventListener('click', loadSkills);
      state.appendChild(button);
    }
    tableContainer.replaceChildren(state);
  }

  async function loadSkills() {
    if (!tableContainer) {
      console.error('[Skills] Conteneur de la table introuvable.');
      return;
    }
    if (!supabaseReady()) {
      showTableMessage('Erreur de configuration : le client Supabase n’est pas initialisé.', true);
      return;
    }

    tableContainer.setAttribute('aria-busy', 'true');
    showTableMessage('Chargement des compétences…');
    try {
      const { data, error } = await window.supabase
        .from('skills')
        .select('*')
        .order('display_order', { ascending: true });

      if (error) throw error;
      skills = data || [];
      renderTable();
    } catch (err) {
      console.error('[Skills] Load error:', err);
      showTableMessage('Erreur de chargement : ' + (err.message || 'vérifiez les droits d’accès et la connexion.'), true);
    } finally {
      tableContainer.removeAttribute('aria-busy');
    }
  }

  function renderTable() {
    const columns = [
      { key: 'name', label: 'Nom' },
      { key: 'category', label: 'Catégorie' },
      { key: 'image_url', label: 'Icône / photo', render: (value) => value ? 'Ajoutée' : '—' },
      { key: 'proficiency_label', label: 'Niveau' },
      { key: 'proficiency', label: 'Pourcentage', render: (value, row) => row.proficiency == null ? '' : row.proficiency + '%' },
      { key: 'published', label: 'Publié', type: 'boolean' },
      { key: 'display_order', label: 'Ordre', render: (value, row) => row.display_order == null ? 0 : row.display_order }
    ];
    const rowActions = [
      { key: 'edit', label: 'Modifier', style: 'outline', handler: openSkillModal },
      { key: 'delete', label: 'Supprimer', style: 'error', handler: confirmDelete }
    ];
    window.buildTable('skillsTableContainer', columns, skills, {
      rowActions,
      emptyMessage: 'Aucune compétence trouvée.',
      ariaLabel: 'Compétences'
    });
  }

  function addTextField(form, labelText, name, value, options) {
    const group = document.createElement('div');
    group.className = 'form__group';
    const inputId = 'skill-' + name;
    const label = document.createElement('label');
    label.className = 'form__label';
    label.htmlFor = inputId;
    label.textContent = labelText;

    const input = document.createElement('input');
    input.id = inputId;
    input.name = name;
    input.type = options.type || 'text';
    input.className = 'form__input';
    input.value = value == null ? '' : String(value);
    if (options.required) input.required = true;
    if (options.min !== undefined) input.min = String(options.min);
    if (options.max !== undefined) input.max = String(options.max);
    if (options.step !== undefined) input.step = String(options.step);
    if (options.placeholder) input.placeholder = options.placeholder;
    if (options.accept) input.accept = options.accept;
    group.append(label, input);

    if (options.suggestions && input.type === 'text') {
      const suggestions = document.createElement('datalist');
      suggestions.id = inputId + '-suggestions';
      options.suggestions.forEach((suggestion) => {
        const option = document.createElement('option');
        option.value = String(suggestion);
        suggestions.appendChild(option);
      });
      input.setAttribute('list', suggestions.id);
      group.appendChild(suggestions);
    }

    form.appendChild(group);
    return input;
  }

  function openSkillModal(skill) {
    const isEditing = Boolean(skill);
    const previousFocus = document.activeElement;
    const nextDisplayOrder = skills.reduce((maxOrder, currentSkill) => {
      const currentOrder = Number(currentSkill.display_order);
      return Number.isInteger(currentOrder) ? Math.max(maxOrder, currentOrder) : maxOrder;
    }, -1) + 1;
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';

    const modal = document.createElement('section');
    modal.className = 'modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'skillModalTitle');

    const content = document.createElement('div');
    content.className = 'modal__content';
    const header = document.createElement('div');
    header.className = 'modal__header';
    const title = document.createElement('h2');
    title.className = 'modal__title';
    title.id = 'skillModalTitle';
    title.textContent = isEditing ? 'Modifier cet élément du parcours' : 'Ajouter une technologie ou un outil';
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'modal__close';
    closeButton.setAttribute('aria-label', 'Fermer');
    closeButton.textContent = '×';
    header.append(title, closeButton);

    const form = document.createElement('form');
    form.className = 'admin-form admin-skill-form';
    const body = document.createElement('div');
    body.className = 'modal__body admin-skill-form__body';
    const errorMessage = document.createElement('p');
    errorMessage.className = 'admin-skill-form__error';
    errorMessage.setAttribute('role', 'alert');
    errorMessage.hidden = true;
    body.appendChild(errorMessage);

    addTextField(body, 'Nom de la technologie ou de l’outil', 'name', skill && skill.name, { required: true, placeholder: 'Ex. JavaScript, Git, Figma' });
    addTextField(body, 'Catégorie', 'category', skill && skill.category, {
      placeholder: 'Choisir ou saisir une catégorie',
      suggestions: [
        'Langages de programmation',
        'Langages et frameworks',
        'Développement frontend',
        'Développement backend',
        'Technologies frontend',
        'Technologies backend',
        'Bases de données',
        'Outils et méthodes',
        'Outils de développement',
        'Design et UI',
        'Design et prototypage',
        'Cloud et déploiement',
        'Méthodes de travail',
        'DevOps'
      ]
    });
    addTextField(body, 'Niveau (%)', 'proficiency', skill && skill.proficiency, { type: 'number', min: 0, max: 100, step: 1 });
    addTextField(body, 'Libellé du niveau', 'proficiency_label', skill && skill.proficiency_label, { placeholder: 'Ex. Avancé' });
    addTextField(body, 'Ordre d’affichage', 'display_order', skill ? skill.display_order : nextDisplayOrder, { type: 'number', min: 0, step: 1, required: true });

    const imageFileInput = addTextField(body, 'Icône ou photo', 'image_file', null, {
      type: 'file',
      accept: 'image/jpeg,image/png,image/webp'
    });
    const imageHint = document.createElement('small');
    imageHint.className = 'form__hint';
    imageHint.textContent = 'JPEG, PNG ou WebP · 3 Mo maximum. Une URL d’image peut aussi être utilisée.';
    imageFileInput.parentElement.appendChild(imageHint);
    const imageUrlInput = addTextField(body, 'Ou URL de l’icône / photo', 'image_url', skill && skill.image_url, {
      type: 'url',
      placeholder: 'https://…'
    });
    const imagePreview = document.createElement('img');
    imagePreview.className = 'admin-skill-form__image-preview';
    imagePreview.alt = 'Aperçu de l’icône ou de la photo';
    imagePreview.hidden = !skill || !skill.image_url;
    if (skill && skill.image_url) imagePreview.src = skill.image_url;
    imageUrlInput.parentElement.appendChild(imagePreview);
    let previewObjectUrl = null;
    function releasePreviewUrl() {
      if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = null;
    }

    const removeImageGroup = document.createElement('div');
    removeImageGroup.className = 'form__group';
    const removeImageLabel = document.createElement('label');
    removeImageLabel.className = 'admin-skill-form__published';
    const removeImageInput = document.createElement('input');
    removeImageInput.type = 'checkbox';
    removeImageInput.name = 'remove_image';
    const removeImageText = document.createElement('span');
    removeImageText.textContent = 'Supprimer l’icône ou la photo actuelle';
    removeImageLabel.append(removeImageInput, removeImageText);
    removeImageGroup.appendChild(removeImageLabel);
    body.appendChild(removeImageGroup);

    imageFileInput.addEventListener('change', () => {
      const file = imageFileInput.files && imageFileInput.files[0];
      if (!file) return;
      releasePreviewUrl();
      previewObjectUrl = URL.createObjectURL(file);
      imagePreview.src = previewObjectUrl;
      imagePreview.hidden = false;
      imageUrlInput.value = '';
      removeImageInput.checked = false;
    });
    imageUrlInput.addEventListener('input', () => {
      const url = imageUrlInput.value.trim();
      releasePreviewUrl();
      if (url) {
        imageFileInput.value = '';
        imagePreview.src = url;
        imagePreview.hidden = false;
        removeImageInput.checked = false;
      } else if (!imageFileInput.files.length) {
        imagePreview.hidden = true;
      }
    });
    removeImageInput.addEventListener('change', () => {
      if (removeImageInput.checked) {
        releasePreviewUrl();
        imageFileInput.value = '';
        imageUrlInput.value = '';
        imagePreview.hidden = true;
      }
    });

    const publishedGroup = document.createElement('div');
    publishedGroup.className = 'form__group';
    const publishedLabel = document.createElement('label');
    publishedLabel.className = 'admin-skill-form__published';
    const publishedInput = document.createElement('input');
    publishedInput.type = 'checkbox';
    publishedInput.name = 'published';
    publishedInput.checked = skill ? skill.published === true : false;
    const publishedText = document.createElement('span');
    publishedText.textContent = 'Afficher cet élément sur le site';
    publishedLabel.append(publishedInput, publishedText);
    publishedGroup.appendChild(publishedLabel);
    body.appendChild(publishedGroup);

    const footer = document.createElement('div');
    footer.className = 'modal__footer';
    const cancelButton = document.createElement('button');
    cancelButton.type = 'button';
    cancelButton.className = 'btn btn--outline';
    cancelButton.textContent = 'Annuler';
    const submitButton = document.createElement('button');
    submitButton.type = 'submit';
    submitButton.className = 'btn btn--primary';
    submitButton.textContent = isEditing ? 'Enregistrer les modifications' : 'Ajouter au parcours';
    footer.append(cancelButton, submitButton);
    form.appendChild(body);
    form.appendChild(footer);
    content.append(header, form);
    modal.appendChild(content);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);

    function closeModal(restoreFocus) {
      releasePreviewUrl();
      backdrop.remove();
      document.removeEventListener('keydown', onKeyDown);
      if (restoreFocus && previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
    }

    function onKeyDown(event) {
      if (event.key === 'Escape') closeModal(true);
    }

    closeButton.addEventListener('click', () => closeModal(true));
    cancelButton.addEventListener('click', () => closeModal(true));
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) closeModal(true);
    });
    document.addEventListener('keydown', onKeyDown);
    form.elements.name.focus();

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;

      const proficiencyValue = form.elements.proficiency.value.trim();
      const displayOrder = Number(form.elements.display_order.value);
      const proficiency = proficiencyValue === '' ? null : Number(proficiencyValue);
      if (!Number.isInteger(displayOrder) || displayOrder < 0 ||
          (proficiency !== null && (!Number.isInteger(proficiency) || proficiency < 0 || proficiency > 100))) {
        errorMessage.textContent = 'Vérifiez le niveau (0–100) et l’ordre d’affichage (entier positif).';
        errorMessage.hidden = false;
        return;
      }

      if (!supabaseReady()) {
        errorMessage.textContent = 'Le client Supabase n’est pas disponible. Vérifiez la configuration.';
        errorMessage.hidden = false;
        return;
      }

      let imageUrl = skill && skill.image_url || null;
      if (imageUrlInput.value.trim()) {
        try {
          const parsedImageUrl = new URL(imageUrlInput.value.trim());
          if (parsedImageUrl.protocol !== 'https:' && parsedImageUrl.protocol !== 'http:') {
            throw new Error('L’URL doit commencer par http:// ou https://.');
          }
          imageUrl = parsedImageUrl.href;
        } catch (error) {
          errorMessage.textContent = error.message || 'Saisissez une URL d’image valide.';
          errorMessage.hidden = false;
          return;
        }
      }
      if (removeImageInput.checked) imageUrl = null;

      const payload = {
        name: form.elements.name.value.trim(),
        category: form.elements.category.value.trim() || null,
        image_url: imageUrl,
        proficiency,
        proficiency_label: form.elements.proficiency_label.value.trim() || null,
        published: publishedInput.checked,
        display_order: displayOrder
      };

      submitButton.disabled = true;
      submitButton.textContent = 'Enregistrement…';
      errorMessage.hidden = true;
      let uploaded = null;
      try {
        if (imageFileInput.files[0]) {
          const ownerId = await window.getAdminUserId();
          uploaded = await window.uploadAdminAsset('skill-icons', imageFileInput.files[0], ownerId);
          payload.image_url = uploaded.url;
        }
        if (isEditing) {
          const { error } = await window.supabase
            .from('skills')
            .update(payload)
            .eq('id', skill.id);
          if (error) throw error;
        } else {
          const ownerId = await window.getAdminUserId();
          const { error } = await window.supabase
            .from('skills')
            .insert({ ...payload, owner_id: ownerId });
          if (error) throw error;
        }

        if (skill && skill.image_url && skill.image_url !== payload.image_url) {
          try {
            await window.removeAdminAsset('skill-icons', skill.image_url);
          } catch (cleanupError) {
            console.warn('[Skills] Ancienne image non supprimée :', cleanupError);
          }
        }

        closeModal(false);
        window.showToast(isEditing ? 'Compétence mise à jour.' : 'Compétence créée.', 'success');
        await loadSkills();
      } catch (err) {
        if (uploaded) {
          try {
            await window.removeAdminAsset('skill-icons', uploaded.url);
          } catch (cleanupError) {
            console.warn('[Skills] Image téléversée non supprimée après échec :', cleanupError);
          }
        }
        console.error('[Skills] Save error:', err);
        errorMessage.textContent = 'Enregistrement impossible : ' + (err.message || 'une erreur inattendue est survenue.');
        errorMessage.hidden = false;
        submitButton.disabled = false;
        submitButton.textContent = isEditing ? 'Enregistrer les modifications' : 'Créer la compétence';
      }
    });
  }

  async function confirmDelete(skill) {
    window.showConfirm({
      title: 'Supprimer la compétence',
      message: 'Supprimer "' + skill.name + '" ? Cette action est irréversible.',
      onConfirm: async () => {
        if (!supabaseReady()) {
          window.showToast('Erreur de configuration : le client Supabase n’est pas initialisé.', 'error');
          return;
        }
        try {
          const { error } = await window.supabase.from('skills').delete().eq('id', skill.id);
          if (error) throw error;
          if (skill.image_url) {
            try {
              await window.removeAdminAsset('skill-icons', skill.image_url);
            } catch (cleanupError) {
              console.warn('[Skills] Image non supprimée après suppression de la compétence :', cleanupError);
            }
          }
          window.showToast('Compétence supprimée.', 'success');
          await loadSkills();
        } catch (err) {
          console.error('[Skills] Delete error:', err);
          window.showToast('Suppression impossible : ' + (err.message || 'une erreur inattendue est survenue.'), 'error', 7000);
        }
      }
    });
  }

  if (btnAdd) btnAdd.addEventListener('click', () => openSkillModal(null));
  else console.error('[Skills] Bouton d’ajout introuvable.');
  loadSkills();
})();
