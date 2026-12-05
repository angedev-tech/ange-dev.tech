// ============================================================
// admin/js/messages.js
// Contact message inbox
// ============================================================

(function () {
  'use strict';

  const container = document.getElementById('messagesTableContainer');
  const statusFilter = document.getElementById('msgStatusFilter');
  const searchInput = document.getElementById('msgSearch');
  let messages = [];
  let currentUserRole = null;
  let roleError = null;
  let loadError = null;
  let isLoading = false;
  const pendingIds = new Set();

  function supabaseReady() {
    if (!window.supabaseReady || !window.supabase || !window.supabase.auth) {
      console.error('[Messages] Client Supabase non initialisé.');
      return false;
    }
    return true;
  }

  function formatMessageDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Date invalide';
    return date.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
  }

  function renderMessageSkeleton() {
    if (!container) return;
    container.replaceChildren();
    const scroll = document.createElement('div');
    scroll.className = 'messages-table-scroll';
    const table = document.createElement('table');
    table.className = 'data-table messages-table';
    table.setAttribute('aria-label', 'Chargement des messages');
    const body = document.createElement('tbody');

    for (let rowIndex = 0; rowIndex < 5; rowIndex += 1) {
      const row = document.createElement('tr');
      for (let cellIndex = 0; cellIndex < 7; cellIndex += 1) {
        const cell = document.createElement('td');
        const skeleton = document.createElement('span');
        skeleton.className = 'messages-skeleton'
          + (cellIndex === 6 ? ' messages-skeleton--actions' : '')
          + (cellIndex === 3 ? ' messages-skeleton--content' : '');
        skeleton.setAttribute('aria-hidden', 'true');
        cell.appendChild(skeleton);
        row.appendChild(cell);
      }
      body.appendChild(row);
    }

    table.appendChild(body);
    scroll.appendChild(table);
    container.appendChild(scroll);
  }

  async function loadMessages() {
    if (!container) {
      console.error('[Messages] Conteneur de la table introuvable.');
      return;
    }
    if (!supabaseReady()) {
      loadError = new Error('Client Supabase non initialisé.');
      window.showAdminTableMessage('messagesTableContainer', 'Client Supabase non initialisé.', loadMessages);
      return;
    }

    isLoading = true;
    loadError = null;
    container.setAttribute('aria-busy', 'true');
    renderMessageSkeleton();
    try {
      const { data: sessionData, error: sessionError } = await window.supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const userId = sessionData && sessionData.session && sessionData.session.user && sessionData.session.user.id;
      if (!userId) throw new Error('Session introuvable. Reconnectez-vous puis réessayez.');

      const { data: profile, error: profileError } = await window.supabase
        .from('profiles')
        .select('role')
        .eq('id', userId)
        .maybeSingle();
      currentUserRole = profile && profile.role ? profile.role : null;
      roleError = profileError || (currentUserRole ? null : new Error('Rôle du compte introuvable.'));
      if (profileError) console.error('[Messages] Role lookup error:', profileError);

      const { data, error } = await window.supabase
        .from('contact_messages')
        .select('id,name,email,subject,message,status,created_at')
        .order('created_at', { ascending: false });
      if (error) throw error;
      messages = data || [];
      isLoading = false;
      renderMessages();
    } catch (error) {
      console.error('[Messages] Load error:', error);
      loadError = error;
      window.showAdminTableMessage(
        'messagesTableContainer',
        'Impossible de charger les messages : ' + (error.message || 'vérifiez les droits d’accès.'),
        loadMessages
      );
    } finally {
      isLoading = false;
      container.removeAttribute('aria-busy');
    }
  }

  function makeCell(row, className) {
    const cell = document.createElement('td');
    if (className) cell.className = className;
    row.appendChild(cell);
    return cell;
  }

  function makeAction(label, style, handler, disabled, ariaLabel) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn--sm btn--' + style;
    button.textContent = label;
    button.disabled = Boolean(disabled);
    if (ariaLabel) button.setAttribute('aria-label', ariaLabel);
    button.addEventListener('click', handler);
    return button;
  }

  function renderMessages() {
    if (!container) return;
    if (isLoading) return;
    if (loadError) {
      window.showAdminTableMessage(
        'messagesTableContainer',
        'Impossible de charger les messages : ' + (loadError.message || 'vérifiez les droits d’accès.'),
        loadMessages
      );
      return;
    }
    container.replaceChildren();

    if (roleError) {
      const notice = document.createElement('p');
      notice.className = 'message-role-warning';
      notice.setAttribute('role', 'status');
      notice.textContent = 'Le rôle du compte n’a pas pu être vérifié. La suppression des messages est désactivée. ' + roleError.message;
      container.appendChild(notice);
    }

    const selectedStatus = statusFilter ? statusFilter.value : 'all';
    const normalizedQuery = searchInput ? searchInput.value.trim().toLocaleLowerCase('fr-FR') : '';
    const statusMessages = selectedStatus === 'all'
      ? messages
      : messages.filter((message) => message.status === selectedStatus);
    const visibleMessages = normalizedQuery
      ? statusMessages.filter((message) => [
        message.name,
        message.email,
        message.subject,
        message.message
      ].some((value) => String(value || '').toLocaleLowerCase('fr-FR').includes(normalizedQuery)))
      : statusMessages;

    if (visibleMessages.length === 0) {
      const emptyState = document.createElement('div');
      emptyState.className = 'empty-state messages-empty-state';
      const icon = document.createElement('i');
      icon.className = 'fa-regular fa-envelope';
      icon.setAttribute('aria-hidden', 'true');
      const title = document.createElement('h2');
      const description = document.createElement('p');
      if (messages.length === 0) {
        title.textContent = 'Aucun message reçu';
        description.textContent = 'Les nouveaux messages envoyés via le formulaire de contact apparaîtront ici.';
      } else {
        title.textContent = 'Aucun résultat';
        description.textContent = 'Aucun message ne correspond à la recherche et au filtre sélectionnés.';
      }
      emptyState.append(icon, title, description);
      container.appendChild(emptyState);
      return;
    }

    const scroll = document.createElement('div');
    scroll.className = 'messages-table-scroll';
    const table = document.createElement('table');
    table.className = 'data-table messages-table';
    table.setAttribute('role', 'table');
    table.setAttribute('aria-label', 'Messages reçus');

    const head = document.createElement('thead');
    const headerRow = document.createElement('tr');
    ['Nom', 'Adresse e-mail', 'Sujet', 'Message', 'Date', 'Statut', 'Actions'].forEach((label) => {
      const header = document.createElement('th');
      header.scope = 'col';
      header.textContent = label;
      headerRow.appendChild(header);
    });
    head.appendChild(headerRow);
    table.appendChild(head);

    const body = document.createElement('tbody');
    visibleMessages.forEach((message) => {
      const row = document.createElement('tr');
      makeCell(row).textContent = message.name || '—';
      makeCell(row, 'messages-table__email').textContent = message.email || '—';
      makeCell(row, 'messages-table__subject').textContent = message.subject || 'Sans sujet';
      makeCell(row, 'messages-table__preview').textContent = message.message
        ? window.truncateText(String(message.message), 110)
        : '—';
      makeCell(row).textContent = formatMessageDate(message.created_at);

      const statusCell = makeCell(row);
      const statusBadge = document.createElement('span');
      const statusLabels = { unread: 'Non lu', read: 'Lu', archived: 'Archivé' };
      const statusClasses = { unread: 'badge--unread', read: 'badge--published', archived: 'badge--archived' };
      statusBadge.className = 'badge ' + (statusClasses[message.status] || 'badge--archived');
      statusBadge.textContent = statusLabels[message.status] || 'Inconnu';
      statusCell.appendChild(statusBadge);

      const actions = makeCell(row, 'table__actions messages-table__actions');
      const busy = pendingIds.has(message.id);
      actions.appendChild(makeAction(
        'Consulter',
        'outline',
        (event) => openMessage(message, event.currentTarget),
        busy,
        'Consulter le message de ' + (message.name || 'cet expéditeur')
      ));
      if (message.status === 'unread') {
        actions.appendChild(makeAction(
          'Marquer lu',
          'primary',
          () => updateMessageStatus(message, 'read'),
          busy,
          'Marquer comme lu le message de ' + (message.name || 'cet expéditeur')
        ));
      }
      if (message.status !== 'archived') {
        actions.appendChild(makeAction(
          'Archiver',
          'outline',
          () => confirmArchive(message),
          busy,
          'Archiver le message de ' + (message.name || 'cet expéditeur')
        ));
      }
      if (currentUserRole === 'admin' && !roleError) {
        actions.appendChild(makeAction(
          'Supprimer',
          'error',
          () => confirmDelete(message),
          busy,
          'Supprimer le message de ' + (message.name || 'cet expéditeur')
        ));
      }
      body.appendChild(row);
    });
    table.appendChild(body);
    scroll.appendChild(table);
    container.appendChild(scroll);
  }

  function openMessage(message, returnFocus) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    const dialog = document.createElement('section');
    dialog.className = 'modal message-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    const titleId = 'message-dialog-title-' + Date.now();
    dialog.setAttribute('aria-labelledby', titleId);

    const content = document.createElement('div');
    content.className = 'modal__content';
    const header = document.createElement('div');
    header.className = 'modal__header';
    const title = document.createElement('h2');
    title.className = 'modal__title';
    title.id = titleId;
    title.textContent = message.subject || 'Message sans sujet';
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'modal__close';
    closeButton.setAttribute('aria-label', 'Fermer le message');
    closeButton.textContent = '×';
    header.append(title, closeButton);

    const body = document.createElement('div');
    body.className = 'modal__body message-dialog__body';
    const fields = [
      ['Nom', message.name],
      ['Adresse e-mail', message.email],
      ['Sujet', message.subject || 'Sans sujet'],
      ['Date', formatMessageDate(message.created_at)]
    ];
    fields.forEach(([labelText, value]) => {
      const field = document.createElement('div');
      field.className = 'message-dialog__field';
      const label = document.createElement('span');
      label.className = 'message-dialog__label';
      label.textContent = labelText;
      const text = document.createElement('p');
      text.className = 'message-dialog__value';
      text.textContent = value || '—';
      field.append(label, text);
      body.appendChild(field);
    });
    const messageLabel = document.createElement('span');
    messageLabel.className = 'message-dialog__label';
    messageLabel.textContent = 'Message';
    const messageBody = document.createElement('p');
    messageBody.className = 'message-dialog__value';
    messageBody.textContent = message.message || '';
    body.append(messageLabel, messageBody);

    const footer = document.createElement('div');
    footer.className = 'modal__footer';
    const doneButton = document.createElement('button');
    doneButton.type = 'button';
    doneButton.className = 'btn btn--outline';
    doneButton.textContent = 'Fermer';
    footer.appendChild(doneButton);

    content.append(header, body, footer);
    dialog.appendChild(content);
    backdrop.appendChild(dialog);
    document.body.appendChild(backdrop);

    function close() {
      backdrop.remove();
      document.removeEventListener('keydown', onKeyDown);
      if (returnFocus && returnFocus.isConnected) returnFocus.focus();
    }

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        close();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = [closeButton, doneButton];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    closeButton.addEventListener('click', close);
    doneButton.addEventListener('click', close);
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) close();
    });
    document.addEventListener('keydown', onKeyDown);
    closeButton.focus();
  }

  async function updateMessageStatus(message, status) {
    if (pendingIds.has(message.id)) return;
    pendingIds.add(message.id);
    renderMessages();
    let updated = false;
    try {
      const { data, error } = await window.supabase
        .from('contact_messages')
        .update({ status })
        .eq('id', message.id)
        .select('id,status')
        .single();
      if (error) throw error;
      if (!data) throw new Error('Le statut du message n’a pas été modifié.');
      updated = true;
      window.showToast(status === 'read' ? 'Message marqué comme lu.' : 'Message archivé.', 'success');
    } catch (error) {
      console.error('[Messages] Status update error:', error);
      window.showToast('Modification impossible : ' + (error.message || 'vérifiez les droits d’accès.'), 'error', 7000);
    } finally {
      pendingIds.delete(message.id);
    }
    if (updated) await loadMessages();
    else renderMessages();
  }

  function confirmArchive(message) {
    window.showConfirm({
      title: 'Archiver le message',
      message: 'Ce message sera déplacé dans les messages archivés. Vous pourrez le retrouver avec le filtre « Archivés ».',
      confirmText: 'Archiver',
      onConfirm: () => updateMessageStatus(message, 'archived')
    });
  }

  function confirmDelete(message) {
    if (currentUserRole !== 'admin' || roleError) {
      window.showToast('La suppression est réservée aux administrateurs.', 'error');
      return;
    }
    window.showConfirm({
      title: 'Supprimer le message',
      message: 'Cette suppression est définitive et ne peut pas être annulée.',
      confirmText: 'Supprimer',
      onConfirm: async () => {
        if (pendingIds.has(message.id)) return;
        pendingIds.add(message.id);
        renderMessages();
        let deleted = false;
        try {
          const { data: isAdmin, error: roleCheckError } = await window.supabase.rpc('is_admin');
          if (roleCheckError) throw roleCheckError;
          if (isAdmin !== true) throw new Error('La suppression est réservée aux administrateurs.');

          const { data, error } = await window.supabase
            .from('contact_messages')
            .delete()
            .eq('id', message.id)
            .select('id')
            .single();
          if (error) throw error;
          if (!data) throw new Error('Le message n’a pas été supprimé.');
          deleted = true;
          window.showToast('Message supprimé.', 'success');
        } catch (error) {
          console.error('[Messages] Delete error:', error);
          window.showToast('Suppression impossible : ' + (error.message || 'vérifiez les droits d’accès.'), 'error', 7000);
        } finally {
          pendingIds.delete(message.id);
        }
        if (deleted) await loadMessages();
        else renderMessages();
      }
    });
  }

  if (statusFilter) statusFilter.addEventListener('change', renderMessages);
  else console.error('[Messages] Filtre de statut introuvable.');
  if (searchInput) searchInput.addEventListener('input', renderMessages);
  else console.error('[Messages] Champ de recherche introuvable.');

  loadMessages();
})();
