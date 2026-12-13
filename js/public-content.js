(function () {
  'use strict';

  const config = window.ADMIN_CONFIG || {};
  const supabaseLibrary = window.supabase;
  const projectGrid = document.querySelector('.portfolio__grid');
  const certificateGrid = document.querySelector('.certification-grid');
  const galleryGrid = document.querySelector('[data-gallery-grid]');
  const skillsStack = document.querySelector('.stack');
  const technologyMarquee = document.querySelector('[data-tech-marquee]');
  const servicesGrid = document.querySelector('.services__grid');
  const needsProjects = Boolean(projectGrid || document.querySelector('[data-showcase="projects"]'));
  const needsCertificates = Boolean(certificateGrid || document.querySelector('[data-showcase="certificates"]'));
  const needsGallery = Boolean(galleryGrid);
  const needsServices = Boolean(servicesGrid);
  const needsSkills = Boolean(skillsStack || technologyMarquee);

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
      if (error && table === 'skills' && error.code === '42703' &&
          columns.split(',').some((column) => column.trim() === 'image_url') &&
          String(error.message || '').includes('image_url')) {
        console.warn(
          '[Public content] La colonne skills.image_url est absente; appliquez la migration 006_skill_icons.sql. Les compétences seront chargées sans icônes distantes.'
        );
        const fallbackColumns = columns
          .split(',')
          .filter((column) => column.trim() !== 'image_url')
          .join(',');
        const fallbackResult = await supabase
          .from(table)
          .select(fallbackColumns)
          .eq('published', true)
          .order('display_order', { ascending: true })
          .order('created_at', { ascending: true });
        if (fallbackResult.error) throw fallbackResult.error;
        return normalizeRows(Array.isArray(fallbackResult.data) ? fallbackResult.data : [], table);
      }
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

  function addImageErrorFallback(image, table, fallbackSrc) {
    let fallbackTried = false;
    image.addEventListener('error', () => {
      if (fallbackSrc && !fallbackTried) {
        fallbackTried = true;
        image.src = fallbackSrc;
        return;
      }
      image.hidden = true;
      console.warn('[Public content] Image indisponible dans ' + table + '.');
    });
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
      const projectIdentity = normalizeProjectIdentity(project.title);
      const matchingStaticCard = Array.from(unmatchedStaticCards).find(
        (staticCard) => {
          const staticIdentity = normalizeProjectIdentity(
            staticCard.querySelector('.project-card__title')?.textContent
          );
          return staticIdentity === projectIdentity ||
            (projectIdentity.includes('portfolio') && staticIdentity.includes('portfolio')) ||
            (projectIdentity.includes('youthconnect') && staticIdentity.includes('youthconnect'));
        }
      );
      const fallbackImage = matchingStaticCard?.querySelector('.project-card__img img') || null;
      const fallbackSrc = fallbackImage?.getAttribute('src') || null;
      const remoteImage = project.image_url || null;
      const card = document.createElement('article');
      card.className = 'project-card';

      const category = String(project.category || '').trim().toLowerCase();
      card.dataset.projectCategory =
        category === 'portfolio' ? 'portfolio' : 'application';

      const media = document.createElement('div');
      media.className = 'project-card__img';
      media.style.setProperty('--proj-color', '#0f172a');

      if (remoteImage || fallbackSrc) {
        const image = document.createElement('img');
        image.src = remoteImage || fallbackSrc;
        image.alt = fallbackImage?.alt || project.title || 'Image du projet';
        image.loading = 'lazy';
        image.decoding = 'async';
        addImageErrorFallback(image, 'projects', remoteImage && fallbackSrc !== remoteImage ? fallbackSrc : null);
        media.appendChild(image);
      } else {
        const placeholder = document.createElement('div');
        placeholder.className = 'project-card__placeholder';
        placeholder.setAttribute('aria-label', 'Aperçu du projet indisponible');
        const placeholderIcon = document.createElement('i');
        placeholderIcon.className = 'fa-regular fa-image';
        placeholderIcon.setAttribute('aria-hidden', 'true');
        placeholder.append(placeholderIcon, document.createTextNode(' Aperçu bientôt disponible'));
        media.appendChild(placeholder);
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

      const details = document.createElement('details');
      details.className = 'project-details';
      const summary = createTextElement('summary', '', 'Voir les détails du projet');
      details.appendChild(summary);
      const detailsContent = document.createElement('div');
      detailsContent.className = 'project-details__content';

      if (project.description) {
        detailsContent.appendChild(createTextElement('p', 'project-card__desc', project.description));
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

        detailsContent.appendChild(tags);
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
        detailsContent.appendChild(actions);
      }

      if (detailsContent.childElementCount) details.appendChild(detailsContent);
      else details.hidden = true;
      body.appendChild(details);

      card.append(media, body);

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

    const staticCards = Array.from(certificateGrid.querySelectorAll('.certification-card'));

    function findStaticFallback(certificate, rowIndex) {
      const title = normalizeProjectIdentity(certificate.title);
      const issuer = normalizeProjectIdentity(certificate.issuing_organization);
      let best = null;
      let bestScore = 0;

      staticCards.forEach((staticCard) => {
        const image = staticCard.querySelector('.service-card__image-wrap img');
        if (!image) return;

        const staticTitle = normalizeProjectIdentity(
          staticCard.querySelector('.service-card__title')?.textContent
        );
        const alt = normalizeProjectIdentity(image.alt);
        const fileName = (image.getAttribute('src') || '').split('/').pop() || '';
        const fileStem = normalizeProjectIdentity(fileName.replace(/\.[^.]+$/, ''));
        let score = 0;

        if (title && (title === staticTitle || title === alt)) score += 10;
        if (title && staticTitle && Math.min(title.length, staticTitle.length) >= 8 &&
            (title.includes(staticTitle) || staticTitle.includes(title))) score += 6;
        if (title && fileStem && Math.min(title.length, fileStem.length) >= 8 &&
            (title.includes(fileStem) || fileStem.includes(title))) score += 4;
        if (issuer && fileStem && Math.min(issuer.length, fileStem.length) >= 6 &&
            (issuer.includes(fileStem) || fileStem.includes(issuer))) score += 3;

        if (score > bestScore) {
          best = image;
          bestScore = score;
        }
      });

      if (best) return best;
      return rows.length === staticCards.length
        ? staticCards[rowIndex]?.querySelector('.service-card__image-wrap img') || null
        : null;
    }

    const typeLabels = {
      diplome: 'Diplôme',
      attestation: 'Attestation'
    };

    const cards = rows.map((certificate, rowIndex) => {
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

      const fallbackImage = findStaticFallback(certificate, rowIndex);
      const fallbackSrc = fallbackImage ? fallbackImage.getAttribute('src') : null;
      const remoteImage = certificate.image_url && !isPdfUrl(certificate.image_url)
        ? certificate.image_url
        : null;
      const imageSrc = remoteImage || fallbackSrc;

      if (imageSrc) {
        const imageWrap = document.createElement('div');
        imageWrap.className = 'service-card__image-wrap';
        const trigger = document.createElement('div');
        trigger.className = 'certification-card__trigger';

        const image = document.createElement('img');
        image.src = imageSrc;
        image.alt = certificate.title || fallbackImage?.alt || 'Image de certification';
        image.loading = 'lazy';
        image.decoding = 'async';
        addImageErrorFallback(image, 'certificates', remoteImage && fallbackSrc !== remoteImage ? fallbackSrc : null);

        trigger.appendChild(image);
        imageWrap.appendChild(trigger);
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

      const details = document.createElement('details');
      details.className = 'certification-details';
      details.appendChild(createTextElement('summary', '', 'Voir les détails du certificat'));
      const detailsContent = document.createElement('div');
      detailsContent.className = 'certification-details__content';
      if (metadata) detailsContent.appendChild(createTextElement('p', 'service-card__desc', metadata));
      if (certificate.description) {
        detailsContent.appendChild(createTextElement('p', 'service-card__desc', certificate.description));
      }
      if (certificate.credential_id) {
        detailsContent.appendChild(createTextElement('p', 'service-card__desc', 'Identifiant : ' + certificate.credential_id));
      }

      const pdfUrl = isPdfUrl(certificate.image_url) ? certificate.image_url : null;
      const documentLink = createPublicLink(
        'Consulter le document PDF',
        pdfUrl,
        'btn btn--outline btn--sm'
      );
      const verificationLink = createPublicLink(
        'Vérifier le justificatif',
        certificate.credential_url,
        'btn btn--outline btn--sm'
      );

      if (documentLink || verificationLink) {
        const actions = document.createElement('div');
        actions.className = 'project-card__actions';
        if (documentLink) actions.appendChild(documentLink);
        if (verificationLink) actions.appendChild(verificationLink);
        detailsContent.appendChild(actions);
      }

      if (detailsContent.childElementCount) details.appendChild(detailsContent);
      else details.hidden = true;
      card.appendChild(details);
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

  function createGalleryCard(item, fallbackCard) {
    const category = typeof item.category === 'string' && item.category.trim()
      ? item.category.trim()
      : 'uncategorized';

    const title = item.title || 'Photo';
    const fallbackVideo = fallbackCard?.querySelector('video');
    const fallbackVideoSource = fallbackVideo?.querySelector('source')?.getAttribute('src') || '';
    const fallbackButton = fallbackCard?.querySelector('.gallery-card__open');
    const fallbackImage = fallbackButton?.dataset.galleryImage ||
      fallbackButton?.querySelector('img')?.getAttribute('src') || '';
    const hasVideo = item.media_type === 'video' ||
      (!item.image_url && Boolean(item.video_url || fallbackVideoSource));
    const mediaType = hasVideo ? 'video' : 'image';

    const card = document.createElement('article');
    card.className = 'gallery-card';

    if (mediaType === 'video') {
      card.classList.add('gallery-card--video');

      const videoUrl = item.video_url || fallbackVideoSource;

      if (videoUrl) {
        let extension = '';

        try {
          extension = new URL(
            videoUrl,
            window.location.href
          ).pathname.split('.').pop().toLowerCase();
        } catch (error) {
          console.warn('[Public content] URL vidéo invalide.', error);
        }

        if (['mp4', 'webm', 'ogg'].includes(extension)) {
          const video = document.createElement('video');
          video.controls = true;
          video.preload = 'none';
          video.playsInline = true;
          video.setAttribute('aria-label', title);

          const poster = item.image_url ||
            fallbackVideo?.getAttribute('poster') ||
            fallbackImage;
          if (poster) {
            video.poster = poster;
          }

          const source = document.createElement('source');
          source.src = videoUrl;

          const mimeTypes = {
            mp4: 'video/mp4',
            webm: 'video/webm',
            ogg: 'video/ogg'
          };

          source.type = mimeTypes[extension];
          video.appendChild(source);

          let switchedToFallback = !item.video_url && Boolean(fallbackVideoSource);
          video.addEventListener('error', () => {
            if (!switchedToFallback && fallbackVideoSource) {
              switchedToFallback = true;
              source.src = fallbackVideoSource;
              const fallbackExtension = fallbackVideoSource.split('?')[0].split('.').pop().toLowerCase();
              source.type = mimeTypes[fallbackExtension] || '';
              video.load();
              return;
            }

            console.warn('[Public content] Vidéo indisponible dans gallery.');
          });

          card.appendChild(video);
        } else {
          if (fallbackVideoSource) {
            const fallbackExtension = fallbackVideoSource.split('?')[0].split('.').pop().toLowerCase();
            if (['mp4', 'webm', 'ogg'].includes(fallbackExtension)) {
              const fallbackItem = { ...item, video_url: fallbackVideoSource };
              return createGalleryCard(fallbackItem, fallbackCard);
            }
          }

          const link = createPublicLink(
            'Voir la vidéo',
            videoUrl,
            'btn btn--outline btn--sm'
          );
          if (link) card.appendChild(link);
        }
      }
    } else {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'gallery-card__open';

      const imageUrl = item.image_url || fallbackImage;

      if (imageUrl) {
        button.dataset.galleryImage = imageUrl;
        button.dataset.galleryAlt = title;
        button.setAttribute('aria-label', 'Agrandir : ' + title);

        const image = document.createElement('img');
        image.src = imageUrl;
        image.alt = title;
        image.loading = 'lazy';
        image.decoding = 'async';

        let switchedToFallback = !item.image_url && Boolean(fallbackImage);
        image.addEventListener('error', () => {
          if (!switchedToFallback && fallbackImage) {
            switchedToFallback = true;
            button.dataset.galleryImage = fallbackImage;
            image.src = fallbackImage;
            return;
          }

          image.hidden = true;
          button.disabled = true;
          button.removeAttribute('data-gallery-image');
          console.warn(
            '[Public content] Image indisponible dans gallery.'
          );
        });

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
      const identity = normalizeGalleryIdentity(item.title);

      const matchingCard = Array.from(unmatchedStaticCards).find(
        (staticCard) => {
          const heading = staticCard.querySelector(
            '.gallery-card__caption h3'
          );

          return normalizeGalleryIdentity(heading?.textContent) === identity;
        }
      );

      const dynamicCard = createGalleryCard(item, matchingCard);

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
    const source = String(value || '');
    const localized = typeof window.translateSiteText === 'function'
      ? window.translateSiteText(source)
      : source;

    return localized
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
    if (!Array.isArray(rows) || !rows.length) return;
    const publishedRows = rows.filter((skill) => skill && skill.published === true);
    if (!publishedRows.length) return;
    if (typeof window.updateTechnologyMarquee === 'function') {
      window.updateTechnologyMarquee(publishedRows);
    }
    if (!skillsStack) return;

    const staticItems = new Map();

    skillsStack.querySelectorAll('.stack__list .tech').forEach((item) => {
      const name = item.querySelector('.tech__name');
      const key = normalizeSkillName(name && name.textContent);

      if (key && !staticItems.has(key)) {
        staticItems.set(key, item);
      }
    });

    const publishedNames = new Set(
      publishedRows.map((skill) => normalizeSkillName(skill.name)).filter(Boolean)
    );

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

    // Keep the original portfolio skills visible, while allowing a published
    // admin entry to replace its static counterpart or add a new item.
    staticItems.forEach((item, name) => {
      if (publishedNames.has(name)) item.remove();
    });

    const iconByCategory = {
      frontend: 'fa-solid fa-code',
      design: 'fa-solid fa-pen-ruler',
      tools: 'fa-solid fa-screwdriver-wrench',
      backend: 'fa-solid fa-server'
    };

    const grouped = new Map();

    publishedRows.forEach((skill) => {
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

      const retainedLegacyItems = Array.from(target.list.children).filter((item) => {
        const name = item.querySelector('.tech__name');
        return !publishedNames.has(normalizeSkillName(name && name.textContent));
      });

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

        let imageIcon = item.querySelector('.tech__icon-image');
        let icon = item.querySelector('i');
        if (skill.image_url) {
          if (!imageIcon) {
            imageIcon = document.createElement('img');
            imageIcon.className = 'tech__icon-image';
            imageIcon.alt = '';
            imageIcon.setAttribute('aria-hidden', 'true');
            item.prepend(imageIcon);
          }
          imageIcon.onerror = () => {
            const fallbackIcon = document.createElement('i');
            fallbackIcon.className = iconByCategory[key] || 'fa-solid fa-code';
            fallbackIcon.setAttribute('aria-hidden', 'true');
            imageIcon.replaceWith(fallbackIcon);
          };
          imageIcon.src = skill.image_url;
          if (icon) icon.remove();
        } else {
          if (imageIcon) imageIcon.remove();
          if (!icon) {
            icon = document.createElement('i');
            icon.className = iconByCategory[key] || 'fa-solid fa-code';
            icon.setAttribute('aria-hidden', 'true');
            item.prepend(icon);
          }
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

      target.list.replaceChildren(...retainedLegacyItems, ...cards);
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
        'name,category,image_url,proficiency,proficiency_label,published,display_order,created_at'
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
