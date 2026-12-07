let projects = [
  {
    title: "Youth_Connect",
    issuer: "Projet web communautaire",
    description: "Une plateforme collaborative pour jeunes francophones afin d’échanger, poser des questions et accéder à des ressources.",
    image: "images/youthconnect-accueil.png",
    imageAlt: "Capture de la page d’accueil de YouthConnect",
    url: "https://youth-connect-eight.vercel.app/",
    tags: ["HTML5", "CSS3", "JavaScript", "Responsive"]
  },
  {
    title: "Portfolio personnel",
    issuer: "Angedev.tech",
    description: "Site vitrine présentant mes compétences, mes services et mes réalisations.",
    image: "images/logos/logo-angelo.jpg",
    imageAlt: "Logo du portfolio personnel Angedev.tech",
    imageNote: "Identité visuelle du portfolio",
    url: "https://ange-dev-tech.vercel.app/",
    tags: ["HTML5", "CSS3", "JavaScript", "Responsive"]
  }
];
const staticProjects = projects.slice();

let certificates = [
  {
    title: "Conception Web réactive héritée V8",
    issuer: "freeCodeCamp",
    date: "25 juin 2026",
    description: "Certification de développeur obtenue après environ 300 heures de travail, selon le document.",
    image: "images/certifications/freecodecamp.png",
    imageAlt: "Certificat freeCodeCamp en conception web responsive",
    verifyUrl: "https://freecodecamp.org/certification/angelo2006/responsive-web-design"
  },
  {
    title: "Attestation de fin de parcours — 3 semaines d’intro",
    issuer: "The Hacking Project",
    date: "Formation du 2 au 20 mars 2026",
    description: "Attestation confirmant la fin d’une formation intensive en programmation, travail d’équipe, algorithmique et développement frontend.",
    image: "images/certifications/hacking-project.png",
    imageAlt: "Attestation de fin de parcours The Hacking Project"
  },
  {
    title: "Full-Stack Development 101",
    issuer: "Simplilearn SkillUp",
    date: "9 août 2026",
    description: "Certificat de réussite du cours en ligne Full-Stack Development 101.",
    image: "images/certifications/simplilearn-full-stack.png",
    imageAlt: "Certificat Simplilearn SkillUp Full-Stack Development 101"
  },
  {
    title: "GitHub Copilot Fundamentals",
    issuer: "Simplilearn SkillUp",
    date: "15 août 2026",
    description: "Attestation de réussite au cours GitHub Copilot Fundamentals. Le document précise qu’il ne s’agit pas d’une certification officielle Microsoft.",
    image: "images/certifications/github-copilot-fundamentals.png",
    imageAlt: "Certificat Simplilearn SkillUp GitHub Copilot Fundamentals"
  },
  {
    title: "Hacktoberfest Hack Day Lomé × Python Togo",
    issuer: "Hacktoberfest",
    date: "24 octobre 2026",
    description: "Certificat attestant d’une participation en personne à l’événement Hacktoberfest Hack Day Lomé × Python Togo.",
    image: "images/certifications/hacktoberfest-2026.png",
    imageAlt: "Certificat de participation Hacktoberfest Hack Day Lomé"
  },
  {
    title: "Dev3pack Global Hackathon",
    issuer: "Built Solana Academy",
    date: "Novembre 2026",
    description: "Attestation de participation au Dev3pack Global Hackathon.",
    image: "images/certifications/dev3pack-hackathon-certificate-8gpfttgy7juc.png",
    imageAlt: "Attestation de participation au Dev3pack Global Hackathon"
  }
];
const staticCertificates = certificates.slice();

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function createAction(label, className, href) {
  const action = href ? createElement("a", "showcase-3d__action", label) : createElement("button", "showcase-3d__action", label);
  if (href) {
    action.href = href;
    action.target = "_blank";
    action.rel = "noopener noreferrer";
  } else {
    action.type = "button";
    action.dataset.openCertificate = "";
  }
  if (className) action.classList.add(className);
  return action;
}

function createCertificateDialog(assetBase) {
  const dialog = createElement("dialog", "showcase-3d__dialog");
  dialog.setAttribute("aria-label", "Aperçu du certificat");

  const closeButton = createElement("button", "showcase-3d__dialog-close", "×");
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "Fermer le certificat");
  const image = createElement("img", "showcase-3d__dialog-image");
  const caption = createElement("div", "showcase-3d__dialog-caption");
  const title = createElement("h2");
  const meta = createElement("p");
  const verifyLink = createElement("a", "showcase-3d__action", "Vérifier le certificat");
  verifyLink.target = "_blank";
  verifyLink.rel = "noopener noreferrer";
  verifyLink.hidden = true;
  caption.append(title, meta, verifyLink);
  dialog.append(closeButton, image, caption);
  document.body.append(dialog);

  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  return {
    dialog,
    image,
    title,
    meta,
    verifyLink,
    assetBase
  };
}

function renderCard(item, type, assetBase, index, openCertificate) {
  const card = createElement("article", "showcase-3d__card");
  card.dataset.showcaseCard = "";
  card.dataset.index = String(index);

  const browserBar = createElement("div", "showcase-3d__browserbar");
  browserBar.setAttribute("aria-hidden", "true");
  for (let dotIndex = 0; dotIndex < 3; dotIndex += 1) {
    browserBar.append(createElement("span", "showcase-3d__browser-dot"));
  }
  browserBar.append(createElement("span", "showcase-3d__browser-label", item.url || [item.issuer, item.title].filter(Boolean).join(" · ")));

  const screen = createElement("div", "showcase-3d__screen");
  if (item.image && isPdfAsset(item.image)) {
    const documentLabel = createElement("div", "showcase-3d__document", "Document PDF");
    const icon = createElement("i", "fa-regular fa-file-pdf");
    icon.setAttribute("aria-hidden", "true");
    documentLabel.prepend(icon);
    screen.append(documentLabel);
  } else if (item.image) {
    const image = createElement("img");
    image.src = resolveAssetUrl(assetBase, item.image);
    image.alt = item.imageAlt || item.title;
    image.loading = "lazy";
    image.decoding = "async";
    let fallbackTried = false;
    image.addEventListener("error", () => {
      if (item.imageFallback && !fallbackTried) {
        fallbackTried = true;
        image.src = resolveAssetUrl(assetBase, item.imageFallback);
        return;
      }
      image.hidden = true;
    });
    screen.append(image);
  }

  const content = createElement("div", "showcase-3d__content");
  if (item.issuer) content.append(createElement("p", "showcase-3d__eyebrow", item.issuer));
  content.append(createElement("h3", "showcase-3d__title", item.title));
  const details = createElement("details", "showcase-3d__details");
  details.append(createElement("summary", "", type === "projects" ? "Voir les détails du projet" : "Voir les détails du certificat"));
  const detailContent = createElement("div", "showcase-3d__details-content");
  if (item.description) detailContent.append(createElement("p", "showcase-3d__description", item.description));
  if (item.date || item.imageNote) {
    detailContent.append(createElement("p", "showcase-3d__meta", [item.date, item.imageNote].filter(Boolean).join(" · ")));
  }

  if (item.tags && item.tags.length) {
    const tags = createElement("div", "showcase-3d__tags");
    item.tags.forEach((tag) => tags.append(createElement("span", "showcase-3d__tag", tag)));
    detailContent.append(tags);
  }
  if (detailContent.childElementCount) details.append(detailContent);
  else details.hidden = true;
  content.append(details);

  const actions = createElement("div", "showcase-3d__actions");
  if (type === "projects") {
    if (item.url) actions.append(createAction("Découvrir le projet", "", item.url));
    if (item.githubUrl) actions.append(createAction("GitHub", "", item.githubUrl));
  } else {
    if (item.image && isPdfAsset(item.image)) {
      actions.append(createAction("Consulter le document", "", item.image));
    } else if (item.image) {
      const viewButton = createAction("Voir le certificat", "");
      viewButton.addEventListener("click", () => openCertificate(item));
      actions.append(viewButton);
    }
    if (item.verifyUrl) actions.append(createAction("Vérifier", "", item.verifyUrl));
  }
  if (actions.childElementCount) content.append(actions);
  card.append(browserBar, screen, content);
  return card;
}

function resolveAssetUrl(assetBase, value) {
  if (/^https?:\/\//i.test(value)) return value;
  return `${assetBase}${value}`;
}

function normalizeCertificateIdentity(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function findStaticCertificateFallback(certificate, index, rowCount) {
  const title = normalizeCertificateIdentity(certificate.title);
  const issuer = normalizeCertificateIdentity(certificate.issuing_organization);
  let best = null;
  let bestScore = 0;

  staticCertificates.forEach((fallback) => {
    const fallbackTitle = normalizeCertificateIdentity(fallback.title);
    const fallbackIssuer = normalizeCertificateIdentity(fallback.issuer);
    let score = 0;

    if (title && title === fallbackTitle) score += 10;
    if (title && fallbackTitle && Math.min(title.length, fallbackTitle.length) >= 8 &&
        (title.includes(fallbackTitle) || fallbackTitle.includes(title))) score += 6;
    if (issuer && issuer === fallbackIssuer) score += 5;
    if (issuer && fallbackIssuer && Math.min(issuer.length, fallbackIssuer.length) >= 6 &&
        (issuer.includes(fallbackIssuer) || fallbackIssuer.includes(issuer))) score += 3;

    if (score > bestScore) {
      best = fallback;
      bestScore = score;
    }
  });

  if (best) return best;
  return rowCount === staticCertificates.length ? staticCertificates[index] || null : null;
}

function findStaticProjectFallback(project, index, rowCount) {
  const title = normalizeCertificateIdentity(project.title || project.slug);
  let best = null;
  let bestScore = 0;

  staticProjects.forEach((fallback) => {
    const fallbackTitle = normalizeCertificateIdentity(fallback.title);
    let score = 0;
    if (title && title === fallbackTitle) score += 10;
    if (title && fallbackTitle && Math.min(title.length, fallbackTitle.length) >= 8 &&
        (title.includes(fallbackTitle) || fallbackTitle.includes(title))) score += 6;
    if (title.includes("portfolio") && fallbackTitle.includes("portfolio")) score += 4;
    if (title.includes("youthconnect") && fallbackTitle.includes("youthconnect")) score += 4;
    if (score > bestScore) {
      best = fallback;
      bestScore = score;
    }
  });

  if (best) return best;
  return rowCount === staticProjects.length ? staticProjects[index] || null : null;
}

function isPdfAsset(value) {
  try {
    return new URL(value, window.location.href).pathname.toLowerCase().endsWith(".pdf");
  } catch (error) {
    return false;
  }
}

function setupShowcase(root) {
  const type = root.dataset.showcase;
  const items = type === "projects" ? projects : type === "certificates" ? certificates : null;
  const stage = root.querySelector("[data-showcase-stage]");
  const controls = root.querySelector("[data-showcase-controls]");
  const pagination = root.querySelector("[data-showcase-pagination]");
  const status = root.querySelector("[data-showcase-status]");
  if (!items || !stage || !controls || !pagination || !status || !items.length) return;

  root.dataset.enhanced = "true";
  const assetBase = root.dataset.assetBase || "";
  let currentIndex = 0;
  let pointerStart = null;
  let hovered = false;
  let focusWithin = false;
  let modal = null;

  function openCertificate(item) {
    if (!modal) modal = createCertificateDialog(assetBase);
    modal.image.hidden = false;
    const fallbackUrl = item.imageFallback ? resolveAssetUrl(assetBase, item.imageFallback) : null;
    modal.image.onerror = () => {
      if (fallbackUrl && modal.image.src !== fallbackUrl) {
        modal.image.src = fallbackUrl;
        return;
      }
      modal.image.hidden = true;
    };
    modal.image.src = resolveAssetUrl(modal.assetBase, item.image);
    modal.image.alt = item.imageAlt;
    modal.title.textContent = item.title;
    modal.meta.textContent = [item.issuer, item.date].filter(Boolean).join(" · ");
    modal.verifyLink.hidden = !item.verifyUrl;
    if (item.verifyUrl) modal.verifyLink.href = item.verifyUrl;
    modal.dialog.showModal();
  }

  const cards = items.map((item, index) => renderCard(item, type, assetBase, index, openCertificate));
  stage.replaceChildren(...cards);
  controls.hidden = items.length < 2;

  const dots = items.map((item, index) => {
    const dot = createElement("button", "showcase-3d__dot");
    dot.type = "button";
    dot.setAttribute("aria-label", `Afficher ${type === "projects" ? "le projet" : "le certificat"} ${index + 1} : ${item.title}`);
    dot.addEventListener("click", () => update(index));
    pagination.append(dot);
    return dot;
  });

  function update(index) {
    currentIndex = (index + items.length) % items.length;
    cards.forEach((card, cardIndex) => {
      let offset = (cardIndex - currentIndex + items.length) % items.length;
      if (offset > items.length / 2) offset -= items.length;
      const isActive = offset === 0;
      const isSide = Math.abs(offset) === 1;
      const distance = window.innerWidth <= 700
        ? Math.round(root.clientWidth * 0.78)
        : Math.min(420, Math.round(root.clientWidth * 0.4));

      card.classList.toggle("is-active", isActive);
      card.classList.toggle("is-side", isSide);
      card.classList.toggle("is-away", !isActive && !isSide);
      card.style.setProperty("--offset-x", `${offset * distance}px`);
      card.style.setProperty("--rotate-y", `${offset * -18}deg`);
      card.style.setProperty("--depth", `${-Math.abs(offset) * 115}px`);
      card.style.setProperty("--card-layer", String(items.length - Math.abs(offset)));
      card.setAttribute("aria-hidden", String(!isActive && !isSide));
      card.inert = !isActive && !isSide;
    });
    dots.forEach((dot, dotIndex) => {
      dot.setAttribute("aria-current", String(dotIndex === currentIndex));
    });
    status.textContent = `${currentIndex + 1} sur ${items.length} · ${items[currentIndex].title}`;
  }

  root.querySelector("[data-showcase-previous]").addEventListener("click", () => update(currentIndex - 1));
  root.querySelector("[data-showcase-next]").addEventListener("click", () => update(currentIndex + 1));

  root.addEventListener("mouseenter", () => { hovered = true; });
  root.addEventListener("mouseleave", () => { hovered = false; });
  root.addEventListener("focusin", () => { focusWithin = true; });
  root.addEventListener("focusout", (event) => {
    if (!root.contains(event.relatedTarget)) focusWithin = false;
  });

  stage.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch" || event.pointerType === "pen") {
      pointerStart = { x: event.clientX, y: event.clientY };
    }
  });
  stage.addEventListener("pointerup", (event) => {
    if (!pointerStart) return;
    const deltaX = event.clientX - pointerStart.x;
    const deltaY = event.clientY - pointerStart.y;
    if (Math.abs(deltaX) > 48 && Math.abs(deltaX) > Math.abs(deltaY)) {
      update(currentIndex + (deltaX < 0 ? 1 : -1));
    }
    pointerStart = null;
  });
  stage.addEventListener("pointercancel", () => { pointerStart = null; });

  window.addEventListener("resize", () => update(currentIndex), { passive: true });

  update(0);
  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        root.classList.add("is-visible");
        revealObserver.disconnect();
      }
    }, { threshold: 0.12 });
    revealObserver.observe(root);
  } else {
    root.classList.add("is-visible");
  }

  if (items.length > 1) {
    window.setInterval(() => {
      if (!reducedMotion.matches && !hovered && !focusWithin && !document.hidden && !(modal && modal.dialog.open)) {
        update(currentIndex + 1);
      }
    }, 5000);
  }
}

function formatPublicDate(value) {
  if (!value) return "";
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!dateOnly) return String(value);
  const date = new Date(Date.UTC(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3])));
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  }).format(date);
}

function setupAllShowcases(data) {
  if (data && Array.isArray(data.projects) && data.projects.length) {
    projects = data.projects.map((project, index) => {
      const fallback = findStaticProjectFallback(project, index, data.projects.length);
      const remoteImage = project.image_url || "";
      return {
        title: project.title || "Projet",
        issuer: "Projet",
        description: project.description || "",
        image: remoteImage || fallback?.image || "",
        imageFallback: remoteImage && fallback?.image ? fallback.image : "",
        imageAlt: project.title || fallback?.imageAlt || "Image du projet",
        url: project.project_url || "",
        tags: Array.isArray(project.technologies) ? project.technologies : []
      };
    });
  }
  if (data && Array.isArray(data.certificates) && data.certificates.length) {
    certificates = data.certificates.map((certificate, index) => {
      const fallback = findStaticCertificateFallback(certificate, index, data.certificates.length);
      const pdfUrl = certificate.image_url && isPdfAsset(certificate.image_url)
        ? certificate.image_url
        : null;
      const remoteImage = pdfUrl ? null : certificate.image_url;
      return {
        title: certificate.title || "Certification",
        issuer: certificate.issuing_organization || "",
        date: formatPublicDate(certificate.issue_date),
        description: "",
        image: remoteImage || fallback?.image || pdfUrl,
        imageFallback: remoteImage && fallback?.image ? fallback.image : "",
        imageAlt: certificate.title || fallback?.imageAlt || "Image de certification",
        verifyUrl: certificate.credential_url || pdfUrl
      };
    });
  }
  document.querySelectorAll("[data-showcase]").forEach(setupShowcase);
}

if (window.publicContentReady && typeof window.publicContentReady.then === "function") {
  window.publicContentReady
    .then(setupAllShowcases)
    .catch((error) => {
      console.warn("[Public content] Carrousels conservés en mode statique.", error);
      setupAllShowcases(null);
    });
} else {
  setupAllShowcases(null);
}
