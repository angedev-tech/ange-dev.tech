(function () {
  'use strict';

  const config = window.ADMIN_CONFIG || {};
  const supabaseLibrary = window.supabase;
  const projectGrid = document.querySelector('.portfolio__grid');
  const certificateGrid = document.querySelector('.certification-grid');
  const galleryGrid = document.querySelector('[data-gallery-grid]');
  const skillsStack = document.querySelector('.stack');
  const servicesGrid = document.querySelector('.services__grid');
  const needsProjects = Boolean(projectGrid || document.querySelector('[data-showcase="projects"]'));
  const needsCertificates = Boolean(certificateGrid || document.querySelector('[data-showcase="certificates"]'));
  const needsGallery = Boolean(galleryGrid);
  const needsServices = Boolean(servicesGrid);
  const needsSkills = Boolean(skillsStack);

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
      if (table === 'projects') {
        normalized.project_url = safeHttpUrl(
          row.project_url,
          'projects.project_url'
        );
      }
      if (table === 'gallery') {
        normalized.video_url = safeHttpUrl(
          row.video_url,
          'gallery.video_url'
        );
      }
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

  async function loadVisibleServices() {
    try {
      const { data, error } = await supabase
        .from('services')
        .select('title,description,icon,visible,display_order,created_at')
        .eq('visible', true)
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: true });

      if (error) throw error;
      return Array.isArray(data) ? data : [];
    } catch (error) {
      console.warn(
        '[Public content] Lecture des services impossible; le contenu HTML existant est conservé.',
        error
      );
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

  function normalizeProjectIdentity(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  }

  function renderProjects(rows) {
    if (!projectGrid || !rows.length) return;

    const existingCards = Array.from(
      projectGrid.querySelectorAll('.project-card')
    );

    const replacements = new Map();
    const unmatchedStaticCards = new Set(existingCards);
    const additionalCards = [];

    rows.forEach((project) => {
      const card = document.createElement('article');
      card.className = 'project-card';

      const category = String(project.category || '').trim().toLowerCase();
      card.dataset.projectCategory =
        category === 'portfolio' ? 'portfolio' : 'application';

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

      if (project.project_url) {
        const status = document.createElement('span');
        status.className = 'project-card__status';

        const statusIcon = document.createElement('i');
        statusIcon.className = 'fa-solid fa-arrow-up-right-from-square';
        statusIcon.setAttribute('aria-hidden', 'true');

        status.append(statusIcon, document.createTextNode(' En ligne'));
        media.appendChild(status);
      } else if (project.featured) {
        media.appendChild(
          createTextElement('span', 'project-card__status', 'À la une')
        );
      }

      const body = document.createElement('div');
      body.className = 'project-card__body';

      body.appendChild(
        createTextElement(
          'h3',
          'project-card__title',
          project.title || 'Projet'
        )
      );

      if (project.description) {
        body.appendChild(
          createTextElement(
            'p',
            'project-card__desc',
            project.description
          )
        );
      }

      const technologies = Array.isArray(project.technologies)
        ? project.technologies.filter(
            (technology) =>
              typeof technology === 'string' && technology.trim()
          )
        : [];

      if (technologies.length) {
        const tags = document.createElement('div');
        tags.className = 'project-card__tags';

        technologies.forEach((technology) => {
          tags.appendChild(
            createTextElement('span', 'tag', technology.trim())
          );
        });

        body.appendChild(tags);
      }

      const actions = document.createElement('div');
      actions.className = 'project-card__actions';

      const isYouthConnect =
        normalizeProjectIdentity(project.slug) === 'youthconnect' ||
        normalizeProjectIdentity(project.title) === 'youthconnect';

      if (isYouthConnect) {
        const preview = createTextElement(
          'a',
          'btn btn--outline btn--sm',
          'Aperçu'
        );

        preview.href = '#yc-detail-modal';

        preview.addEventListener('click', (event) => {
          if (typeof window.ycOpen === 'function') {
            window.ycOpen(event);
          } else {
            event.preventDefault();
          }
        });

        actions.appendChild(preview);
      }

      const projectLink = createPublicLink(
        'Voir le projet',
        project.project_url,
        'btn btn--primary btn--sm'
      );

      if (projectLink) {
        actions.appendChild(projectLink);
      }

      if (actions.children.length) {
        body.appendChild(actions);
      }

      card.append(media, body);

      const projectIdentity = normalizeProjectIdentity(project.title);

      const matchingStaticCard = Array.from(unmatchedStaticCards).find(
        (staticCard) => {
          const staticTitle = staticCard.querySelector(
            '.project-card__title'
          );

          return (
            normalizeProjectIdentity(staticTitle?.textContent) ===
            projectIdentity
          );
        }
      );

      if (matchingStaticCard) {
        replacements.set(matchingStaticCard, card);
        unmatchedStaticCards.delete(matchingStaticCard);
      } else {
        additionalCards.push(card);
      }
    });

    const mergedCards = existingCards.map(
      (staticCard) => replacements.get(staticCard) || staticCard
    );

    mergedCards.push(...additionalCards);

    projectGrid.replaceChildren(...mergedCards);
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

    const typeLabels = {
      diplome: 'Diplôme',
      attestation: 'Attestation'
    };

    const cards = rows.map((certificate) => {
      const card = document.createElement('article');
      card.className = 'service-card certification-card';

      const type = String(certificate.certificate_type || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

      const typeKey = Object.prototype.hasOwnProperty.call(
        typeLabels,
        type
      ) ? type : 'autre';

      card.dataset.certificateType = typeKey;

      const badge = createTextElement(
        'span',
        'certification-badge' +
          (typeKey !== 'autre' ? ' certification-badge--' + typeKey : ''),
        typeLabels[typeKey] || 'Certification'
      );

      card.appendChild(badge);

      if (certificate.image_url) {
        const imageWrap = document.createElement('div');
        imageWrap.className = 'service-card__image-wrap';

        if (isPdfUrl(certificate.image_url)) {
          const documentLink = createPublicLink(
            'Consulter le document PDF',
            certificate.image_url,
            'certification-card__trigger certification-document-link'
          );

          if (documentLink) {
            const icon = document.createElement('i');
            icon.className = 'fa-regular fa-file-pdf';
            icon.setAttribute('aria-hidden', 'true');
            documentLink.prepend(icon);
            imageWrap.appendChild(documentLink);
          }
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

      card.appendChild(
        createTextElement(
          'h3',
          'service-card__title',
          certificate.title || 'Certification'
        )
      );

      const metadata = [
        certificate.issuing_organization,
        formatDate(certificate.issue_date)
      ].filter(Boolean).join(' · ');

      if (metadata) {
        card.appendChild(
          createTextElement('p', 'service-card__desc', metadata)
        );
      }

      if (certificate.description) {
        card.appendChild(
          createTextElement(
            'p',
            'service-card__desc',
            certificate.description
          )
        );
      }

      if (certificate.credential_id) {
        card.appendChild(
          createTextElement(
            'p',
            'service-card__desc',
            'Identifiant : ' + certificate.credential_id
          )
        );
      }

      const verificationLink = createPublicLink(
        'Vérifier le justificatif',
        certificate.credential_url,
        'btn btn--outline btn--sm'
      );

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
      button.hidden = false;

      const isAll = button.dataset.certificateFilter === 'all';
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

  function normalizeGalleryIdentity(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  }

  function createGalleryCard(item) {
    const category = typeof item.category === 'string' && item.category.trim()
      ? item.category.trim()
      : 'uncategorized';

    const title = item.title || 'Photo';
    const mediaType = item.media_type === 'video' ? 'video' : 'image';

    const card = document.createElement('article');
    card.className = 'gallery-card';

    if (mediaType === 'video') {
      card.classList.add('gallery-card--video');

      if (item.video_url) {
        let extension = '';

        try {
          extension = new URL(
            item.video_url,
            window.location.href
          ).pathname.split('.').pop().toLowerCase();
        } catch (error) {
          console.warn('[Public content] URL vidéo invalide.', error);
        }

        if (['mp4', 'webm', 'ogg'].includes(extension)) {
          const video = document.createElement('video');
          video.controls = true;
          video.preload = 'metadata';
          video.playsInline = true;
          video.setAttribute('aria-label', title);

          if (item.image_url) {
            video.poster = item.image_url;
          }

          const source = document.createElement('source');
          source.src = item.video_url;

          const mimeTypes = {
            mp4: 'video/mp4',
            webm: 'video/webm',
            ogg: 'video/ogg'
          };

          source.type = mimeTypes[extension];
          video.appendChild(source);
          card.appendChild(video);
        } else {
          const link = createPublicLink(
            'Voir la vidéo',
            item.video_url,
            'btn btn--outline btn--sm'
          );

          if (link) card.appendChild(link);
        }
      }
    } else {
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
          console.warn(
            '[Public content] Image indisponible dans gallery.'
          );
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

      card.appendChild(button);
    }

    card.dataset.galleryCategory = category;

    const caption = document.createElement('div');
    caption.className = 'gallery-card__caption';

    caption.append(
      createTextElement('span', '', categoryLabel(category)),
      createTextElement('h3', '', title)
    );

    card.appendChild(caption);

    return card;
  }

  function renderGallery(rows) {
    if (!galleryGrid || !rows.length) return;

    const existingCards = Array.from(
      galleryGrid.querySelectorAll('.gallery-card')
    );

    const unmatchedStaticCards = new Set(existingCards);
    const replacements = new Map();
    const additionalCards = [];

    rows.forEach((item) => {
      const dynamicCard = createGalleryCard(item);
      const identity = normalizeGalleryIdentity(item.title);

      const matchingCard = Array.from(unmatchedStaticCards).find(
        (staticCard) => {
          const heading = staticCard.querySelector(
            '.gallery-card__caption h3'
          );

          return normalizeGalleryIdentity(heading?.textContent) === identity;
        }
      );

      if (matchingCard) {
        if (matchingCard.classList.contains('gallery-card--featured')) {
          dynamicCard.classList.add('gallery-card--featured');
        }

        replacements.set(matchingCard, dynamicCard);
        unmatchedStaticCards.delete(matchingCard);
      } else {
        additionalCards.push(dynamicCard);
      }
    });

    const cards = existingCards.map(
      (staticCard) => replacements.get(staticCard) || staticCard
    );

    cards.push(...additionalCards);

    galleryGrid.replaceChildren(...cards);

    const filterGroup = document.querySelector('.gallery-filters');
    if (filterGroup) {
      const categories = new Set(
        cards.map((card) => card.dataset.galleryCategory || 'uncategorized')
      );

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

  function renderServices(rows) {
    if (!servicesGrid || !rows || !rows.length) return;

    const cards = rows.map((service) => {
      const card = document.createElement('article');
      card.className = 'service-card';

      const iconWrap = document.createElement('div');
      iconWrap.className = 'service-card__icon';

      const iconValue = String(service.icon || 'fa-solid fa-code').trim();

      const isImageIcon =
        /\.(png|jpe?g|webp|svg)(\?.*)?$/i.test(iconValue) &&
        (/^https?:\/\//i.test(iconValue) ||
         /^(\.\.\/|\.\/|\/)/.test(iconValue));

      if (isImageIcon) {
        const iconImage = document.createElement('img');
        iconImage.src = iconValue;
        iconImage.alt = '';
        iconImage.loading = 'lazy';
        iconImage.decoding = 'async';
        iconWrap.appendChild(iconImage);
      } else {
        const icon = document.createElement('i');
        const validClasses = iconValue
          .split(/\s+/)
          .every((part) => /^[a-zA-Z0-9_-]+$/.test(part));

        icon.className = validClasses ? iconValue : 'fa-solid fa-code';
        icon.setAttribute('aria-hidden', 'true');
        iconWrap.appendChild(icon);
      }

      card.append(
        iconWrap,
        createTextElement('h3', 'service-card__title', service.title || 'Service')
      );

      if (service.description) {
        card.appendChild(
          createTextElement('p', 'service-card__desc', service.description)
        );
      }

      const link = createTextElement('a', 'service-card__cta', 'Demander un devis ');
      link.href = 'demander-projet.html';

      const arrow = document.createElement('i');
      arrow.className = 'fa-solid fa-arrow-right';
      arrow.setAttribute('aria-hidden', 'true');
      link.appendChild(arrow);

      card.appendChild(link);
      return card;
    });

    servicesGrid.replaceChildren(...cards);
  }

    function normalizeSkillName(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '');
  }

  function skillCategoryKey(value) {
    const key = normalizeSkillName(value);

    if (key.includes('frontend')) return 'frontend';
    if (key.includes('uiux') || key.includes('design')) return 'design';
    if (key.includes('outils') || key.includes('workflow') || key.includes('tools')) return 'tools';
    if (key.includes('backend') || key.includes('donnees') || key.includes('data')) return 'backend';

    return key || 'autres';
  }

  function renderSkills(rows) {
    if (!skillsStack || !Array.isArray(rows) || !rows.length) return;

    const staticItems = new Map();

    skillsStack.querySelectorAll('.stack__list .tech').forEach((item) => {
      const name = item.querySelector('.tech__name');
      const key = normalizeSkillName(name && name.textContent);

      if (key && !staticItems.has(key)) {
        staticItems.set(key, item);
      }
    });

    const panels = new Map();

    skillsStack.querySelectorAll(':scope > .stack__panel').forEach((panel) => {
      const heading = panel.querySelector('.stack__title');
      const list = panel.querySelector('.stack__list');
      if (!heading || !list) return;

      const cleanHeading = heading.cloneNode(true);
      cleanHeading.querySelectorAll('i, .badge').forEach((element) => element.remove());

      panels.set(skillCategoryKey(cleanHeading.textContent), {
        panel,
        list
      });
    });

    const iconByCategory = {
      frontend: 'fa-solid fa-code',
      design: 'fa-solid fa-pen-ruler',
      tools: 'fa-solid fa-screwdriver-wrench',
      backend: 'fa-solid fa-server'
    };

    const grouped = new Map();

    rows.forEach((skill) => {
      const key = skillCategoryKey(skill.category);

      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(skill);
    });

    function createPanel(category, key) {
      const panel = document.createElement('article');
      panel.className = 'stack__panel';

      const heading = document.createElement('h3');
      heading.className = 'stack__title';

      const icon = document.createElement('i');
      icon.className = iconByCategory[key] || 'fa-solid fa-layer-group';
      icon.setAttribute('aria-hidden', 'true');

      heading.append(icon, document.createTextNode(' ' + category));

      const list = document.createElement('ul');
      list.className = 'stack__list';

      panel.append(heading, list);
      skillsStack.appendChild(panel);

      return { panel, list };
    }

    grouped.forEach((group, key) => {
      const category = String(group[0].category || 'Autres').trim();
      let target = panels.get(key);

      if (!target) {
        target = createPanel(category, key);
        panels.set(key, target);
      }

      const cards = group.map((skill) => {
        const name = String(skill.name || 'Compétence').trim();
        const normalizedName = normalizeSkillName(name);
        const existing = staticItems.get(normalizedName);

        const item = existing
          ? existing.cloneNode(true)
          : document.createElement('li');

        item.classList.add('tech');

        const percentage = Number(skill.proficiency);
        const safePercentage = Number.isFinite(percentage)
          ? Math.min(100, Math.max(0, percentage))
          : 0;

        const level = safePercentage === 0
          ? 0
          : Math.ceil(safePercentage / 25);

        const label = String(
          skill.proficiency_label ||
          (level === 0 ? 'À venir' :
            level === 1 ? 'Notions' :
              level === 2 ? 'Intermédiaire' :
                level === 3 ? 'Avancé' : 'Expert')
        ).trim();

        const learning = level <= 1 ||
          /notions|en cours|venir|debutant/i.test(normalizeSkillName(label));

        item.classList.toggle('tech--learning', learning);
        item.dataset.level = String(level);

        let icon = item.querySelector('i');

        if (!icon) {
          icon = document.createElement('i');
          icon.className = iconByCategory[key] || 'fa-solid fa-code';
          icon.setAttribute('aria-hidden', 'true');
          item.prepend(icon);
        }

        let nameElement = item.querySelector('.tech__name');

        if (!nameElement) {
          nameElement = document.createElement('span');
          nameElement.className = 'tech__name';
          item.appendChild(nameElement);
        }

        nameElement.textContent = name;

        let levelElement = item.querySelector('.tech__level');

        if (!levelElement) {
          levelElement = document.createElement('span');
          levelElement.className = 'tech__level';
          item.appendChild(levelElement);
        }

        levelElement.setAttribute('role', 'img');
        levelElement.setAttribute('aria-label', 'Niveau ' + label);
        return item;
      });

      target.list.replaceChildren(...cards);
    });
  }
  const requests = [];
  if (needsProjects) {
    requests.push(loadPublished(
      'projects',
      'title,description,slug,category,project_url,technologies,published,featured,display_order,image_url,created_at'
    ).then((rows) => ['projects', rows]));
  }
  if (needsCertificates) {
    requests.push(loadPublished(
      'certificates',
      'title,certificate_type,description,issuing_organization,issue_date,credential_id,credential_url,published,display_order,image_url,created_at'
    ).then((rows) => ['certificates', rows]));
  }
  if (needsGallery) {
    requests.push(loadPublished(
      'gallery',
      'title,category,media_type,video_url,image_url,published,display_order,created_at'
    ).then((rows) => ['gallery', rows]));
  }
  if (needsServices) {
    requests.push(loadVisibleServices().then((rows) => ['services', rows]));
  }
  if (needsSkills) {
    requests.push(
      loadPublished(
        'skills',
        'name,category,proficiency,proficiency_label,published,display_order,created_at'
      ).then((rows) => ['skills', rows])
    );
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
      if (Array.isArray(data.services)) renderServices(data.services);
      if (Array.isArray(data.skills)) renderSkills(data.skills);
      return data;
    })
    .catch((error) => {
      console.error('[Public content] Mise à jour dynamique impossible; le contenu HTML existant est conservé.', error);
      return null;
    });
})();
