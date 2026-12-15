1-donner dans l'ordre tout les middleware  traverser par une requete valide  POST vers /api/register depuis app.ts jusqu'au controller
dans app.ts on vois les middleware dans cette ordre:

app.disable('x-powered-by')
app.set('trust proxy', env.TRUST_PROXY)
app.use(requestId)
app.use(pinoHttp({ logger }))
app.use(helmet())
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }))
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: false }))
app.use(
  createRateLimiter({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit: env.RATE_LIMIT_MAX,
    keyGenerator: generalRateLimitKey,
  }),


auth.controller.ts (AuthController.register)

2-Expliquer pourquoi authenticate n'est pas executer 
    Le middleware authenticate n'est pas exécuté pour register car la route est déclarée avant l'application globale authRouter.use(authenticate) c'est parce ue l'ordre est tres important 

3- pour cette requete (/register) donner les valeur recu par AuthService.register()
 {
    "name":"   awa ndiaye  ",
    "email": "AWA@EXAMPLE.COM",
    "password":"passer1234",
    "password_confirmation": "passer1234",
    "role":"admin",
}

L'email "AWA@EXAMPLE.COM" devient "awa@example.com" (minuscules + trim).
Le nom "   awa ndiaye  " devient "awa ndiaye" (espaces en trop supprimés).
Le role "admin" est ignoré par zod 


4-expliquer ce qui arrive au champs role et pourquoi le compte crer reste un compte apprenant
Le role "admin" est ignoré par zod;la valeur "admin" envoyée par le client n'est jamais reçue par le serveur

5- Citer les 4tables normalement alimenter apres une inscription reussit et pour chaque table on'a quel genre de donner crypter ou non

 users (Mot de passe Hachée)-one_time_tokens ( Token hachée)-refresh_tokens(Token hachée)-auth_audits(Email hachée) ;


6- pouquoi findByEmail() ne sufit il pas a garantir l'uniciter de l'email quel autre protection existe et quel erreur peutt-elle produire

Si deux requétes POST/register arrive en mm temps pour le mm email les deux requete appel la fonction et passent car elle ne verifie pas la base de donnee

pour la protection on a Validation schema Zod pour normalise le email avant d'entrer dans la base de donee le  service AuthService.register() vérifie explicitement si l'email existe déja avant de créer

Si l'email existe deja, le service lance une ConflictError;

7-apres une inscription reussit, le terminal dois afficher un log structurer contenant uniquement:
-l'identifiant du compte
-le nom du compte
-le message nouveau compte creer

contrainte :
-aucun log si l'inscription echoue
-aucun mot de passe email ou jetons dans ce log
-utiliser le logger du projet pas de console.log

solution:
auth.service.ts ligne 80-85

8-la reponse 201 created doit contenir Location:/api/users/{id-nouvelle-utilisateur}

solution:
    Dans src/modules/auth/auth.controller.ts modifier la methode register() y ajouter response.location(`/api/users/${result.user.id}`) avant le return(ligne 29);

9-Toutes les reponses creer par sendSuccess() doivent inclure l'identifiant deja placer dans l'entete x-request-id:
{
    "successs":true,
    "data":{},
    "requeste":"id",
}

reponse :
La fonction lit l'en-tete x-request-id qui a été défini par le middleware requestId en début de chaine (dans src/middlewares/request-id.ts)

10-

----------------Tout sur /api/register (Inscription)------------

 Middlewares traversés (13 étapes)
 1. app.disable('x-powered-by')
 2. app.set('trust proxy', ...)
 3. app.use(requestId) — ajoute l'en-tête x-request-id
 4. app.use(pinoHttp) — initialise le logger
 5. app.use(helmet) — sécurité HTTP
 6. app.use(cors) — autorise le frontend
 7. app.use(express.json) — parse JSON
 8. app.use(express.urlencoded) — parse URL-encoded
 9. rate-limit global — limite globale par IP
10. [registerLimiter] — limite spécifique inscription (60/15min)
11. [validateBody(registerSchema)] — validation Zod
12. [asyncHandler] — gestion des erreurs async
13. AuthController.register — contrôleur métier



ajouter X-API-Version a toute les reponses y compris Erreur et 404( mettre dans env appVersion )

 on doit creer un nouvelle enpoind qui affiche l'ensembles des cours  sur localhost/test/courses  l'ensemble des cours  doit y etre afficher avec pagination le endpoint ne neccessite pas d'authentification et la pagination par defaut dans chaque page on doit avoir deux cours  
{
 success:true,
 courses:[]; a la place de data,
 extra (a la place de meta){
    page:...,
    per_page:...,
    total:...,
    total_pases:....,
 }
 user:{}
 }

 on dois faire une recherche une cours sur la barre de navigation ( la recherche concerne le titre)


 on ajoute la colone category dans cours
  category="Dev","Data","Other" c'est un ennum sur les filtrer on doit aussi ajouter category


127.0.0.1/test/courses/idCours/enrols
le retour doit etre
bady:{
    id:IdCoure
    idEtudients:[1,2,3,4......(les ids des etudiant qui sont rattacher au course)],
}
Response:{
    success:true,
    message:"N(LE NOMBRE d'etudiants etudiants ajoutes au cours nomducours)"
}
il faut savoir que c'est l'admin qui peux le faire et le teacher si c'est son cours