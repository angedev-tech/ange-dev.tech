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
    group.append(label, input);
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
    title.textContent = isEditing ? 'Modifier la compétence' : 'Nouvelle compétence';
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

    addTextField(body, 'Nom de la compétence', 'name', skill && skill.name, { required: true, placeholder: 'Ex. JavaScript' });
    addTextField(body, 'Catégorie', 'category', skill && skill.category, { placeholder: 'Ex. Développement web' });
    addTextField(body, 'Niveau (%)', 'proficiency', skill && skill.proficiency, { type: 'number', min: 0, max: 100, step: 1 });
    addTextField(body, 'Libellé du niveau', 'proficiency_label', skill && skill.proficiency_label, { placeholder: 'Ex. Avancé' });
    addTextField(body, 'Ordre d’affichage', 'display_order', skill ? skill.display_order : nextDisplayOrder, { type: 'number', min: 0, step: 1, required: true });

    const publishedGroup = document.createElement('div');
    publishedGroup.className = 'form__group';
    const publishedLabel = document.createElement('label');
    publishedLabel.className = 'admin-skill-form__published';
    const publishedInput = document.createElement('input');
    publishedInput.type = 'checkbox';
    publishedInput.name = 'published';
    publishedInput.checked = skill ? skill.published === true : false;
    const publishedText = document.createElement('span');
    publishedText.textContent = 'Publier cette compétence sur le site';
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
    submitButton.textContent = isEditing ? 'Enregistrer les modifications' : 'Créer la compétence';
    footer.append(cancelButton, submitButton);
    form.appendChild(body);
    form.appendChild(footer);
    content.append(header, form);
    modal.appendChild(content);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);

    function closeModal(restoreFocus) {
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

      const payload = {
        name: form.elements.name.value.trim(),
        category: form.elements.category.value.trim() || null,
        proficiency,
        proficiency_label: form.elements.proficiency_label.value.trim() || null,
        published: publishedInput.checked,
        display_order: displayOrder
      };

      submitButton.disabled = true;
      submitButton.textContent = 'Enregistrement…';
      errorMessage.hidden = true;
      try {
        if (isEditing) {
          const { error } = await window.supabase
            .from('skills')
            .update(payload)
            .eq('id', skill.id);
          if (error) throw error;
        } else {
          const { data, error: sessionError } = await window.supabase.auth.getSession();
          if (sessionError) throw sessionError;
          const ownerId = data.session && data.session.user && data.session.user.id;
          if (!ownerId) throw new Error('Session administrateur introuvable. Reconnectez-vous puis réessayez.');
          const { error } = await window.supabase
            .from('skills')
            .insert({ ...payload, owner_id: ownerId });
          if (error) throw error;
        }

        closeModal(false);
        window.showToast(isEditing ? 'Compétence mise à jour.' : 'Compétence créée.', 'success');
        await loadSkills();
      } catch (err) {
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
