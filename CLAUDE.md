# Rene Football — Coding rules for Claude

Ce fichier définit les règles non-négociables. Elles s'appliquent à toute
modification du site.

## 1. UI — Jamais de `alert()` ni de `confirm()` natif

Le site ne doit **jamais** appeler `alert()`, `window.alert()`, `confirm()`
ou `window.confirm()`. Ces dialogues cassent la charte graphique et bloquent
le thread principal. À la place :

**Confirmation utilisateur** — utiliser le hook `useConfirm()` du
[ConfirmProvider](frontend/src/components/ConfirmProvider.tsx) :

```tsx
import { useConfirm } from '../components/ConfirmProvider'

const confirm = useConfirm()
const ok = await confirm({
  title: 'Supprimer « X » ?',
  body: 'Cette action est définitive.',
  confirmLabel: 'Supprimer',
  danger: true,
})
if (!ok) return
```

Le composant est monté une fois au niveau `main.tsx` et affiche un modal
avec l'esthétique du site (backdrop, dark-mode, focus autoCta, bouton rouge
si `danger: true`). Retourne une `Promise<boolean>`.

**Erreurs / notifications non-bloquantes** — toast (voir §2), pas alert.

## 2. UX — Toast obligatoire sur chaque CRUD

Chaque action qui déclenche une mutation serveur (POST / PUT / PATCH /
DELETE) **doit** produire une notification toast en bas à droite,
positive sur succès, rouge sur échec. Silence = bug.

Utiliser le hook `useToast()` du
[ToastProvider](frontend/src/components/ToastProvider.tsx) :

```tsx
import { useToast } from '../components/ToastProvider'

const toast = useToast()

try {
  await api.post('/admin/joueurs', payload, { auth: true })
  toast.success('Joueur créé.')
} catch (err) {
  const msg = err instanceof Error ? err.message : 'Enregistrement impossible.'
  toast.error(msg)
}
```

API disponible : `toast.success(msg)`, `toast.error(msg)`, `toast.info(msg)`.
Auto-dismiss après ~4 s, dismissable via la croix. Rendu unique au niveau
racine, pas besoin de gérer d'état local.

**Ne pas** re-implémenter un composant Toast local : utiliser le hook
global. L'ancien composant `Toast.tsx` a été supprimé — toute nouvelle
notification passe par `useToast()`.

## 2-bis. UX — Bouton « Enregistrer » toujours visible

Notre objectif est une bonne UX : on ne doit **jamais** devoir descendre en
bas d'une page pour enregistrer. Tout formulaire plus haut que l'écran
(page d'édition, réglages, formulaire en carte…) se termine par la barre
fixe partagée [StickySaveBar](frontend/src/components/admin/StickySaveBar.tsx),
qui reste collée en bas de l'écran pendant le défilement :

```tsx
import StickySaveBar from '../../components/admin/StickySaveBar'

<StickySaveBar status={savedAt ? <span>Enregistré.</span> : null}>
  <button type="button" onClick={cancel}>Annuler</button>
  <button type="submit" className="btn btn-primary">Enregistrer</button>
</StickySaveBar>
```

- `inset="page"` (défaut) dans une page admin `px-6 lg:px-10`,
  `inset="card"` dans un formulaire en carte `p-6`.
- Variantes acceptées quand elles existent déjà : actions dans la barre du
  haut fixe (éditeur de fiches, annonces) ou pied de panneau latéral
  (éditeur joueur en tiroir).
- Ne **pas** recréer une barre locale : réutiliser le composant.
- Les petites éditions en ligne (un champ + son bouton côte à côte) n'en
  ont pas besoin.

## 3. i18n — Toujours vérifier les 5 locales

Le site est multilingue : **FR / EN / DE / NL / LB**. Les fichiers sont dans
[frontend/src/i18n/locales/](frontend/src/i18n/locales/).

Règles :

- **Aucun texte utilisateur ne doit être hardcodé.** Tout label, titre,
  placeholder, aria-label, message d'erreur, contenu de toast/modal, etc.
  passe par `useTranslation()` et une clé i18n.
- Quand tu ajoutes une clé dans `fr.json`, tu **dois** l'ajouter aux 4
  autres locales (en, de, nl, lb) dans le même commit. Un site partiel
  cassé en LB n'est pas acceptable — mieux vaut du texte anglais de repli
  qu'un message hardcodé qui contourne le système.
- Pour du contenu venant de la BDD (bios, noms de partenaires, formules),
  garder le contenu en français : c'est une donnée saisie par l'agence,
  pas du chrome UI. Ne pas essayer de "traduire" à la volée.
- **Exception — articles** : la colonne `articles.translations`
  (`{ "en": { title, excerpt, content }, … }`) porte des traductions
  rédigées, ajoutées par migration de contenu. L'API publique sert la langue
  demandée via `?lang=` (repli sur le texte saisi dans l'admin) et ne
  renvoie jamais le JSON brut. Les pages qui chargent des articles passent
  `?lang=${i18n.resolvedLanguage}` et rechargent au changement de langue.
- Séparateurs numériques et dates : utiliser
  `toLocaleString(intlLocale(i18n.resolvedLanguage), …)` ou
  `Intl.DateTimeFormat(intlLocale(i18n.resolvedLanguage), …)`, jamais de
  format français en dur. `intlLocale` ([i18n/intlLocale.ts](frontend/src/i18n/intlLocale.ts))
  replie le luxembourgeois sur l'allemand : sans lui, les navigateurs sans
  données `lb` affichent les dates dans leur propre langue (souvent le français).
- Pages légales (Mentions/Confidentialité/Cookies) : le contenu français
  fait foi. Une bannière ambre `legal.authoritativeNotice` s'affiche aux
  visiteurs non-FR. Ne pas traduire les bodies sans validation juridique.

**Checklist avant de considérer une feature terminée :**

1. Aucun texte hardcodé en français dans le code TypeScript / JSX public ?
2. Clés ajoutées aux 5 locales (fr / en / de / nl / lb) ?
3. `npm run typecheck` passe (depuis `frontend/`) ? `npx tsc --noEmit` seul ne
   vérifie rien : le tsconfig racine ne contient que des références. Le
   build (`npm run build`) échoue désormais en cas d'erreur de type.
4. Les 5 fichiers JSON parsent ? (`node -e "JSON.parse(require('fs').readFileSync('src/i18n/locales/<code>.json','utf8'))"`)

## 4. Workflow git

- Toujours créer une branche feature depuis `main` (`feat/xxx`, `fix/xxx`).
- Commit, push la branche, puis `git merge --no-ff` dans `main` + push
  `main`. Pas de commit direct sur `main`.
- Message de commit en français, style `type(scope): résumé`.

## 5. Où trouver quoi

- **API client** : `frontend/src/api/client.ts` — `api.get / post / put / delete`
  avec option `auth: true` pour joindre le token admin.
- **i18n** : `frontend/src/i18n/` — `index.ts` init + 5 fichiers de locale.
- **Modals & toasts** : `frontend/src/components/{ConfirmProvider,ToastProvider}.tsx`.
- **Composants publics vs admin** :
  - Public : `pages/{Home,Players,PlayerProfile,ArticleDetail,Actualites,APropos,Contact,NotFound,PublicPresentation,Placeholder,legal/*}.tsx`
  - Admin : `pages/admin/*` et `components/{Scouting,admin,tutorials}/*`,
    `components/{BenchmarksEditor,ClipsGalleryAdmin,PresentationPreview,StatsImportModal,PlayerMultiSelect,PlayerSingleSelect,PlayerComparisonTable,Pdf*,TagPicker,Tutorial*,ClipAnnotator}.tsx`.
- **Backend Laravel** : `backend/` — modèles Eloquent, migrations, controllers
  sous `app/Http/Controllers/{Api,Api/Admin}/*`.

## 6. Comptes de démo

Admin de test local : `admin@rene-football.test` / `admin1234`. Créé par
[`DemoAccountsSeeder`](backend/database/seeders/DemoAccountsSeeder.php),
auto-invoqué par `DatabaseSeeder` **uniquement en `APP_ENV=local`**. Le
seeder throw une exception si on tente de le lancer en production —
l'admin prod se crée manuellement via tinker avec un mot de passe fort
(cf [DEPLOYMENT.md](DEPLOYMENT.md) §2).

Rôles du back-office (`users.role`, cf `User::ROLES`) : **fondateur** (tout, et
**seul** à lire les messages de contact — confidentiels, même pour le superadmin —
et à attribuer le rôle fondateur ou toucher un compte fondateur), **superadmin** (tout sauf les
messages + page Membres, seul à ajouter / modifier / supprimer des comptes), **admin**
(sans Scouting ni Data analyse), **scout** (Scouting, sans Data analyse),
**analyst** (Data analyse, sans Scouting). Le tableau de bord sportif est
visible par tous. Côté API : middleware `role:superadmin,scout` (le fondateur
passe partout ; `role:fondateur` = lui seul) ; côté SPA : `usePermissions()` /
`<RequirePermission>` (`frontend/src/auth/permissions.tsx`, permission `messages`).

`admin@` est superadmin. `fondateur1234` (`fondateur@rene-football.test`) est le
fondateur. Autres comptes de démo : `chef1234`, `youth1234`,
`scout1234` (rôle scout, emails `chef@` / `jeunes@` / `scout@rene-football.test`),
`data1234` (data analyste, `analyste@`), `agence1234` (admin, `agence@`).
