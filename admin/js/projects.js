// ============================================================
// admin/js/projects.js
// Project CRUD operations
// ============================================================

(function () {
  'use strict';

  const tableContainer = document.getElementById('projectsTableContainer');
  const btnAdd = document.getElementById('btnAddProject');
  let projects = [];
  const technologyGroups = [
    {
      category: 'Front-end',
      items: [
        'HTML', 'HTML5', 'CSS', 'CSS3', 'JavaScript', 'TypeScript', 'React', 'Next.js',
        'Vue.js', 'Nuxt.js', 'Angular', 'Svelte', 'Bootstrap', 'Tailwind CSS', 'Sass', 'Vite'
      ]
    },
    {
      category: 'Back-end',
      items: [
        'Node.js', 'Express.js', 'PHP', 'Laravel', 'Python', 'Django', 'Java', 'Spring Boot',
        'C#', '.NET', 'Go', 'Ruby on Rails', 'REST API', 'GraphQL'
      ]
    },
    {
      category: 'Base de données',
      items: ['PostgreSQL', 'MySQL', 'SQLite', 'MongoDB', 'Firebase', 'Supabase', 'Redis']
    },
    {
      category: 'Autres',
      items: [
        'Git', 'GitHub', 'Figma', 'VS Code', 'Docker', 'Vercel', 'Netlify', 'AWS', 'Linux',
        'WordPress', 'Stripe', 'Mix by Yas', 'Moov Money', 'Carte'
      ]
    }
  ];

  function supabaseReady() {
    if (!window.supabaseReady || !window.supabase) {
      console.error('[Projects] Client Supabase non initialisé. Vérifiez admin/js/supabaseClient.js et admin/js/config.js.');
      return false;
    }
    return true;
  }

  function nextDisplayOrder() {
    return projects.reduce((max, project) => Math.max(max, Number(project.display_order) || 0), -1) + 1;
  }
  function parseTechnologies(value) {
    const entries = (Array.isArray(value) ? value : String(value || '').split(/[,;\n]/))
      .map((technology) => technology.trim())
      .filter(Boolean);

    const seen = new Set();
    return entries.filter((technology) => {
      const key = technology.toLocaleLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function normalizeProjectUrl(value) {
    const candidate = String(value || '').trim();
    if (!candidate) return null;

    let parsed;
    try {
      parsed = new URL(candidate);
    } catch (error) {
      throw new Error('Le lien doit être une URL valide commençant par https:// ou http://.');
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('Le lien doit utiliser http:// ou https://.');
    }

    return parsed.href;
  }

  async function loadProjects() {
    if (!tableContainer) {
      console.error('[Projects] Conteneur de la table introuvable.');
      return;
    }
    if (!supabaseReady()) {
      window.showAdminTableMessage('projectsTableContainer', 'Client Supabase non initialisé.', loadProjects);
      return;
    }
    tableContainer.setAttribute('aria-busy', 'true');
    window.showAdminTableMessage('projectsTableContainer', 'Chargement des projets…');
    try {
      const { data, error } = await window.supabase
        .from('projects')
        .select('*')
        .order('display_order', { ascending: true });
      if (error) throw error;
      projects = data || [];
      renderTable();
    } catch (error) {
      console.error('[Projects] Load error:', error);
      window.showAdminTableMessage('projectsTableContainer', 'Erreur de chargement : ' + (error.message || 'vérifiez les droits d’accès.'), loadProjects);
    } finally {
      tableContainer.removeAttribute('aria-busy');
    }
  }

  function renderTable() {
    const columns = [
      { key: 'title', label: 'Titre' },
      { key: 'category', label: 'Catégorie', render: (value) => value || '—' },
      { key: 'technologies', label: 'Technologies', render: (value) => Array.isArray(value) ? value.join(', ') : '' },
      { key: 'published', label: 'Publié', type: 'boolean' },
      { key: 'featured', label: 'À la une', type: 'boolean' },
      { key: 'display_order', label: 'Ordre', render: (value, row) => row.display_order == null ? 0 : row.display_order }
    ];
    const rowActions = [
      { key: 'edit', label: 'Modifier', style: 'outline', handler: openProjectForm },
      { key: 'delete', label: 'Supprimer', style: 'error', handler: confirmDelete }
    ];
    window.buildTable('projectsTableContainer', columns, projects, {
      rowActions,
      emptyMessage: 'Aucun projet trouvé.',
      ariaLabel: 'Projets'
    });
  }

  async function openProjectForm(project) {
    const isEditing = Boolean(project);
    const fields = [
      { name: 'title', label: 'Titre', required: true, value: project && project.title, placeholder: 'Nom du projet', wide: true },
      { name: 'slug', label: 'Slug (URL)', value: project && project.slug, placeholder: 'Généré automatiquement si vide' },
      {
        name: 'category',
        label: 'Catégorie',
        value: project && project.category,
        placeholder: 'Choisir ou saisir une catégorie',
        help: 'Sélectionnez une suggestion ou saisissez une catégorie personnalisée.',
        suggestions: [
          'Site vitrine',
          'Application web',
          'E-commerce',
          'Portfolio',
          'Application mobile',
          'API / Backend',
          'Outil métier',
          'Automatisation'
        ]
      },
      { name: 'project_url', label: 'Lien du projet en ligne', type: 'url', value: project && project.project_url, placeholder: 'https://…', wide: true },
      {
        name: 'technologies',
        label: 'Langages et outils utilisés',
        type: 'technology-picker',
        value: project && Array.isArray(project.technologies) ? project.technologies : [],
        groups: technologyGroups,
        help: 'Recherchez une option, filtrez par catégorie et sélectionnez plusieurs technologies. Les valeurs personnalisées restent possibles.',
        wide: true
      },
      { name: 'display_order', label: 'Ordre d’affichage', type: 'number', min: 0, step: 1, required: true, value: project ? project.display_order : nextDisplayOrder() },
      { name: 'description', label: 'Description', type: 'textarea', rows: 5, value: project && project.description, wide: true },
      { name: 'image_file', label: 'Image du projet', type: 'file', accept: 'image/jpeg,image/png,image/webp', help: 'JPEG, PNG ou WebP · 5 Mo maximum.', wide: true },
      { name: 'image_url', label: 'Ou URL de l’image', type: 'url', value: project && project.image_url, placeholder: 'https://…', wide: true },
      { name: 'published', label: 'Publier ce projet', type: 'checkbox', value: project ? project.published : false },
      { name: 'featured', label: 'Mettre à la une', type: 'checkbox', value: project ? project.featured : false }
    ];

    window.showAdminForm({
      title: isEditing ? 'Modifier le projet' : 'Nouveau projet',
      submitText: isEditing ? 'Enregistrer les modifications' : 'Créer le projet',
      fields,
      fallbackFocus: btnAdd,
      onSubmit: async (values) => saveProject(values, project)
    });
  }

  async function saveProject(values, project) {
    const title = values.title.trim();
    const slug = window.generateSlug(values.slug.trim() || title);
    const displayOrder = Number(values.display_order);
    if (!title || !slug) throw new Error('Le titre et le slug ne peuvent pas être vides.');
    if (!Number.isInteger(displayOrder) || displayOrder < 0) throw new Error('L’ordre d’affichage doit être un entier positif.');
    const userId = await window.getAdminUserId();
    let uploaded = null;
    let imageUrl = values.image_url.trim() || (project && project.image_url) || null;
    const projectUrl = normalizeProjectUrl(values.project_url);
    const technologies = parseTechnologies(values.technologies);

    try {
      if (values.image_file) {
        uploaded = await window.uploadAdminAsset('project-images', values.image_file, userId);
        imageUrl = uploaded.url;
      }

      const payload = {
        title,
        slug,
        category: String(values.category || '').trim() || null,
        project_url: projectUrl,
        technologies,
        description: values.description.trim() || null,
        image_url: imageUrl,
        published: values.published,
        featured: values.featured,
        display_order: displayOrder
      };
      let result;
      if (project) {
        result = await window.supabase.from('projects').update(payload).eq('id', project.id);
      } else {
        result = await window.supabase.from('projects').insert({ ...payload, owner_id: userId });
      }
      if (result.error) throw result.error;
    } catch (error) {
      if (uploaded) {
        try {
          await window.removeAdminAsset('project-images', uploaded.url);
        } catch (cleanupError) {
          console.error('[Projects] Could not clean up uploaded image:', cleanupError);
        }
      }
      throw error;
    }

    window.showToast(project ? 'Projet mis à jour.' : 'Projet créé.', 'success');
    await loadProjects();
  }

  async function confirmDelete(project) {
    window.showConfirm({
      title: 'Supprimer le projet',
      message: 'Êtes-vous sûr de vouloir supprimer "' + project.title + '" ? Cette action est irréversible.',
      onConfirm: async () => {
        if (!supabaseReady()) {
          window.showToast('Client Supabase non initialisé.', 'error');
          return;
        }
        try {
          const { error } = await window.supabase.from('projects').delete().eq('id', project.id);
          if (error) throw error;
          window.showToast('Projet supprimé.', 'success');
          await loadProjects();
        } catch (error) {
          console.error('[Projects] Delete error:', error);
          window.showToast('Suppression impossible : ' + (error.message || 'vérifiez les droits d’accès.'), 'error', 7000);
        }
      }
    });
  }

  if (btnAdd) btnAdd.addEventListener('click', () => openProjectForm(null));
  else console.error('[Projects] Bouton d’ajout introuvable.');
  loadProjects();
})();
