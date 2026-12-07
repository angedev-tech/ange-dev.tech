# Formulaire public et boîte de réception

`submit-contact` valide et enregistre les demandes dans `public.contact_messages`.
Les opérations privilégiées restent dans la fonction Supabase; aucune clé secrète
n’est envoyée au navigateur. Le site conserve l’envoi Formspree pour les
notifications par e-mail et les PDF; l’identifiant unique évite les doublons dans
le tableau de bord.

## Déploiement

1. Appliquer les migrations Supabase, dont `005_contact_message_retention.sql`.
2. Définir les origines du site (et l’origine de développement local si besoin)
   ainsi qu’un sel aléatoire de 64 caractères pour le hachage temporaire des IP:
   `supabase secrets set CONTACT_ALLOWED_ORIGINS=https://ange-dev-tech.vercel.app CONTACT_RATE_LIMIT_SALT=<valeur-aleatoire>`
3. Déployer la fonction: `supabase functions deploy submit-contact`.

Le SDK Edge Function lit la clé secrète du projet depuis l’environnement Supabase
et l’expose au handler sous `ctx.supabaseAdmin`. Ne place jamais cette clé dans
`admin/js/config.js`, une page HTML ou un fichier commité. Pour tester localement,
utiliser `supabase/functions/.env` (ignoré par Git) et ajouter l’origine locale
à `CONTACT_ALLOWED_ORIGINS`.

La fonction accepte les requêtes avec la clé API publiable, vérifie les champs
côté serveur, ignore le honeypot et limite chaque adresse réseau à cinq envois
par heure. Le site envoie séparément le formulaire à Formspree afin de conserver
les notifications et la prise en charge des pièces jointes.

La rétention Supabase est appliquée par le cron quotidien créé dans la migration.
Dans Formspree, configure aussi la suppression des soumissions et pièces jointes
dans un délai maximal de 12 mois; ce réglage externe ne peut pas être appliqué
depuis ce dépôt.
