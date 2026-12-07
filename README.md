# Clé Valeur — PWA GitHub Pages

Interface statique publiée à https://angstik.github.io/testdw/. Les fichiers de `public/` sont les seuls publiés par GitHub Actions. Le service worker met en cache l’interface, pas les données ; les opérations exigent Internet.

## Back-end et authentification

Le back-end privé est le site ChatGPT existant `cle-valeur-qr.weden67.chatgpt.site`, qui utilise D1 et la connexion ChatGPT. L’utilisateur doit avoir été invité sur ce site. Le navigateur ouvre une fenêtre sur `/bridge` : après authentification, elle communique avec la PWA par `postMessage` puis appelle l’API du back-end depuis sa propre origine. La passerelle vérifie explicitement l’origine de la PWA ainsi que la fenêtre émettrice ; aucun jeton ni secret n’est embarqué dans ce dépôt public. L’accès à l’application par fenêtre peut être bloqué par le navigateur ou une politique d’entreprise.

Le code de la passerelle déployée est reproduit dans `backend/bridge.tsx` ; il appartient au projet hébergé ChatGPT Sites et n’est pas exécuté par GitHub Pages. L’API et la base demeurent hébergées séparément. Le prénom est déduit du premier mot du nom transmis au serveur ; il est facultatif. Les données sont partagées entre utilisateurs autorisés connaissant les clés.

## Installation

Sur ordinateur, utiliser l’icône d’installation du navigateur. Sur iOS, ouvrir dans Safari, puis Partager > Sur l’écran d’accueil. Il faut autoriser les fenêtres contextuelles pour les opérations si le navigateur les bloque.

`backend/api/route.ts`, `backend/db/` et `backend/migrations/` documentent le code déployé ; pour le modifier, les replacer dans le projet Sites aux chemins `app/api/entries/`, `db/` et `drizzle/` puis suivre le processus de migration et de déploiement Sites. Ils ne constituent pas une application serveur autonome sur GitHub Pages.

## Images et suppression

Les images PNG, JPEG, GIF et WebP peuvent être sélectionnées ou collées et sont stockées en URL data base64 (1 000 000 octets maximum après encodage). Si nécessaire, elles sont réduites et converties en WebP lorsque le navigateur le permet, sinon en PNG ; un GIF animé réduit devient une image fixe. Une paire retrouvée peut être supprimée après confirmation. Le serveur compare une empreinte SHA-256 de l’adresse fournie par la plateforme pour le compte connecté à celle du créateur, sans renvoyer ni l’adresse ni son empreinte au navigateur. Les anciennes paires sans empreinte exigent une seconde confirmation. Les empreintes restent des données potentiellement identifiantes.

La version affichée en bas de page est cliquable : une première action vérifie la version publiée et, si nécessaire, une seconde installe la mise à jour.
