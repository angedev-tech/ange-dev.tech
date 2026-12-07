// ============================================================
// admin/js/components.js
// Reusable UI components: toasts, tables, forms, modals, dialogs
// ============================================================

(function () {
  'use strict';

  // ------------------------------------------------------------
  // HTML escape helper
  // ------------------------------------------------------------
  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // ------------------------------------------------------------
  // Toast notifications
  // ------------------------------------------------------------
  window.showToast = function (message, type = 'info', duration = 5000) {
    const container = document.getElementById('toastContainer') || createToastContainer();

    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.setAttribute('role', 'alert');
    toast.setAttribute('aria-live', 'polite');

    const icons = {
      success: 'fa-check-circle',
      error: 'fa-exclamation-circle',
      warning: 'fa-exclamation-triangle',
      info: 'fa-info-circle'
    };

    toast.innerHTML = `
      <i class="fa-solid ${icons[type] || icons.info}" aria-hidden="true"></i>
      <span>${escapeHtml(message)}</span>
      <button type="button" class="toast__close" aria-label="Fermer">&times;</button>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      setTimeout(() => toast.remove(), 300);
    }, duration);

    toast.querySelector('.toast__close').addEventListener('click', () => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      setTimeout(() => toast.remove(), 300);
    });

    return toast;
  };

  function createToastContainer() {
    const container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-container';
    document.body.appendChild(container);
    return container;
  }

  // Confirmation dialog
  window.showConfirm = function (options = {}) {
    const { title = 'Confirmer', message = 'Êtes-vous sûr ?', confirmText = 'Confirmer', cancelText = 'Annuler', onConfirm, onCancel } = options;
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    const modal = document.createElement('div');
    modal.className = 'modal modal--confirm';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', title);
    modal.innerHTML = `<div class="modal__content"><div class="modal__header"><h3 class="modal__title">${escapeHtml(title)}</h3><button type="button" class="modal__close" aria-label="Fermer">&times;</button></div><div class="modal__body"><p>${escapeHtml(message)}</p></div><div class="modal__footer"><button type="button" class="btn btn--outline modal__cancel">${escapeHtml(cancelText)}</button><button type="button" class="btn btn--primary modal__confirm">${escapeHtml(confirmText)}</button></div></div>`;
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);
    function close() { backdrop.remove(); }
    modal.querySelector('.modal__close').addEventListener('click', close);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
    modal.querySelector('.modal__cancel').addEventListener('click', () => { close(); if (onCancel) onCancel(); });
    modal.querySelector('.modal__confirm').addEventListener('click', () => { close(); if (onConfirm) onConfirm(); });
    const escHandler = (e) => { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', escHandler); } };
    document.addEventListener('keydown', escHandler);
    return { close };
  };

  window.showAdminForm = function (options = {}) {
    const {
      title = 'Modifier',
      submitText = 'Enregistrer',
      fields = [],
      values = {},
      onSubmit,
      fallbackFocus
    } = options;
    if (typeof onSubmit !== 'function') {
      throw new Error('Un gestionnaire onSubmit est requis pour le formulaire admin.');
    }

    const previousFocus = document.activeElement;
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    const modal = document.createElement('section');
    modal.className = 'modal admin-form-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    const titleId = 'admin-form-title-' + Date.now();
    modal.setAttribute('aria-labelledby', titleId);

    const content = document.createElement('div');
    content.className = 'modal__content';
    const header = document.createElement('div');
    header.className = 'modal__header';
    const heading = document.createElement('h2');
    heading.className = 'modal__title';
    heading.id = titleId;
    heading.textContent = title;
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'modal__close';
    closeButton.setAttribute('aria-label', 'Fermer');
    closeButton.textContent = '×';
    header.append(heading, closeButton);

    const form = document.createElement('form');
    form.className = 'admin-form admin-form-modal__form';
    const body = document.createElement('div');
    body.className = 'modal__body admin-form-modal__body';
    const errorMessage = document.createElement('p');
    errorMessage.className = 'admin-form-modal__error';
    errorMessage.setAttribute('role', 'alert');
    errorMessage.hidden = true;
    body.appendChild(errorMessage);
    const customValueReaders = new Map();

    fields.forEach((field) => {
      const group = document.createElement('div');
      group.className = 'form__group' + (field.wide ? ' form__group--wide' : '');
      const fieldId = 'admin-field-' + field.name + '-' + Date.now();
      const label = document.createElement('label');
      label.className = 'form__label';
      label.htmlFor = fieldId;
      label.textContent = field.label;

      let input;
      if (field.type === 'technology-picker') {
        const picker = document.createElement('div');
        picker.className = 'technology-picker';
        const controls = document.createElement('div');
        controls.className = 'technology-picker__controls';
        const search = document.createElement('input');
        search.type = 'search';
        search.id = fieldId;
        search.className = 'form__input technology-picker__search';
        search.placeholder = field.searchPlaceholder || 'Rechercher un langage ou outil';
        search.setAttribute('aria-label', field.label);
        const categorySelect = document.createElement('select');
        categorySelect.className = 'form__select technology-picker__category';
        categorySelect.setAttribute('aria-label', 'Filtrer par catégorie');
        const allCategories = document.createElement('option');
        allCategories.value = '';
        allCategories.textContent = 'Toutes les catégories';
        categorySelect.appendChild(allCategories);
        const groups = Array.isArray(field.groups) ? field.groups : [];
        groups.forEach((group) => {
          const option = document.createElement('option');
          option.value = group.category;
          option.textContent = group.category;
          categorySelect.appendChild(option);
        });

        const choices = document.createElement('select');
        choices.className = 'form__select technology-picker__choices';
        choices.setAttribute('aria-label', 'Technologies disponibles');
        const selectedList = document.createElement('ul');
        selectedList.className = 'technology-picker__selected';
        selectedList.setAttribute('aria-label', 'Technologies sélectionnées');
        const customAdd = document.createElement('button');
        customAdd.type = 'button';
        customAdd.className = 'btn btn--outline btn--sm technology-picker__custom';
        const noResults = document.createElement('small');
        noResults.className = 'form__hint technology-picker__empty';
        noResults.textContent = 'Aucun résultat. Vous pouvez ajouter cette valeur personnalisée.';
        noResults.hidden = true;

        const selected = [];
        const initialValues = Array.isArray(values[field.name])
          ? values[field.name]
          : (Array.isArray(field.value) ? field.value : []);
        const normalize = (value) => String(value || '').trim().toLocaleLowerCase();

        function addTechnology(value) {
          const technology = String(value || '').trim();
          const key = normalize(technology);
          if (!key || selected.some((item) => normalize(item) === key)) return;
          selected.push(technology);
          renderSelected();
          renderChoices();
        }

        function renderSelected() {
          selectedList.replaceChildren();
          selected.forEach((technology) => {
            const item = document.createElement('li');
            item.className = 'technology-picker__chip';
            const text = document.createElement('span');
            text.textContent = technology;
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'technology-picker__remove';
            remove.textContent = '×';
            remove.setAttribute('aria-label', 'Retirer ' + technology);
            remove.addEventListener('click', () => {
              const index = selected.indexOf(technology);
              if (index >= 0) selected.splice(index, 1);
              renderSelected();
              renderChoices();
            });
            item.append(text, remove);
            selectedList.appendChild(item);
          });
        }

        function renderChoices() {
          const query = normalize(search.value);
          const activeCategory = categorySelect.value;
          choices.replaceChildren();
          const placeholder = document.createElement('option');
          placeholder.value = '';
          placeholder.textContent = 'Sélectionner une technologie ou un outil…';
          choices.appendChild(placeholder);
          let count = 0;
          groups.forEach((group) => {
            if (activeCategory && group.category !== activeCategory) return;
            const options = (group.items || []).filter((name) => {
              const key = normalize(name);
              return key.includes(query) && !selected.some((item) => normalize(item) === key);
            });
            if (!options.length) return;
            const optgroup = document.createElement('optgroup');
            optgroup.label = group.category;
            options.forEach((name) => {
              const option = document.createElement('option');
              option.value = name;
              option.textContent = name;
              optgroup.appendChild(option);
              count += 1;
            });
            choices.appendChild(optgroup);
          });
          noResults.hidden = count > 0 || !query;
          customAdd.hidden = !query || groups.some((group) =>
            (group.items || []).some((name) => normalize(name) === query)
          );
          if (!customAdd.hidden) customAdd.textContent = 'Ajouter « ' + search.value.trim() + ' »';
        }

        initialValues.forEach(addTechnology);
        choices.addEventListener('change', () => {
          if (choices.value) addTechnology(choices.value);
          choices.value = '';
        });
        search.addEventListener('input', renderChoices);
        categorySelect.addEventListener('change', renderChoices);
        customAdd.addEventListener('click', () => {
          addTechnology(search.value);
          search.value = '';
          renderChoices();
          search.focus();
        });

        controls.append(search, categorySelect);
        picker.append(controls, choices, noResults, customAdd, selectedList);
        group.append(label, picker);
        if (field.help) {
          const help = document.createElement('small');
          help.className = 'form__hint';
          help.textContent = field.help;
          group.appendChild(help);
        }
        customValueReaders.set(field.name, () => selected.slice());
        renderSelected();
        renderChoices();
        body.appendChild(group);
        return;
      } else if (field.type === 'textarea') {
        input = document.createElement('textarea');
        input.className = 'form__textarea';
        input.rows = field.rows || 4;
      } else if (field.type === 'select') {
        input = document.createElement('select');
        input.className = 'form__select';
        (field.options || []).forEach((option) => {
          const optionEl = document.createElement('option');
          optionEl.value = String(option.value);
          optionEl.textContent = option.label;
          input.appendChild(optionEl);
        });
      } else {
        input = document.createElement('input');
        input.type = field.type || 'text';
        if (field.type !== 'checkbox') input.className = 'form__input';
        if (field.type === 'file' && field.accept) input.accept = field.accept;
      }

      input.id = fieldId;
      input.name = field.name;
      if (field.required) input.required = true;
      if (field.min !== undefined) input.min = String(field.min);
      if (field.max !== undefined) input.max = String(field.max);
      if (field.step !== undefined) input.step = String(field.step);
      if (field.placeholder) input.placeholder = field.placeholder;

      const value = Object.prototype.hasOwnProperty.call(values, field.name)
        ? values[field.name]
        : field.value;
      if (field.type === 'checkbox') {
        input.checked = value === true;
        const checkLabel = document.createElement('label');
        checkLabel.className = 'admin-form-modal__checkbox';
        checkLabel.append(input, document.createTextNode(' ' + field.label));
        group.appendChild(checkLabel);
      } else {
        if (field.type !== 'file' && value != null) input.value = String(value);
        group.append(label, input);
      }

      if (field.help) {
        const help = document.createElement('small');
        help.className = 'form__hint';
        help.textContent = field.help;
        group.appendChild(help);
      }

      if (field.suggestions && input.tagName === 'INPUT' && input.type === 'text') {
        const suggestionsId = fieldId + '-suggestions';
        const suggestions = document.createElement('datalist');
        suggestions.id = suggestionsId;
        field.suggestions.forEach((suggestion) => {
          const option = document.createElement('option');
          option.value = String(suggestion);
          suggestions.appendChild(option);
        });
        input.setAttribute('list', suggestionsId);
        group.appendChild(suggestions);
      }

      body.appendChild(group);
    });

    const footer = document.createElement('div');
    footer.className = 'modal__footer';
    const cancelButton = document.createElement('button');
    cancelButton.type = 'button';
    cancelButton.className = 'btn btn--outline';
    cancelButton.textContent = 'Annuler';
    const submitButton = document.createElement('button');
    submitButton.type = 'submit';
    submitButton.className = 'btn btn--primary';
    submitButton.textContent = submitText;
    footer.append(cancelButton, submitButton);
    form.append(body, footer);
    content.append(header, form);
    modal.appendChild(content);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);

    let isSubmitting = false;
    function close(restoreFocus) {
      if (isSubmitting) return;
      backdrop.remove();
      document.removeEventListener('keydown', onKeyDown);
      const fallbackTarget = typeof fallbackFocus === 'function' ? fallbackFocus() : fallbackFocus;
      const focusTarget = previousFocus && previousFocus.isConnected ? previousFocus : fallbackTarget;
      if (restoreFocus && focusTarget && focusTarget.isConnected && typeof focusTarget.focus === 'function') focusTarget.focus();
    }

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        close(true);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(modal.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled])'));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!modal.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    closeButton.addEventListener('click', () => close(true));
    cancelButton.addEventListener('click', () => close(true));
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) close(true);
    });
    document.addEventListener('keydown', onKeyDown);
    const firstField = form.querySelector('input:not([type="checkbox"]), textarea, select');
    if (firstField) firstField.focus();

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      if (isSubmitting) return;

      const submittedValues = {};
      fields.forEach((field) => {
        if (field.type === 'technology-picker') {
          submittedValues[field.name] = customValueReaders.get(field.name)();
          return;
        }
        const input = form.elements.namedItem(field.name);
        if (field.type === 'checkbox') submittedValues[field.name] = input.checked;
        else if (field.type === 'file') submittedValues[field.name] = input.files[0] || null;
        else submittedValues[field.name] = input.value;
      });

      isSubmitting = true;
      submitButton.disabled = true;
      submitButton.textContent = 'Enregistrement…';
      errorMessage.hidden = true;
      try {
        await onSubmit(submittedValues);
        isSubmitting = false;
        close(true);
      } catch (error) {
        isSubmitting = false;
        console.error('[AdminForm] Enregistrement impossible :', error);
        errorMessage.textContent = error.message || 'Enregistrement impossible. Réessayez.';
        errorMessage.hidden = false;
        submitButton.disabled = false;
        submitButton.textContent = submitText;
      }
    });

    return { close: () => close(true), form };
  };

  window.showAdminTableMessage = function (containerId, message, onRetry) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const state = document.createElement('div');
    state.className = 'table__empty';
    const text = document.createElement('p');
    text.textContent = message;
    state.appendChild(text);
    if (onRetry) {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn btn--outline btn--sm';
      retry.textContent = 'Réessayer';
      retry.addEventListener('click', onRetry);
      state.appendChild(retry);
    }
    container.replaceChildren(state);
  };

  // Form validation helper
  window.validateForm = function (formElement) {
    const errors = {};
    const requiredFields = formElement.querySelectorAll('[required]');
    requiredFields.forEach((field) => {
      const value = field.value.trim();
      if (!value) {
        errors[field.name || field.id] = field.name || field.id + ' est requis';
        field.classList.add('form__input--error');
      } else {
        field.classList.remove('form__input--error');
      }
      if (field.type === 'email' && value) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(value)) {
          errors[field.name || field.id] = 'Adresse e-mail invalide';
          field.classList.add('form__input--error');
        }
      }
    });
    return errors;
  };

  // File upload validation
  window.validateFile = function (file, options = {}) {
    const { allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], maxSize = 5 * 1024 * 1024 } = options;
    const errors = [];
    if (!allowedTypes.includes(file.type)) errors.push('Type de fichier non autorisé : ' + file.type);
    if (file.size > maxSize) errors.push('Fichier trop volumineux (max ' + (maxSize / 1024 / 1024).toFixed(1) + ' Mo)');
    return errors;
  };

  // Table builder helper
  window.buildTable = function (containerId, columns, data, options = {}) {
    const { rowActions = [], emptyMessage = 'Aucune donnée disponible', dateFormat = 'fr-FR' } = options;
    const container = document.getElementById(containerId);
    if (!container) return;
    const table = document.createElement('table');
    table.className = 'data-table';
    table.setAttribute('role', 'table');
    table.setAttribute('aria-label', options.ariaLabel || 'Tableau de données');
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    columns.forEach((col) => {
      const th = document.createElement('th');
      th.textContent = col.label;
      if (col.sortable) { th.style.cursor = 'pointer'; th.dataset.sort = col.key; }
      headerRow.appendChild(th);
    });
    if (rowActions.length > 0) {
      const th = document.createElement('th');
      th.textContent = 'Actions';
      th.style.width = '120px';
      headerRow.appendChild(th);
    }
    thead.appendChild(headerRow);
    table.appendChild(thead);
    const tbody = document.createElement('tbody');
    if (!data || data.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = columns.length + (rowActions.length > 0 ? 1 : 0);
      td.className = 'table__empty';
      td.textContent = emptyMessage;
      tr.appendChild(td);
      tbody.appendChild(tr);
    } else {
      data.forEach((row) => {
        const tr = document.createElement('tr');
        columns.forEach((col) => {
          const td = document.createElement('td');
          let value = row[col.key] || '';
          if (col.render) { value = col.render(value, row); }
          else if (col.type === 'date' && value) { value = new Date(value).toLocaleDateString(dateFormat); }
          else if (col.type === 'boolean') { value = value ? 'Oui' : 'Non'; }
          td.textContent = value;
          if (col.className) td.className = col.className;
          tr.appendChild(td);
        });
        if (rowActions.length > 0) {
          const td = document.createElement('td');
          td.className = 'table__actions';
          rowActions.forEach((action) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn--sm btn--' + (action.style || 'outline');
            btn.textContent = action.label;
            btn.dataset.action = action.key;
            btn.dataset.id = row.id;
            btn.addEventListener('click', () => action.handler(row));
            td.appendChild(btn);
          });
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      });
    }
    table.appendChild(tbody);
    container.innerHTML = '';
    container.appendChild(table);
  };
})();
