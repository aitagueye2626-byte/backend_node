# Backend Cours-Alygne Auth

## Stack

Node.js 22.12+, TypeScript strict, Express 5, Sequelize 6, MySQL (PostgreSQL en option), Zod, JWT, bcryptjs, Nodemailer, Pino, Swagger, Vitest et Supertest.

## Installation

~~~bash
cp .env.example .env
npm ci
npm run db:create
npm run db:migrate
npm run db:seed
npm run dev
~~~

## Scripts

| Commande | Rôle |
|---|---|
| npm run dev | serveur avec rechargement |
| npm run typecheck | vérification TypeScript |
| npm test | tests sans MySQL |
| npm run build | compilation production |
| npm run validate | typecheck + tests + build |
| npm run db:migrate | applique les migrations |
| npm run db:migrate:undo | annule le dernier lot |
| npm run db:seed | insère les comptes démo |
| npm run db:seed:catalog | ajoute les cours de démonstration au catalogue |
| npm run auth:cleanup | purge les anciennes données après `npm run build` |
| npm run auth:cleanup:dev | exécute le nettoyage directement en développement |

## Architecture d’un module

~~~text
route → validation/middlewares → controller → service → repository → model → MySQL
~~~

Le contrôleur ne porte pas les règles métier. Les repositories concentrent Sequelize. Les services contrôlent les scénarios d’authentification.

Le catalogue public affiche uniquement les cours publiés. Après avoir exécuté les migrations
et le seed initial, `npm run db:seed:catalog` ajoute des cours de démonstration avec un module
et des leçons pour chacun.

## Variables mail

En développement, MAIL_DRIVER=log affiche les liens de vérification et de reset dans le terminal. Pour un SMTP réel :

~~~env
MAIL_DRIVER=smtp
MAIL_HOST=smtp.example.com
MAIL_PORT=587
MAIL_SECURE=false
MAIL_USER=...
MAIL_PASSWORD=...
MAIL_FROM=Cours-Alygne <no-reply@example.com>
~~~

AUTH_EXPOSE_DEBUG_TOKENS=true ajoute les tokens à la réponse en développement pour faciliter Postman. Le démarrage de production refuse cette option.

`TRUST_PROXY=false` convient en local. Derrière un reverse proxy maîtrisé, indiquez le nombre exact de sauts de confiance (souvent `TRUST_PROXY=1`) afin que l’adresse IP et les limiteurs restent fiables. Les limites de connexion sont calculées par couple réseau/identité, ce qui permet à une classe de 30 apprenants de partager la même connexion Internet.

## Règles de jetons

- access token : court, signé, contient sub, sid, ver et type=access ;
- refresh token : long, signé, contient sid, jti et ver, une seule utilisation avant rotation ;
- base : seulement le SHA-256 du refresh token ;
- auth_version invalide immédiatement les anciens access tokens ;
- la rotation compare aussi ver à auth_version pour invalider les anciens refresh tokens ;
- un ancien refresh token réutilisé révoque sa famille.
- context_hash lie chaque token de vérification ou de reset à l’état visé du compte.

## Déploiement

Le déploiement réel (Render + Vercel + Supabase) est documenté en détail dans
[DEPLOY.md](./DEPLOY.md) : variables d'environnement exactes, pooler Supabase, migrations,
configuration du front et table de dépannage des erreurs déjà rencontrées.

~~~bash
npm ci
npm run build
npm run db:migrate
NODE_ENV=production npm start
~~~

TypeScript et `sequelize-cli` font partie des `dependencies` : la compilation et les
migrations fonctionnent donc même sur une plateforme qui n’installe que les dépendances
de production (cas de Render).

Variables obligatoires en production : `JWT_ACCESS_SECRET` et `JWT_REFRESH_SECRET`
(32 caractères minimum, différents et aléatoires), `MAIL_DRIVER=smtp` avec `MAIL_HOST`,
`MAIL_PORT`, `MAIL_USER`, `MAIL_PASSWORD`, et `AUTH_EXPOSE_DEBUG_TOKENS=false`. Le
démarrage refuse la configuration sinon, en listant tous les manquements d’un coup.

Pour mettre le service en ligne sans SMTP, posez `ALLOW_LOG_MAIL_IN_PRODUCTION=true` :
le serveur démarre et signale que les e-mails ne partent pas (vérification de compte et
reset de mot de passe seulement journalisés). Sur Render, renseignez également `APP_URL`
et `FRONTEND_URL` avec les URLs publiques — sinon les liens des e-mails et le CORS
restent sur `localhost` — ainsi que `TRUST_PROXY=1` pour que les IP clientes et la
limitation de débit restent fiables derrière le proxy.

Connexion à la base, par ordre de priorité : `DB_DIALECT` (`mysql` ou `postgres`), sinon
le protocole de `DATABASE_URL`, sinon MySQL. Le dialecte n’est plus déduit de `NODE_ENV` :
le projet est écrit pour MySQL (modèles, migrations, seeders) et PostgreSQL s’active
explicitement. Une `DATABASE_URL` (`mysql://…` ou `postgres://…?sslmode=require`) suffit à
tout configurer ; sinon renseignez `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`,
`DB_PASSWORD` et `DB_SSL=true` si le serveur impose TLS. Les migrations utilisent
exactement la même cible que l’API.

Au moindre échec de démarrage, le log `Configuration de démarrage.` rappelle la cible
retenue (hôte, port, base, SSL, dialecte — jamais les secrets) et la ligne
`Impossible de démarrer le serveur.` contient désormais le message d’erreur réel.

### Diagnostic rapide

Dans le Shell Render du service, après `npm run build` :

~~~bash
npm run doctor        # version compilée (dist/scripts/doctor.js)
npm run doctor:dev    # en local, sans build, via tsx
~~~

Le diagnostic vérifie et affiche, sans jamais révéler un secret : la configuration
(secrets JWT, SMTP, LiveKit), la cible de base retenue, la joignabilité du serveur,
la présence des tables métier et le nombre de migrations appliquées. Il se termine
par la liste des points à corriger, et renvoie le code 1 s’il en reste.

`npm run build` compile aussi le script de maintenance. `npm run auth:cleanup` reste donc
disponible après le prune ; `npm run auth:cleanup:dev` est la variante directe avec `tsx`.

## Passage à plusieurs instances

Le store des limiteurs est en mémoire, ce qui convient à l’atelier et à une instance unique.
Avant un déploiement horizontal, utilisez un store partagé comme Redis. Pour une plateforme
critique, regroupez aussi les mutations multi-tables dans des transactions MySQL et livrez les
e-mails via une outbox persistante.


## Lives vidéo

Le direct utilise LiveKit pour transporter la vidéo et l’audio. Configure `LIVEKIT_URL` (adresse WebSocket `wss://…`), `LIVEKIT_API_KEY` et `LIVEKIT_API_SECRET` dans l’environnement du backend. Les clés secrètes ne doivent jamais être copiées dans React.

La migration `20261129120000-create-live-sessions.cjs` crée la session live unique et les demandes de salle d’attente. Applique les migrations avec `npm run db:migrate`. Le formateur peut démarrer un direct sur un cours publié avec l’un des trois accès : apprenants inscrits, lien public direct ou lien public avec acceptation manuelle.
