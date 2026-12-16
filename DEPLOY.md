# Déploiement

Ce document décrit la mise en production réelle du projet : front sur **Vercel**, API sur **Render**,
base **PostgreSQL Supabase**. Il consigne les valeurs, les commandes et les pièges déjà rencontrés,
pour que le prochain déploiement ne coûte pas trois soirées.

---

## 1. Architecture en production

```
Navigateur
   │  https://cours-en-ligne-silk.vercel.app        (front React/Vite, Vercel)
   ▼
API Express  ──►  https://backend-node-2b8i.onrender.com/api   (Render, plan gratuit)
   │                    │
   │                    └── PgBouncer : aws-1-eu-west-1.pooler.supabase.com:5432
   ▼                                        (IPv4 — obligatoire, voir §4)
PostgreSQL Supabase — projet absmrzfzguwcgejximzp, base `postgres`, schéma `public`
```

| Composant | URL / identifiant |
|---|---|
| API (Render) | `https://backend-node-2b8i.onrender.com` — service `srv-dcgi6ndbedkc73bfs4sg` |
| Docs Swagger | `https://backend-node-2b8i.onrender.com/api/docs` |
| Health | `https://backend-node-2b8i.onrender.com/api/health` |
| Front (Vercel) | `https://cours-en-ligne-silk.vercel.app` |
| Base (Supabase) | projet `absmrzfzguwcgejximzp`, région **AWS eu-west-1** (Irlande) |

> `cours-alygne-auth.onrender.com` n'est **pas** ce service : il appartient à un autre déploiement
> et renvoie 404.

---

## 2. Variables d'environnement Render

### Obligatoires

| Variable | Valeur |
|---|---|
| `NODE_ENV` | `production` |
| `DB_DIALECT` | `postgres` |
| `DB_SSL` | `true` |
| `DB_HOST` | `aws-1-eu-west-1.pooler.supabase.com` |
| `DB_PORT` | `5432` |
| `DB_NAME` | `postgres` |
| `DB_USER` | `postgres.<project-ref>` — soit `postgres.absmrzfzguwcgejximzp` |
| `DB_PASSWORD` | mot de passe de la base (jamais la clé `anon`) |
| `JWT_ACCESS_SECRET` | ≥ 32 caractères aléatoires |
| `JWT_REFRESH_SECRET` | ≥ 32 caractères, **différent** du précédent |
| `APP_URL` | `https://backend-node-2b8i.onrender.com` |
| `FRONTEND_URL` | `https://cours-en-ligne-silk.vercel.app` |
| `TRUST_PROXY` | `1` |
| `AUTH_EXPOSE_DEBUG_TOKENS` | `false` |

`APP_URL` et `FRONTEND_URL` **ne doivent pas finir par un `/`** : le code les normalise, mais une
valeur propre évite un double slash dans l'URL Swagger. `FRONTEND_URL` est l'origine CORS exacte :
un slash final fait rejeter toutes les requêtes du navigateur.

### Dérogation mail (temporaire)

| Variable | Valeur | Effet |
|---|---|---|
| `ALLOW_LOG_MAIL_IN_PRODUCTION` | `true` | la production démarre sans SMTP ; les e-mails de vérification et de reset sont **journalisés, pas envoyés** |

À supprimer dès qu'un SMTP existe, et remplacer par `MAIL_DRIVER=smtp` + `MAIL_HOST`, `MAIL_PORT`,
`MAIL_USER`, `MAIL_PASSWORD`, `MAIL_FROM`. Sans l'un des deux, le démarrage est refusé.

### Direct vidéo (LiveKit)

Le module live n'est utilisable que si ces quatre variables existent **sur l'hébergeur** :

| Variable | Valeur |
|---|---|
| `LIVEKIT_URL` | `wss://<projet>.livekit.cloud` |
| `LIVEKIT_API_KEY` | clé du projet LiveKit |
| `LIVEKIT_API_SECRET` | secret associé |
| `LIVE_FEATURE_ENABLED` | **facultative** — voir ci-dessous |

`LIVE_FEATURE_ENABLED` n'est pas une condition d'activation à elle seule :

| Valeur | Effet |
|---|---|
| absente | mode automatique : le direct s'active dès que les trois clés LiveKit sont présentes |
| `false` | interrupteur d'arrêt, même si les clés existent |
| `true` | activé (les clés restent obligatoires) |

Conséquence pratique : une variable `LIVE_FEATURE_ENABLED=false` traîne souvent dans un
environnement alors que les clés sont correctement renseignées — le direct reste alors coupé et
`/api/live/status` renvoie `featureEnabled: false, credentialsConfigured: true, autoEnabled: false`.
C'est le signe qu'il faut passer la variable à `true` **ou la supprimer**.

Elles peuvent déjà être présentes dans le `.env` local — un serveur local qui fait
fonctionner le direct ne prouve rien pour la production : c'est l'environnement Render qui
compte. Diagnostic immédiat :

```bash
curl -s https://backend-node-2b8i.onrender.com/api/live/status
# {"success":true,"data":{"featureEnabled":true,"credentialsConfigured":true,"ready":true}}
```

Tant que `ready` vaut `false`, les routes `/api/live/*` répondent **503** avec le code
`LIVE_DISABLED` (variable absente) ou `LIVE_NOT_CONFIGURED` (clés manquantes), et le front
masque l'entrée de menu en affichant l'état correspondant.

Diagnostic en une commande, sans Shell et sans jeton :

```bash
npm run live:check
# • Service démarré — 2026-12-16T00:19:29Z (uptime 76 min)
# ✗ /api/live/status — absent : le serveur exécute une version antérieure du code
# ✗ Module live absent — le routeur n'est pas monté : la variable n'était pas true au démarrage
# Verdict : code antérieur
```

Le script distingue les trois causes possibles : code trop ancien (404 sur `/api/live/status`),
variable absente au démarrage (404 sur `/api/live/current`), module monté mais clés LiveKit
manquantes (503 avec un code explicite). Il renvoie le code 1 tant que le direct n'est pas
opérationnel, et affiche l'heure de démarrage du service pour recouper avec un `Save` dans Render :
un service qui n'a pas redémarré n'a pas pris les nouvelles variables.

### Autres optionnelles

`RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MS`, `DB_LOGGING`.

### Alternative : une seule variable

Au lieu des `DB_*`, une URL complète suffit — elle est prioritaire :

```
DATABASE_URL=postgresql://postgres.absmrzfzguwcgejximzp:<mot-de-passe>@aws-1-eu-west-1.pooler.supabase.com:5432/postgres
```

Elle doit être collée **en une seule ligne, complète**. Une valeur tronquée (`postgresql`) est
détectée, journalisée, puis ignorée au profit des `DB_*`.

---

## 3. Déployer le backend

```bash
cd backend-socle-auth-node
npm ci
npm run validate        # typecheck + 80 tests + build
git push origin main    # Render redéploie automatiquement
```

`npm run build` écrit dans `dist/`, servi par `npm start` (`node dist/src/server.js`).
`typescript`, `sequelize-cli` et les `@types/*` nécessaires sont dans `dependencies` : le build et
les migrations fonctionnent même quand la plateforme n'installe que les dépendances de production.

---

## 4. Base de données

### Pourquoi le pooler et pas l'hôte « direct »

`db.<ref>.supabase.co` n'expose qu'une adresse **IPv6**, injoignable depuis Render (egress IPv4)
comme depuis la plupart des réseaux domestiques → `ENETUNREACH`. Le pooler `aws-1-eu-west-1` publie
de l'IPv4 et pointe sur la même base.

- région du projet : **AWS eu-west-1** (déduite du préfixe IPv6 `2a05:d018::/35`)
- génération : **`aws-1`** (les projets récents utilisent `aws-1-<region>` ; `aws-0` répond
  `tenant/user … not found` pour ce projet)
- l'utilisateur doit inclure la référence du projet : `postgres.<project-ref>`
- SSL obligatoire chez Supabase (`DB_SSL=true`)

### Migrations et données

Le plan gratuit Render n'a **pas de Shell** : on exécute les migrations depuis un poste local, qui
atteint le pooler en IPv4.

```bash
export DATABASE_URL='postgresql://postgres.absmrzfzguwcgejximzp:<mot-de-passe>@aws-1-eu-west-1.pooler.supabase.com:5432/postgres'
export DB_SSL=true

npm run db:migrate     # 13 migrations, compatibles MySQL et PostgreSQL
npm run db:seed        # données de démonstration, rejouables
npm run doctor         # diagnostic complet : cible, tables, migrations
```

Les seeders sont **idempotents** : ils recherchent utilisateurs par email, cours par titre et
inscriptions par paire `(userId, courseId)`. Aucun identifiant n'est imposé à la base — sinon la
séquence `courses` se désynchronise et la création de cours échoue sur une collision de clé.

Comptes de démonstration : `admin@`, `teacher@`, `learner@`, `student1..5@`, `teacher.math|phys|chem@`
en `cours-alygne.test`, mot de passe défini dans `seeders/20261110000100-demo-users.cjs`, tous
pré-vérifiés.

---

## 5. Déployer le front

1. **Vercel → Settings → Build & Deployment → Root Directory** = `React`.
2. **Settings → Environment Variables** (type *Public*, l'avertissement « Remove the public framework
   prefix » est attendu) :

   ```
   VITE_API_URL=https://backend-node-2b8i.onrender.com/api
   ```

3. **Redeploy** : Vite inscrit la valeur au moment du build.
4. L'origine `https://cours-en-ligne-silk.vercel.app` doit correspondre **exactement** à
   `FRONTEND_URL` côté API (pas de slash, `www` identique).
5. **Routage SPA** : l'application utilise `BrowserRouter`. Sans réécriture, ouvrir ou recharger
   `/login` renvoie un 404 de Vercel. `vercel.json` (à la racine du dépôt et dans `React/`) réécrit
   toute route vers `index.html` ; les fichiers de `assets/` restent servis normalement.

> Un `git push` ne garantit pas qu'un nouveau build soit produit : si le déploiement en ligne porte
> un ancien commit, l'ancien bundle continue d'être servi. Vercel → *Deployments* indique le commit
> et le statut.

### Déploiement en ligne de commande

Le projet Vercel du front est `cours-en-ligne`, framework `vite`, **Root Directory = `React`**. Un
déploiement non interactif se lance **depuis la racine du dépôt**, jamais depuis `React/` : la CLI
ajoute elle-même le Root Directory et chercherait `React/React`.

```bash
cd frontend                                     # racine du dépôt, pas React/
VERCEL_ORG_ID=team_<id> VERCEL_PROJECT_ID=prj_<id> \
  npx -y vercel@latest deploy --prod --yes --archive=tgz --token="$VERCEL_TOKEN"
```

Un déploiement réussi affiche `▲ Aliased https://cours-en-ligne-silk.vercel.app`. Contrôle :

```bash
curl -s https://cours-en-ligne-silk.vercel.app/ | grep -oE '/assets/[^"]+\.js' | head -1
# l'asset doit contenir backend-node-2b8i.onrender.com, et /login doit répondre 200
```

Un token Vercel (`vcp_…`) donne les droits du compte : à révoquer dès qu'il a servi (*Account
Settings → Tokens → Revoke*), et à ne jamais écrire dans un fichier du dépôt.

`src/config/api.js` centralise l'URL : `VITE_API_URL` si définie, sinon l'API de production. Un build
sans variable reste donc fonctionnel, contrairement à un placeholder codé en dur.

Vérifier le bundle réellement servi :

```bash
curl -s https://cours-en-ligne-silk.vercel.app/ | grep -oE '/assets/[^"]+\.js' | head -1
# puis télécharger ce fichier et vérifier qu'il contient backend-node-2b8i.onrender.com/api
# et aucun your-backend-name
```

---

## 6. Diagnostiquer un démarrage

Au boot, une ligne `Configuration de démarrage.` résume la cible retenue — jamais les secrets :

```
{"msg":"Configuration de démarrage.","nodeEnv":"production","port":3000,
 "appUrl":"https://…","database":{"source":"DB_*","dialect":"postgres",
 "host":"aws-1-eu-west-1.pooler.supabase.com","port":5432,"database":"postgres","ssl":true},
 "mailDriver":"smtp","liveEnabled":false,"secretsConfigured":{"access":true,"refresh":true}}
```

Puis, selon le cas : `Connexion PostgreSQL établie.` + `Cours-Alygne Auth API démarrée.`, ou une
ligne `Impossible de démarrer le serveur.` qui contient désormais **la cause réelle et des pistes**.

`npm run doctor` (local ou Render Shell si payant) détaille configuration, cible, joignabilité,
tables métier et migrations appliquées, puis renvoie le code 1 s'il reste des points à corriger.

---

## 7. Dépannage

| Symptôme | Cause | Correctif |
|---|---|---|
| `TS7016 Could not find a declaration file for module 'express'` | dépendances de production seules, `@types/*` en `devDependencies` | `typescript` et les `@types/*` utiles au build sont dans `dependencies` |
| `{"level":60,…,"error":{}}` sans message | pino ne sérialise que la clé `err` | sérialiseur `error` ajouté dans `config/logger.ts` |
| `ERR_INVALID_URL … input: 'postgresql'` | `DATABASE_URL` tronquée | validation + repli sur `DB_*` (`parseConnectionUrl`) |
| `Configuration de production invalide : MAIL_DRIVER doit valoir smtp` | garde-fou mail | SMTP complet, ou `ALLOW_LOG_MAIL_IN_PRODUCTION=true` |
| `ENETUNREACH 2a05:d018:…` | hôte Supabase direct en IPv6 | utiliser le pooler `aws-1-eu-west-1` |
| `tenant/user … not found` | mauvaise région / mauvaise génération de pooler | `aws-1-eu-west-1`, utilisateur `postgres.<ref>` |
| `password authentication failed for user "postgres"` | mauvais `DB_PASSWORD` | *Supabase → Project Settings → Database → Reset database password* |
| `host: 127.0.0.1`, `database: cours_alygne_auth` | `DB_HOST` / `DB_NAME` absentes (valeurs par défaut) | renseigner les `DB_*` ; un avertissement nomme les variables manquantes |
| `type "tinyint" does not exist` | `TINYINT.UNSIGNED` émis tel quel en PostgreSQL | `SMALLINT` en Postgres, `TINYINT.UNSIGNED` conservé en MySQL |
| insérer `scheduled` dans `live_sessions` échoue | ENUM PostgreSQL non extensible par `changeColumn` | `ALTER TYPE … ADD VALUE IF NOT EXISTS 'scheduled'` |
| `Routes HEAD / introuvable` sur `/` | pas de route racine (normal) | utiliser `/api/health` ou `/api/docs` |
| CORS refusé dans le navigateur | `FRONTEND_URL` avec `/` final ou origine différente | origine exacte, sans slash, puis Save |
| `Impossible de charger les cours pour le moment.` (catalogue vide) | **bundle Vercel obsolète** : il appelle encore `your-backend-name.onrender.com/api`, hôte inexistant, donc le `fetch` échoue et le `catch` affiche ce message. L'API, elle, répond normalement | vérifier le bundle réellement servi (§5), puis Vercel → Deployments → *Redeploy* en décochant *Use existing build cache* |
| `Key (id)=(…) already exists` après un seed | ids imposés → séquence désynchronisée | laisser la base générer les ids ; resynchroniser avec `setval(pg_get_serial_sequence(...), max(id)+1, false)` |

---

## 8. Sécurité

- `DB_PASSWORD`, `JWT_*`, `LIVEKIT_API_SECRET` ne sont **jamais** committés (`.env` est ignoré) et ne
  doivent jamais apparaître dans un log : la configuration journalisée ne montre que des booléens.
- Toute valeur ayant circulé hors du coffre (chat, ticket, capture) doit être **régénérée** :
  mot de passe Supabase (*Project Settings → Database*) et clés LiveKit (*Keys → revoke/create*).
- `ALLOW_LOG_MAIL_IN_PRODUCTION=true` est une dérogation : tant qu'elle est active, aucune
  vérification d'adresse ni réinitialisation de mot de passe n'est réellement envoyée.
- Derrière le proxy Render, `TRUST_PROXY=1` est nécessaire pour que la limitation de débit et les IP
  clientes restent fiables.

---

## 9. Limites du plan gratuit

- Pas de **Shell** ni de pre-deploy : migrations et seeds depuis un poste local (voir §4).
- L'instance s'endort après inactivité : le premier appel peut prendre plusieurs secondes.
- Les redémarrages automatiques en cas de crash rejouent le même déploiement : se fier à la ligne
  `Checking out commit …` pour savoir **quelle** version tourne réellement.
