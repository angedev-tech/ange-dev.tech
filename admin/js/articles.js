// ============================================================
// admin/js/articles.js
// Articles CRUD operations
// ============================================================

(function () {
  'use strict';

  const tableContainer = document.getElementById('articlesTableContainer');
  const btnAdd = document.getElementById('btnAddArticle');
  let articles = [];

  function supabaseReady() {
    if (!window.supabaseReady || !window.supabase) {
      console.error('[Articles] Client Supabase non initialisé. Vérifiez admin/js/supabaseClient.js et admin/js/config.js.');
      return false;
    }
    return true;
  }

  async function loadArticles() {
    if (!tableContainer) {
      console.error('[Articles] Conteneur de la table introuvable.');
      return;
    }
    if (!supabaseReady()) {
      window.showAdminTableMessage('articlesTableContainer', 'Client Supabase non initialisé.', loadArticles);
      return;
    }
    tableContainer.setAttribute('aria-busy', 'true');
    window.showAdminTableMessage('articlesTableContainer', 'Chargement des articles…');
    try {
      const { data, error } = await window.supabase
        .from('articles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      articles = data || [];
      renderTable();
    } catch (err) {
      console.error('[Articles] Load error:', err);
      window.showAdminTableMessage('articlesTableContainer', 'Erreur de chargement : ' + (err.message || 'vérifiez les droits d’accès.'), loadArticles);
    } finally {
      tableContainer.removeAttribute('aria-busy');
    }
  }

  function renderTable() {
    const columns = [
      { key: 'title', label: 'Titre' },
      { key: 'status', label: 'Statut' },
      { key: 'slug', label: 'Slug' },
      { key: 'published_at', label: 'Publication', type: 'date' }
    ];
    const rowActions = [
      { key: 'edit', label: 'Modifier', style: 'outline', handler: openArticleForm },
      { key: 'delete', label: 'Supprimer', style: 'error', handler: confirmDelete }
    ];
    window.buildTable('articlesTableContainer', columns, articles, {
      rowActions,
      emptyMessage: 'Aucun article trouvé.',
      ariaLabel: 'Articles'
    });
  }

  function openArticleForm(article) {
    const isEditing = Boolean(article);
    window.showAdminForm({
      title: isEditing ? 'Modifier l’article' : 'Nouvel article',
      submitText: isEditing ? 'Enregistrer les modifications' : 'Créer l’article',
      fallbackFocus: btnAdd,
      fields: [
        { name: 'title', label: 'Titre', required: true, value: article && article.title, wide: true },
        { name: 'slug', label: 'Slug (URL)', value: article && article.slug, placeholder: 'Généré automatiquement si vide' },
        { name: 'status', label: 'Statut', type: 'select', value: article ? article.status : 'draft', options: [
          { value: 'draft', label: 'Brouillon' },
          { value: 'published', label: 'Publié' },
          { value: 'archived', label: 'Archivé' }
        ] },
        { name: 'excerpt', label: 'Résumé', type: 'textarea', rows: 3, value: article && article.excerpt, wide: true },
        { name: 'content', label: 'Contenu', type: 'textarea', rows: 10, value: article && article.content, wide: true },
        { name: 'featured_image', label: 'URL de l’image principale', type: 'url', value: article && article.featured_image, placeholder: 'https://…', wide: true }
      ],
      onSubmit: (values) => saveArticle(values, article)
    });
  }

  async function saveArticle(values, article) {
    const title = values.title.trim();
    const slug = window.generateSlug(values.slug.trim() || title);
    if (!title || !slug) throw new Error('Le titre et le slug ne peuvent pas être vides.');
    const userId = await window.getAdminUserId();
    const status = values.status;
    const publishedAt = status === 'published'
      ? (article && article.published_at ? article.published_at : new Date().toISOString())
      : (status === 'archived' && article ? article.published_at : null);
    const payload = {
      title,
      slug,
      content: values.content.trim() || null,
      excerpt: values.excerpt.trim() || null,
      status,
      published_at: publishedAt,
      featured_image: values.featured_image.trim() || null
    };
    const result = article
      ? await window.supabase.from('articles').update(payload).eq('id', article.id)
      : await window.supabase.from('articles').insert({ ...payload, owner_id: userId });
    if (result.error) throw result.error;
    window.showToast(article ? 'Article mis à jour.' : 'Article créé.', 'success');
    await loadArticles();
  }

  async function confirmDelete(article) {
    window.showConfirm({
      title: 'Supprimer l\'article',
      message: 'Supprimer "' + article.title + '" ?',
      onConfirm: async () => {
        if (!supabaseReady()) {
          window.showToast('Erreur de configuration : client Supabase non initialisé.', 'error');
          return;
        }
        try {
          const { error } = await window.supabase.from('articles').delete().eq('id', article.id);
          if (error) throw error;
          window.showToast('Article supprimé.', 'success');
          await loadArticles();
        } catch (err) {
          console.error('[Articles] Delete error:', err);
          window.showToast('Suppression impossible : ' + (err.message || 'vérifiez les droits d’accès.'), 'error', 7000);
        }
      }
    });
  }

  if (btnAdd) btnAdd.addEventListener('click', () => openArticleForm(null));
  else console.error('[Articles] Bouton d’ajout introuvable.');

  loadArticles();
})();
