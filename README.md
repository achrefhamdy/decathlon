# Caméléon — chaque produit mérite sa propre page

> **Nuit de l'Info 2026 · 20ᵉ édition** — Défi Decathlon **« La Description Produit Caméléon (Smart description) »**
> Thème national : *le musée des réussites de l'Humanité, 2006 → 2046*.

| | |
|---|---|
| 🌐 **Démo en ligne** | **http://51.79.172.182:1380** |
| 💻 **Code source** | **https://github.com/achrefhamdy/decathlon** |
| 🎬 **Vidéo de démonstration** | *(lien à ajouter)* |

Caméléon lit une fiche produit Decathlon (le JSON fourni par le défi), comprend **quel genre de produit** c'est, puis compose une page de description dont la **mise en page, le ton, les couleurs, les animations et les fonctionnalités** épousent ce produit — et la personne qui la regarde (débutant, expert, cadeau).

Une paire de chaussettes à 3 € et un vélo gravel à 1 149 € ne devraient jamais partager le même gabarit :

| | Vélo gravel, 1 149 € | Chaussettes, 3 € |
|---|---|---|
| Archétype | `expedition` : achat réfléchi, technique | `sprint` : achat d'impulsion |
| Hero | terrain 3D en courbes de niveau (GLSL), chiffres clés, carte produit inclinable | bloc « électrique » citron, achat en un geste, compteur de lots, pastilles de couleur |
| Sections | histoire → explorateur de specs (14 blocs) → **conseiller de taille construit depuis le tableau de tailles du JSON** → frise de garantie → tests labo → limite 110 kg → notice | bénéfices → 6 927 avis → bandeau 24 sports → lookbook couleurs → pointure → **donut CO₂** → matières |
| Ton | expert, aéré | percutant, compact, majuscules |

---

## 🗺️ Parcours conseillé pour le jury (3 minutes)

1. **Accueil** — la vitrine du musée : le même produit traverse les cinq salles 2006 → 2046. Le « parcours du musée » ouvre un produit directement dans une décennie.
2. **Galerie → Vélo gravel**, puis **Galerie → Chaussettes** : deux pages qui n'ont rien en commun.
3. Sur une page produit : changer le **profil** (Débutant / Expert / Cadeau) → la page se recompose en direct ; ouvrir **« Pourquoi cette page ? »** pour voir chaque décision expliquée.
4. La **machine à remonter le temps** (cadran à gauche) : voyager de 2006 à 2046, avec le cartel du musée pour chaque salle.
5. **Réglages → Moteur IA** : Local (Qwen 2.5 3B), Z.ai (GLM-5.3-FlashX) ou fournisseur personnalisé — puis « Tester la connexion ».
6. **Galerie → Générer** : décrire un article de sport, l'IA rédige une fiche complète au format Decathlon.

---

## 🚀 Lancer le projet

### Option A — Docker (c'est ainsi que tourne la démo)

Prérequis : Docker + Docker Compose. Ollama est facultatif (pour l'IA locale) : `ollama pull qwen2.5:3b`.

```bash
git clone https://github.com/achrefhamdy/decathlon.git cameleon && cd cameleon
cp backend/.env.example backend/.env     # facultatif : GLM_API_KEY=… pour Z.ai
cp .env.example .env                     # ports : PUBLIC_PORT=1380, APP_PORT=1301
docker compose up -d --build
# → http://localhost:1380
```

- `app` : FastAPI, qui sert aussi le front React compilé, écoute uniquement sur `127.0.0.1:1301`.
- `caddy` : seule porte d'entrée publique (`:1380`), compression gzip/zstd, streaming NDJSON sans tampon.
- Réseau `host` pour joindre l'Ollama de la machine sur `127.0.0.1:11434` (jamais exposé).
- Base SQLite et photos dans le volume Docker `cameleon-data` : elles survivent aux mises à jour.

Mise à jour : `git pull && docker compose up -d --build`.

### Option B — Développement local

```bash
# backend (Python 3.12, FastAPI + SQLite)
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python server.py                 # http://127.0.0.1:8000   (--reload pour le dev)

# frontend (Node 22, React + Vite)
cd frontend
npm install
npm run dev                      # http://localhost:5173 (proxy /api → :8000)
# ou : npm run build, puis `python server.py` seul sert toute l'application
```

### Configuration (`backend/.env`)

| Variable | Rôle | Défaut |
|---|---|---|
| `OLLAMA_URL`, `OLLAMA_MODEL` | IA locale | `http://localhost:11434`, `qwen2.5:3b` |
| `GLM_API_KEY`, `GLM_MODEL` | IA Z.ai (clé **côté serveur uniquement**) | —, `glm-5.3-flashx` |
| `GLM_BASE_URL` | point d'accès Z.ai | `https://api.z.ai/api/paas/v4` |
| `OPENAI_COMPAT_URL/KEY/MODEL` | fournisseur compatible OpenAI par défaut | — |
| `GLM_IMAGE_MODEL`, `BRAVE_API_KEY` | agent d'images | `cogview-4-250304`, — |
| `ALLOW_PRIVATE_URLS` | autoriser des URL locales pour le fournisseur personnalisé | `1` en local, `0` dans Docker |

Sans aucune clé, tout fonctionne : le moteur de règles compose les pages, hors ligne et instantanément.

---

## ✨ Fonctionnalités

- **Pages adaptatives par produit et par visiteur** (Auto / Débutant / Expert / Cadeau). Les sections glissent vers leur nouvelle place.
- **Musée 2006 → 2046** (thème national) : chaque page produit est exposée dans la « salle » d'une décennie du web.
  - **2006 Web 2.0** : boutons gel, reflets sur sol mouillé, Lightbox, nuage de tags.
  - **2016 Material** : parallaxe bichrome, Stories, bouton flottant, ondes.
  - **2026** : verre, 3D temps réel, IA.
  - **2036 informatique spatiale** *(prédiction)* : panneau flottant en profondeur, faisceau de scan, points chauds auto-annotés, **passeport numérique du produit construit à partir des vraies données**.
  - **2046 régénératif** *(prédiction)* : le produit devient une mémoire de particules WebGL qui s'efface au défilement, ligne de vie de l'objet.
  - Machine à remonter le temps avec transition « warp » et cartel de musée. Les nouveaux produits tournent entre les salles.
- **Trois moteurs IA au choix** : local (Ollama, Qwen 2.5 3B), Z.ai (famille GLM, prix affichés, GLM-5.3-FlashX recommandé), ou tout fournisseur compatible OpenAI (OpenAI, Mistral, Gemini, Grok, Kimi, DeepSeek, OpenRouter, Groq, LM Studio) avec récupération de la liste des modèles.
- **Génération** : décrire un article, l'IA écrit une fiche complète au format Decathlon (étiquetée « démo IA », sans faux avis).
- **Clipper Decathlon** : un favori à glisser dans la barre du navigateur. Sur une page decathlon.fr / .tn, il lit les données schema.org (nom, prix + devise, marque, couleur, note) et les photos, puis les importe dans Caméléon.
- **Agent d'images** : déposer des photos, des fichiers ou des liens, ou laisser un agent identifier le produit et trouver des images (génération GLM CogView, recherche Brave limitée au CDN Decathlon, Openverse).
- **Panier** avec animation « vers le panier » et totaux multi-devises (EUR, TND…). **Studio 3D** : les photos sur un anneau ou en vue éclatée.
- Mode invité par défaut, compte facultatif (les produits invités sont rattachés au compte à la connexion).
- Réglages : thème clair / sombre / système, FR / EN, mouvement réduit, qualité 3D, curseur, grain, défilement fluide.
- Palette de commandes ⌘K, raccourcis ⇧D (thème) et ⇧L (langue).
- Accessibilité : respect de `prefers-reduced-motion`, repli 2D quand la 3D est désactivée, focus visibles, navigation clavier (le cadran temporel se pilote aux flèches).

## 🏗️ Architecture

```
product.json ─► normalize ─► profiler (règles) ─► PageSpec (JSON) ─► rendu React
                              gamme de prix,        ▲                 14 modules de section,
                              technicité,           │                 3 variantes de hero,
                              preuve sociale,       │                 5 salles d'époque
                              éco, variantes…       │
                                                    └─ directeur artistique IA (facultatif) :
                                                       choisit et ordonne les sections,
                                                       écrit le texte À PARTIR DES SEULS FAITS du produit,
                                                       sortie validée par schéma, repli sur les règles si invalide
```

| Dossier | Contenu |
|---|---|
| `backend/app/profiler.py` | scoring déterministe : gamme de prix (avec conversion de devise), technicité, preuve sociale, éco, variantes → archétype + thème |
| `backend/app/spec.py` | composition de la `PageSpec` par règles, et par IA avec validation Pydantic |
| `backend/app/llm.py` | client unique Ollama / Z.ai / compatible OpenAI, extraction JSON robuste |
| `backend/app/media.py`, `net.py` | agent d'images, import, protection SSRF |
| `frontend/src/product/` | rendu des pages, sections, salles d'époque (`eras/`) |
| `frontend/src/three/` | shaders GLSL : terrain, orbe, mémoire de particules |
| `data/` | les deux fiches Decathlon fournies (vélo, chaussettes) |

**Stack** : FastAPI · SQLite · httpx · Pydantic · React 19 · Vite · Tailwind 4 · Three.js / React Three Fiber (shaders GLSL maison) · GSAP ScrollTrigger · Lenis · Motion · Zustand · Docker · Caddy

---

## 💬 Commentaires sur la réalisation

### Choix techniques

- **Les règles d'abord, l'IA ensuite.** Le cœur est un moteur de règles déterministe : instantané, gratuit, hors ligne et **explicable** (panneau « Pourquoi cette page ? »). L'IA vient en option comme directeur artistique. Une page n'est jamais cassée par une IA qui se trompe.
- **Une `PageSpec` comme contrat.** Le backend ne produit pas de HTML mais une description JSON de la page (sections, ordre, ton, thème, époque). Le frontend est un simple moteur de rendu. On peut ainsi brancher n'importe quel moteur (règles, Qwen local, GLM…) sans toucher à l'affichage, et mettre les résultats en cache.
- **IA ancrée dans les faits.** Le prompt ne fournit que les données du produit. La sortie est validée par schéma : sections inconnues supprimées, sections oubliées ajoutées, textes tronqués. L'IA ne peut pas inventer un avis ou une caractéristique.
- **Fidèle au format Decathlon.** Le profilage lit directement le JSON réel (tableaux de tailles, garanties, tests labo, CO₂, avis), ce qui permet de l'intégrer au catalogue comme un service API-first.
- **Un seul processus en production.** FastAPI sert l'API et le front compilé. Avec Docker et Caddy, le déploiement tient en une commande.
- **Le thème national comme principe de design, pas comme décor.** Chaque salle du musée est un vrai système de design de son époque, appliqué à la même fiche produit. C'est la démonstration la plus parlante de l'idée « caméléon » : mêmes données, autre page.

### Usage de l'IA

**Dans le produit :**
- composition des pages (choix et ordre des sections, ton, rédaction) ;
- génération de fiches produit depuis une description ;
- choix de la salle d'époque ;
- agent d'images (identification du produit, génération CogView).

Trois fournisseurs au choix : un petit modèle **local** (Qwen 2.5 3B via Ollama, aucune donnée ne sort de la machine), **Z.ai GLM-5.3-FlashX** (rapide, peu coûteux, fiable en JSON structuré), ou n'importe quelle API compatible OpenAI.

**Pendant le développement :** j'ai travaillé en solo avec un assistant de code IA (Claude Code) pour accélérer :
- l'écriture des composants ;
- les shaders ;
- la mise en place Docker ;
- la revue de sécurité.

Les décisions de conception m'appartiennent : le concept caméléon, le découpage du musée en salles de 10 ans, les choix de fournisseurs IA et l'expérience visée. Chaque fonctionnalité a été testée dans le navigateur, captures d'écran à l'appui.

### Difficultés rencontrées

- **Decathlon bloque les robots** (défi Cloudflare sur decathlon.fr / .tn). Plutôt que de contourner la protection, le « clipper » s'exécute dans le navigateur de l'utilisateur, sur la page qu'il consulte déjà, puis transmet les données à Caméléon.
- **Fiabilité d'un modèle de 3B paramètres.** Qwen 2.5 3B renvoie parfois un JSON incomplet. D'où l'extraction JSON tolérante, la validation Pydantic et le repli systématique sur les règles.
- **Devises.** 899 TND n'est pas 899 € : sans conversion, un produit tunisien passait pour « premium ». Les gammes de prix utilisent désormais l'équivalent en euros.
- **Sécurité des clés.** Une clé API saisie dans le navigateur reste visible dans les outils de développement, et une URL fournie par le client pouvait recevoir la clé du serveur. Désormais :
  - la clé Z.ai reste côté serveur et n'est envoyée qu'aux points d'accès officiels ;
  - les URL privées ou locales sont refusées (protection SSRF) ;
  - les anciennes clés stockées dans le navigateur sont effacées.
- **Déploiement en HTTP sur un VPS partagé** (ports 1300–1399, pas de 80/443, donc pas de HTTPS automatique). `crypto.randomUUID()` n'existe qu'en contexte sécurisé et bloquait l'inscription. Il a été remplacé par un générateur basé sur `crypto.getRandomValues()`.
- **Performance 3D.** Plusieurs scènes WebGL et animations au défilement : niveau de qualité réglable (haute / basse / désactivée), repli 2D et respect du mouvement réduit.
- **Images « teintées » en WebGL.** Les photos d'autres domaines ne peuvent pas être échantillonnées en particules. Elles sont donc importées sur le serveur, avec un repli visuel si l'échantillonnage échoue.

### Limites et pistes

- Démo servie en HTTP (contrainte du VPS partagé) : un nom de domaine avec HTTPS est la prochaine étape.
- Les salles 2036 et 2046 sont des **prédictions**, clairement signalées comme telles.
- Les fiches générées par l'IA sont des démonstrations, pas de vrais produits Decathlon.

---

*Construit en une nuit pour la Nuit de l'Info 2026. Les données produit et la marque Decathlon appartiennent à Decathlon ; ce projet est une démonstration réalisée dans le cadre du défi.*
