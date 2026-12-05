// ============================================================
// admin/js/dashboard.js
// Dashboard statistics, recent activity, sidebar, date header
// ============================================================

(function () {
  'use strict';

  // ------------------------------------------------------------
  // Elements
  // ------------------------------------------------------------
  const statEls = {
    projects: document.getElementById('statProjects'),
    certificates: document.getElementById('statCertificates'),
    gallery: document.getElementById('statGallery'),
    messages: document.getElementById('statMessages')
  };

  const statSubEls = {
    projects: document.getElementById('statProjectsSub'),
    certificates: document.getElementById('statCertificatesSub'),
    gallery: document.getElementById('statGallerySub'),
    messages: document.getElementById('statMessagesSub')
  };

  const statQueries = {
    projects: { table: 'projects' },
    certificates: { table: 'certificates' },
    gallery: { table: 'gallery' },
    messages: { table: 'contact_messages', filter: { column: 'status', value: 'unread' } }
  };

  const contentEl = document.getElementById('dashboardContent');
  const dateEl = document.getElementById('currentDate');
  const userNameEls = [
    document.getElementById('adminUserName'),
    document.getElementById('sidebarUserName')
  ];
  const avatarEls = [
    document.getElementById('adminAvatar'),
    document.getElementById('sidebarAvatar')
  ];

  // ------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------
  function setStat(key, value) {
    const el = statEls[key];
    if (el) {
      el.textContent = value;
      el.removeAttribute('title');
    }
  }

  function setStatSub(key, text) {
    const el = statSubEls[key];
    if (el) el.textContent = text;
  }

  function setStatError(key, label) {
    const el = statEls[key];
    const sub = statSubEls[key];
    if (el) {
      el.textContent = '–';
      el.title = label;
    }
    if (sub) {
      const message = document.createElement('span');
      message.textContent = 'Erreur · ';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'stat-retry';
      retry.textContent = 'Réessayer';
      retry.setAttribute('aria-label', 'Réessayer le chargement de ' + key);
      retry.addEventListener('click', () => {
        const query = statQueries[key];
        loadStatCount(query.table, key, query.filter);
      });
      sub.replaceChildren(message, retry);
    }
  }

  function setUserInfo(name) {
    const displayName = name || 'Administrateur';
    userNameEls.forEach(el => { if (el) el.textContent = displayName; });
    const initial = (displayName.charAt(0) || 'A').toUpperCase();
    avatarEls.forEach(el => { if (el) el.textContent = initial; });
  }

  function setCurrentDate() {
    if (!dateEl) return;
    const now = new Date();
    const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
    dateEl.textContent = now.toLocaleDateString('fr-FR', options);
  }

  function supabaseReady() {
    if (!window.supabaseReady || !window.supabase) {
      console.error('[Dashboard] Client Supabase non initialisé.');
      return false;
    }
    return true;
  }

  // ------------------------------------------------------------
  // Stat counts (independent queries, one failure does not block others)
  // ------------------------------------------------------------
  async function loadStatCount(table, key, filter) {
    if (!supabaseReady()) {
      setStatError(key, 'Client Supabase non initialisé');
      return;
    }
    try {
      let query = window.supabase.from(table).select('id', { count: 'exact', head: true });
      if (filter) query = query.eq(filter.column, filter.value);
      const { error, count } = await query;
      if (error) throw error;
      const value = count || 0;
      setStat(key, value);
      setStatSub(key, value === 0 ? 'Aucune donnée' : value + ' entrée' + (value > 1 ? 's' : ''));
    } catch (err) {
      console.error('[Dashboard] Error loading ' + key + ':', err);
      setStatError(key, err.message || 'Erreur de chargement');
    }
  }

  async function loadStats() {
    await Promise.allSettled([
      loadStatCount(statQueries.projects.table, 'projects'),
      loadStatCount(statQueries.certificates.table, 'certificates'),
      loadStatCount(statQueries.gallery.table, 'gallery'),
      loadStatCount(statQueries.messages.table, 'messages', statQueries.messages.filter)
    ]);
  }

  // ------------------------------------------------------------
  // Recent activity from multiple tables
  // ------------------------------------------------------------
  async function loadRecentActivity() {
    if (!contentEl) return;
    contentEl.setAttribute('aria-busy', 'true');
    contentEl.replaceChildren(createLoadingState());

    const sources = [
      { table: 'projects', field: 'title', type: 'project', label: 'Nouveau projet', icon: 'fa-cube', url: 'projects.html' },
      { table: 'certificates', field: 'title', type: 'certificate', label: 'Nouveau certificat', icon: 'fa-certificate', url: 'certifications.html' },
      { table: 'articles', field: 'title', type: 'article', label: 'Nouvel article', icon: 'fa-pen', url: 'articles.html' },
      { table: 'contact_messages', field: 'subject', type: 'message', label: 'Message non lu', icon: 'fa-envelope', url: 'messages.html', filter: { column: 'status', value: 'unread' } }
    ];

    const results = await Promise.allSettled(sources.map(async (source) => {
      if (!supabaseReady()) throw new Error('Client Supabase non initialisé.');
      let query = window.supabase
        .from(source.table)
        .select(source.field + ', created_at')
        .order('created_at', { ascending: false })
        .limit(5);
      if (source.filter) query = query.eq(source.filter.column, source.filter.value);
      const { data, error } = await query;
      if (error) throw error;
      return (data || []).map((row) => ({
        title: typeof row[source.field] === 'string' && row[source.field].trim()
          ? row[source.field].trim()
          : source.type === 'message' ? 'Nouveau message' : source.label.replace('Nouveau ', '') + ' sans titre',
        date: row.created_at,
        type: source.type,
        label: source.label,
        icon: source.icon,
        url: source.url
      }));
    }));

    const activities = [];
    const failures = [];
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        activities.push(...result.value);
      } else {
        console.error('[Dashboard] ' + sources[index].table + ' activity error:', result.reason);
        failures.push(sources[index].label);
      }
    });

    activities.sort((a, b) => {
      const dateA = a.date ? new Date(a.date).getTime() : NaN;
      const dateB = b.date ? new Date(b.date).getTime() : NaN;
      if (Number.isNaN(dateA) && Number.isNaN(dateB)) return 0;
      if (Number.isNaN(dateA)) return 1;
      if (Number.isNaN(dateB)) return -1;
      return dateB - dateA;
    });

    const content = document.createDocumentFragment();
    if (failures.length > 0) {
      content.appendChild(createActivityFeedback(
        failures.length === sources.length
          ? 'Impossible de charger les activités. Vérifiez la connexion puis réessayez.'
          : 'Certaines activités n’ont pas pu être chargées. Les résultats disponibles sont affichés.',
        true
      ));
    }

    if (activities.length === 0 && failures.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      const icon = document.createElement('i');
      icon.className = 'fa-solid fa-inbox';
      icon.setAttribute('aria-hidden', 'true');
      const message = document.createElement('p');
      message.textContent = 'Aucune activité récente.';
      empty.append(icon, message);
      content.appendChild(empty);
    } else {
      activities.slice(0, 10).forEach((activity) => {
        content.appendChild(createActivityItem(activity));
      });
    }

    contentEl.replaceChildren(content);
    contentEl.removeAttribute('aria-busy');
  }

  function createLoadingState() {
    const loading = document.createElement('div');
    loading.className = 'loading-state';
    const spinner = document.createElement('div');
    spinner.className = 'spinner';
    spinner.setAttribute('aria-hidden', 'true');
    const message = document.createElement('p');
    message.textContent = 'Chargement des activités récentes…';
    loading.append(spinner, message);
    return loading;
  }

  function createActivityFeedback(messageText, isError) {
    const feedback = document.createElement('div');
    feedback.className = 'activity-feedback' + (isError ? ' activity-feedback--error' : '');
    feedback.setAttribute('role', isError ? 'alert' : 'status');
    const message = document.createElement('span');
    message.textContent = messageText;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'activity-retry';
    retry.textContent = 'Réessayer';
    retry.addEventListener('click', loadRecentActivity);
    feedback.append(message, retry);
    return feedback;
  }

  function createActivityItem(activity) {
    const item = document.createElement('article');
    item.className = 'activity-item activity-item--' + activity.type;
    const iconWrap = document.createElement('div');
    iconWrap.className = 'activity-icon';
    iconWrap.setAttribute('aria-hidden', 'true');
    const icon = document.createElement('i');
    icon.className = 'fa-solid ' + activity.icon;
    iconWrap.appendChild(icon);

    const details = document.createElement('div');
    details.className = 'activity-content';
    const title = document.createElement('div');
    title.className = 'activity-title';
    title.textContent = activity.title;
    const meta = document.createElement('div');
    meta.className = 'activity-meta';
    meta.textContent = activity.label + ' · ' + formatDateSafe(activity.date);
    details.append(title, meta);

    const link = document.createElement('a');
    link.href = activity.url;
    link.className = 'activity-link';
    link.title = 'Voir dans ' + activity.label.toLowerCase();
    link.setAttribute('aria-label', 'Voir ' + activity.title + ' dans ' + activity.label.toLowerCase());
    const arrow = document.createElement('i');
    arrow.className = 'fa-solid fa-arrow-right';
    arrow.setAttribute('aria-hidden', 'true');
    link.appendChild(arrow);

    item.append(iconWrap, details, link);
    return item;
  }

  function formatDateSafe(dateValue) {
    if (!dateValue) return 'Date inconnue';
    const d = new Date(dateValue);
    if (isNaN(d.getTime())) return 'Date inconnue';
    return d.toLocaleDateString('fr-FR');
  }

  // ------------------------------------------------------------
  // Sidebar toggle (mobile) + collapse (desktop) + focus management
  // ------------------------------------------------------------
  function initSidebar() {
    const app = document.querySelector('.admin-app');
    const sidebar = document.getElementById('adminSidebar');
    const toggleBtn = document.getElementById('mobileMenuToggle');
    const collapseBtn = document.getElementById('sidebarCollapse');
    const closeBtn = document.getElementById('sidebarClose');
    const backdrop = document.getElementById('sidebarBackdrop');

    if (!sidebar || !toggleBtn) return;

    const mediaQuery = window.matchMedia('(max-width: 767px)');
    let returnFocusTo = null;
    let previousBodyOverflow = '';
    const focusableSelector = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const isMobile = () => mediaQuery.matches;

    function toggleCollapse() {
      if (isMobile()) return;
      const collapsed = sidebar.classList.toggle('admin-sidebar--collapsed');
      if (app) app.classList.toggle('admin-app--sidebar-collapsed', collapsed);
      if (collapseBtn) {
        collapseBtn.setAttribute('aria-expanded', String(!collapsed));
        collapseBtn.setAttribute('aria-label', collapsed ? 'Développer la navigation' : 'Réduire la navigation');
        const icon = collapseBtn.querySelector('i');
        if (icon) icon.className = 'fa-solid ' + (collapsed ? 'fa-chevron-right' : 'fa-chevron-left');
      }
      sidebar.querySelectorAll('.admin-nav__link').forEach((link) => {
        const label = link.querySelector('.admin-nav__label');
        if (label) {
          if (collapsed) {
            link.setAttribute('aria-label', label.textContent.trim());
            link.title = label.textContent.trim();
          } else {
            link.removeAttribute('aria-label');
            link.removeAttribute('title');
          }
        }
      });
      const logoutLink = sidebar.querySelector('.admin-sidebar__logout');
      if (logoutLink) {
        if (collapsed) {
          logoutLink.setAttribute('aria-label', 'Déconnexion');
          logoutLink.title = 'Déconnexion';
        } else {
          logoutLink.removeAttribute('aria-label');
          logoutLink.removeAttribute('title');
        }
      }
    }

    function setMobileOpen(open, restoreFocus) {
      sidebar.classList.toggle('admin-sidebar--open', open);
      if (backdrop) backdrop.classList.toggle('sidebar-backdrop--visible', open);
      if (backdrop) backdrop.setAttribute('aria-hidden', String(!open));
      toggleBtn.setAttribute('aria-expanded', String(open));
      toggleBtn.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
      const menuIcon = toggleBtn.querySelector('i');
      if (menuIcon) menuIcon.className = 'fa-solid ' + (open ? 'fa-xmark' : 'fa-bars');
      sidebar.setAttribute('aria-hidden', String(!open));
      sidebar.inert = !open;
      if (open) {
        returnFocusTo = document.activeElement;
        previousBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const firstItem = sidebar.querySelector(focusableSelector);
        if (firstItem) firstItem.focus();
      } else {
        document.body.style.overflow = previousBodyOverflow;
        if (restoreFocus && returnFocusTo && typeof returnFocusTo.focus === 'function') {
          returnFocusTo.focus();
        }
        returnFocusTo = null;
      }
    }

    function syncViewport() {
      if (isMobile()) {
        sidebar.classList.remove('admin-sidebar--collapsed');
        if (app) app.classList.remove('admin-app--sidebar-collapsed');
        sidebar.setAttribute('aria-hidden', 'true');
        sidebar.inert = true;
        toggleBtn.setAttribute('aria-expanded', 'false');
        toggleBtn.setAttribute('aria-label', 'Ouvrir le menu');
        const menuIcon = toggleBtn.querySelector('i');
        if (menuIcon) menuIcon.className = 'fa-solid fa-bars';
        if (backdrop) backdrop.classList.remove('sidebar-backdrop--visible');
        if (backdrop) backdrop.setAttribute('aria-hidden', 'true');
      } else {
        sidebar.classList.remove('admin-sidebar--open');
        sidebar.setAttribute('aria-hidden', 'false');
        sidebar.inert = false;
        toggleBtn.setAttribute('aria-expanded', 'false');
        toggleBtn.setAttribute('aria-label', 'Ouvrir le menu');
        const menuIcon = toggleBtn.querySelector('i');
        if (menuIcon) menuIcon.className = 'fa-solid fa-bars';
        document.body.style.overflow = previousBodyOverflow;
        returnFocusTo = null;
        previousBodyOverflow = '';
        if (backdrop) {
          backdrop.classList.remove('sidebar-backdrop--visible');
          backdrop.setAttribute('aria-hidden', 'true');
        }
      }
    }

    toggleBtn.addEventListener('click', () => {
      if (!isMobile()) return;
      setMobileOpen(!sidebar.classList.contains('admin-sidebar--open'), true);
    });

    if (collapseBtn) {
      collapseBtn.addEventListener('click', toggleCollapse);
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', () => setMobileOpen(false, true));
    }

    if (backdrop) {
      backdrop.addEventListener('click', () => setMobileOpen(false, true));
    }

    document.addEventListener('keydown', (e) => {
      if (!isMobile() || !sidebar.classList.contains('admin-sidebar--open')) return;
      if (e.key === 'Escape') {
        setMobileOpen(false, true);
      } else if (e.key === 'Tab') {
        const focusable = Array.from(sidebar.querySelectorAll(focusableSelector));
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && (document.activeElement === first || !sidebar.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !sidebar.contains(document.activeElement))) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    sidebar.querySelectorAll('.admin-nav__link, .admin-sidebar__logout').forEach((link) => {
      link.addEventListener('click', () => {
        if (isMobile()) setMobileOpen(false, false);
      });
    });

    if (mediaQuery.addEventListener) mediaQuery.addEventListener('change', syncViewport);
    else mediaQuery.addListener(syncViewport);
    syncViewport();
  }

  // ------------------------------------------------------------
  // Init
  // ------------------------------------------------------------
  async function init() {
    setCurrentDate();
    initSidebar();

    // Try to get session for user info (non-blocking)
    if (window.supabaseReady && window.supabase && window.supabase.auth) {
      try {
        const { data: { session } } = await window.supabase.auth.getSession();
        if (session && session.user) {
          setUserInfo(session.user.user_metadata?.full_name || session.user.email || 'Administrateur');
        }
      } catch (e) {
        console.error('[Dashboard] Session fetch error:', e);
      }
    }

    await loadStats();
    await loadRecentActivity();
  }

  init();
})();
