(function () {
  'use strict';

  const config = window.ADMIN_CONFIG || {};
  const supabaseLibrary = window.supabase;
  const projectGrid = document.querySelector('.portfolio__grid');
  const certificateGrid = document.querySelector('.certification-grid');
  const galleryGrid = document.querySelector('[data-gallery-grid]');
  const needsProjects = Boolean(projectGrid || document.querySelector('[data-showcase="projects"]'));
  const needsCertificates = Boolean(certificateGrid || document.querySelector('[data-showcase="certificates"]'));
  const needsGallery = Boolean(galleryGrid);

  function unavailable(error) {
    console.warn('[Public content] Supabase indisponible; le contenu HTML existant est conservé.', error);
    window.publicContentReady = Promise.resolve(null);
  }

  if (!config.supabaseUrl || !config.supabaseAnonKey ||
      !supabaseLibrary || typeof supabaseLibrary.createClient !== 'function') {
    unavailable(new Error('Configuration publique ou bibliothèque Supabase absente.'));
    return;
  }

  let supabase;
  try {
    supabase = supabaseLibrary.createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });
  } catch (error) {
    unavailable(error);
    return;
  }

  function safeHttpUrl(value, field) {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      const url = new URL(value, window.location.href);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Protocole non autorisé.');
      return url.href;
    } catch (error) {
      console.warn('[Public content] URL ignorée pour le champ ' + field + '.', error);
      return null;
    }
  }

  function normalizeRows(rows, table) {
    return rows.map((row) => {
      const normalized = Object.assign({}, row, {
        image_url: safeHttpUrl(row.image_url, table + '.image_url')
      });
      if (table === 'certificates') {
        normalized.credential_url = safeHttpUrl(row.credential_url, 'certificates.credential_url');
      }
      return normalized;
    });
  }

  async function loadPublished(table, columns) {
    try {
      const { data, error } = await supabase
        .from(table)
        .select(columns)
        .eq('published', true)
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: true });
      if (error) throw error;
      return normalizeRows(Array.isArray(data) ? data : [], table);
    } catch (error) {
      console.warn('[Public content] Lecture de ' + table + ' impossible; le contenu HTML existant est conservé.', error);
      return null;
    }
  }

  function createTextElement(tagName, className, value) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    element.textContent = value == null ? '' : String(value);
    return element;
  }

  function formatDate(value) {
    if (typeof value !== 'string' || !value) return '';
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!dateOnly) return value;
    const date = new Date(Date.UTC(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3])));
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC'
    }).format(date);
  }

  function addImageErrorFallback(image, table) {
    image.addEventListener('error', () => {
      image.hidden = true;
      console.warn('[Public content] Image indisponible dans ' + table + '.');
    }, { once: true });
  }

  function createPublicLink(label, url, className) {
    if (!url) return null;
    const link = createTextElement('a', className, label);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }

  function renderProjects(rows) {
    if (!projectGrid || !rows.length) return;
    const cards = rows.map((project) => {
      const card = document.createElement('article');
      card.className = 'project-card';
      card.dataset.projectCategory = 'all';

      const media = document.createElement('div');
      media.className = 'project-card__img';
      media.style.setProperty('--proj-color', '#0f172a');
      if (project.image_url) {
        const image = document.createElement('img');
        image.src = project.image_url;
        image.alt = project.title || 'Image du projet';
        image.loading = 'lazy';
        image.decoding = 'async';
        addImageErrorFallback(image, 'projects');
        media.appendChild(image);
      }
      if (project.featured) {
        media.appendChild(createTextElement('span', 'project-card__status', 'À la une'));
      }

      const body = document.createElement('div');
      body.className = 'project-card__body';
      body.appendChild(createTextElement('h3', 'project-card__title', project.title || 'Projet'));
      if (project.description) {
        body.appendChild(createTextElement('p', 'project-card__desc', project.description));
      }
      card.append(media, body);
      return card;
    });

    projectGrid.replaceChildren(...cards);
    document.querySelectorAll('[data-project-filter]').forEach((button) => {
      const isAll = button.dataset.projectFilter === 'all';
      button.hidden = !isAll;
      button.classList.toggle('is-active', isAll);
      button.setAttribute('aria-pressed', String(isAll));
    });
  }

  function isPdfUrl(value) {
    try {
      return new URL(value).pathname.toLowerCase().endsWith('.pdf');
    } catch (error) {
      return false;
    }
  }

  function renderCertificates(rows) {
    if (!certificateGrid || !rows.length) return;
    const cards = rows.map((certificate) => {
      const card = document.createElement('article');
      card.className = 'service-card certification-card';

      card.appendChild(createTextElement('span', 'certification-badge', 'Certification'));

      if (certificate.image_url) {
        const imageWrap = document.createElement('div');
        imageWrap.className = 'service-card__image-wrap';
        if (isPdfUrl(certificate.image_url)) {
          const documentLink = createPublicLink('Consulter le document PDF', certificate.image_url, 'certification-card__trigger certification-document-link');
          const icon = document.createElement('i');
          icon.className = 'fa-regular fa-file-pdf';
          icon.setAttribute('aria-hidden', 'true');
          documentLink.prepend(icon);
          imageWrap.appendChild(documentLink);
        } else {
          const trigger = document.createElement('div');
          trigger.className = 'certification-card__trigger';
          const image = document.createElement('img');
          image.src = certificate.image_url;
          image.alt = certificate.title || 'Image de certification';
          image.loading = 'lazy';
          image.decoding = 'async';
          addImageErrorFallback(image, 'certificates');
          trigger.appendChild(image);
          imageWrap.appendChild(trigger);
        }
        card.appendChild(imageWrap);
      }

      card.appendChild(createTextElement('h3', 'service-card__title', certificate.title || 'Certification'));
      const metadata = [certificate.issuing_organization, formatDate(certificate.issue_date)]
        .filter(Boolean)
        .join(' · ');
      if (metadata) card.appendChild(createTextElement('p', 'service-card__desc', metadata));
      if (certificate.credential_id) {
        card.appendChild(createTextElement('p', 'service-card__desc', 'Identifiant : ' + certificate.credential_id));
      }

      const verificationLink = createPublicLink('Vérifier le justificatif', certificate.credential_url, 'btn btn--outline btn--sm');
      if (verificationLink) {
        const actions = document.createElement('div');
        actions.className = 'project-card__actions';
        actions.appendChild(verificationLink);
        card.appendChild(actions);
      }
      return card;
    });

    certificateGrid.replaceChildren(...cards);
    document.querySelectorAll('[data-certificate-filter]').forEach((button) => {
      const isAll = button.dataset.certificateFilter === 'all';
      button.hidden = !isAll;
      button.classList.toggle('is-active', isAll);
      button.setAttribute('aria-pressed', String(isAll));
    });
  }

  function categoryLabel(category) {
    const labels = {
      events: 'Événements',
      community: 'Communauté',
      portraits: 'Portraits',
      uncategorized: 'Sans catégorie'
    };
    return labels[category.toLowerCase()] || category;
  }

  function createGalleryCard(item) {
    const category = typeof item.category === 'string' && item.category.trim()
      ? item.category.trim()
      : 'uncategorized';
    const title = item.title || 'Photo';
    const card = document.createElement('article');
    card.className = 'gallery-card';
    card.dataset.galleryCategory = category;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gallery-card__open';

    if (item.image_url) {
      button.dataset.galleryImage = item.image_url;
      button.dataset.galleryAlt = title;
      button.setAttribute('aria-label', 'Agrandir : ' + title);
      const image = document.createElement('img');
      image.src = item.image_url;
      image.alt = title;
      image.loading = 'lazy';
      image.decoding = 'async';
      image.addEventListener('error', () => {
        image.hidden = true;
        button.disabled = true;
        button.removeAttribute('data-gallery-image');
        console.warn('[Public content] Image indisponible dans gallery.');
      }, { once: true });
      button.appendChild(image);
      const expand = document.createElement('span');
      expand.className = 'gallery-card__expand';
      expand.setAttribute('aria-hidden', 'true');
      const icon = document.createElement('i');
      icon.className = 'fa-solid fa-arrow-up-right-from-square';
      expand.appendChild(icon);
      button.appendChild(expand);
    } else {
      button.disabled = true;
      button.setAttribute('aria-label', title);
    }

    const caption = document.createElement('div');
    caption.className = 'gallery-card__caption';
    caption.append(
      createTextElement('span', '', categoryLabel(category)),
      createTextElement('h3', '', title)
    );
    card.append(button, caption);
    return card;
  }

  function renderGallery(rows) {
    if (!galleryGrid || !rows.length) return;
    const videoCard = galleryGrid.querySelector('.gallery-card--video');
    const cards = rows.map(createGalleryCard);
    if (videoCard) cards.push(videoCard.cloneNode(true));
    galleryGrid.replaceChildren(...cards);

    const filterGroup = document.querySelector('.gallery-filters');
    if (filterGroup) {
      const categories = new Set(rows.map((item) => (
        typeof item.category === 'string' && item.category.trim()
          ? item.category.trim()
          : 'uncategorized'
      )));
      if (videoCard) categories.add(videoCard.dataset.galleryCategory || 'events');

      const allButton = document.createElement('button');
      allButton.type = 'button';
      allButton.className = 'gallery-filter is-active';
      allButton.dataset.galleryFilter = 'all';
      allButton.setAttribute('aria-pressed', 'true');
      allButton.textContent = 'Tout voir';
      const filters = [allButton];
      categories.forEach((category) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'gallery-filter';
        button.dataset.galleryFilter = category;
        button.setAttribute('aria-pressed', 'false');
        button.textContent = categoryLabel(category);
        filters.push(button);
      });
      filterGroup.replaceChildren(...filters);
    }

    window.dispatchEvent(new CustomEvent('public-gallery-updated'));
  }

  const requests = [];
  if (needsProjects) {
    requests.push(loadPublished(
      'projects',
      'title,description,slug,published,featured,display_order,image_url,created_at'
    ).then((rows) => ['projects', rows]));
  }
  if (needsCertificates) {
    requests.push(loadPublished(
      'certificates',
      'title,issuing_organization,issue_date,credential_id,credential_url,published,display_order,image_url,created_at'
    ).then((rows) => ['certificates', rows]));
  }
  if (needsGallery) {
    requests.push(loadPublished(
      'gallery',
      'title,category,image_url,published,display_order,created_at'
    ).then((rows) => ['gallery', rows]));
  }

  window.publicContentReady = Promise.all(requests)
    .then((entries) => {
      const data = {};
      entries.forEach(([table, rows]) => {
        data[table] = rows;
      });
      window.publicContentData = data;
      if (Array.isArray(data.projects)) renderProjects(data.projects);
      if (Array.isArray(data.certificates)) renderCertificates(data.certificates);
      if (Array.isArray(data.gallery)) renderGallery(data.gallery);
      return data;
    })
    .catch((error) => {
      console.error('[Public content] Mise à jour dynamique impossible; le contenu HTML existant est conservé.', error);
      return null;
    });
})();
