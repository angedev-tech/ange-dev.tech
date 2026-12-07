/* Technologies historiques de l'accueil. Les éléments publiés dans l'admin
   s'ajoutent à cette liste avant d'être affichés publiquement. */
(function () {
  'use strict';

  const ICONS = 'images/icones/';
  const ICON_BY_NAME = {
    html5: 'devicon-html5.svg',
    css3: 'devicon-css3.svg',
    javascript: 'devicon-javascript.svg',
    git: 'devicon-git.svg',
    github: 'devicon-github.svg',
    figma: 'devicon-figma.svg',
    vercel: 'vercel.svg'
  };
  const DEFAULT_TECHNOLOGIES = [
    'HTML5', 'CSS3', 'JavaScript', 'Git', 'GitHub', 'Figma', 'Vercel'
  ];
  const anchor = document.querySelector('#page-accueil .home-portfolio');
  if (!anchor) return;

  const section = document.createElement('section');
  section.className = 'tech-marquee';
  section.dataset.techMarquee = '';
  section.setAttribute('aria-label', 'Technologies et outils présents dans le parcours');

  const container = document.createElement('div');
  container.className = 'container';
  const heading = document.createElement('h2');
  heading.className = 'tech-marquee__title';
  heading.textContent = 'Technologies et outils présents dans mon parcours';
  container.appendChild(heading);

  const marquee = document.createElement('div');
  marquee.className = 'marquee';
  const track = document.createElement('div');
  track.className = 'marquee__track';
  marquee.appendChild(track);
  section.append(container, marquee);
  anchor.parentNode.insertBefore(section, anchor);

  function normalizedName(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function createItem(technology, hidden) {
    const item = document.createElement('li');
    item.className = 'marquee__item';
    if (hidden) item.setAttribute('aria-hidden', 'true');

    const name = String(technology.name || '').trim();
    const iconFile = technology.icon || ICON_BY_NAME[normalizedName(name)];
    const iconSource = technology.image_url || (iconFile ? ICONS + iconFile : null);
    if (iconSource) {
      const icon = document.createElement('img');
      icon.src = iconSource;
      icon.alt = '';
      icon.width = 40;
      icon.height = 40;
      icon.loading = 'lazy';
      icon.addEventListener('error', () => {
        const fallback = document.createElement('i');
        fallback.className = 'fa-solid fa-code';
        fallback.setAttribute('aria-hidden', 'true');
        icon.replaceWith(fallback);
      }, { once: true });
      item.appendChild(icon);
    } else {
      const icon = document.createElement('i');
      icon.className = 'fa-solid fa-code';
      icon.setAttribute('aria-hidden', 'true');
      item.appendChild(icon);
    }

    const label = document.createElement('span');
    label.textContent = name;
    item.appendChild(label);
    return item;
  }

  function render(technologies) {
    const safeItems = technologies.filter((item) => item && String(item.name || '').trim());
    if (!safeItems.length) return;
    const group = document.createElement('ul');
    group.className = 'marquee__group';
    safeItems.concat(safeItems).forEach((technology, index) => {
      group.appendChild(createItem(technology, index >= safeItems.length));
    });
    const duplicate = group.cloneNode(true);
    duplicate.setAttribute('aria-hidden', 'true');
    track.replaceChildren(group, duplicate);
  }

  window.updateTechnologyMarquee = function (rows) {
    if (!Array.isArray(rows) || !rows.length) return;
    const technologies = DEFAULT_TECHNOLOGIES.map((name) => ({ name }));
    const knownNames = new Set(technologies.map((item) => normalizedName(item.name)));

    rows.forEach((skill) => {
      const name = String(skill && skill.name || '').trim();
      const key = normalizedName(name);
      if (!name || !key || skill.published !== true) return;
      if (knownNames.has(key)) {
        const existing = technologies.find((item) => normalizedName(item.name) === key);
        if (existing && skill.image_url) existing.image_url = skill.image_url;
        return;
      }
      knownNames.add(key);
      technologies.push({ name, image_url: skill.image_url || null });
    });

    render(technologies);
  };

  render(DEFAULT_TECHNOLOGIES.map((name) => ({ name })));
})();
