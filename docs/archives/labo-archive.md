# Labo : sujets archivés (nettoyage d'octobre, Jérôme)

Sujets tranchés et en jeu, ou jamais retenus, retirés du labo. Les décisions et les mesures sont celles des notes des variantes ; le code des maquettes est dans l'historique git (avant ce commit : `js/labo-plaques.js`, `labo-barre-temps`, `labo-barre-vie`, `labo-clic-regiment`, `labo-satisfaction`, `labo-hud-ux`, `labo-campagne`, `labo-assaut`, `labo-projections`, `labo-ponts`, `labo-gaz`, `labo-avions`, les maquettes caisses / obus ratés / sapes de `labo-arcade.js`, les sujets du moteur de `labo.js`, et `scripts/mesure-{arbres,cratere,grades,journee,lumiere}-labo.mjs`). Pour rouvrir une idée : `git show <commit-avant>:js/labo.js`.


## Plaques et journal (`plaques`)
- **Les papiers d\'aujourd\'hui** [actuelle, v0.31.1] L'écran de la v0.31 : les boutons du temps et le billet en haut à gauche (sans montre dessinée), les pertes de chaque camp sur une ligne au centre, la carte repliable en haut à droite, une carte par régiment en bas (chevrons d'expérience, barre debout / blessés / tombés) dont la choisie s'ouvre vers le haut, les batteries à jauge de recharge, le carnet de bord au-dessus des cartes. Une maquette peinte à la main, sur le champ en direct.
- **Toutes la même plaque** [ancienne] L'interface d'avant la v0.10.0 sur le champ en direct : l'horloge, la fiche, les morts, les batteries, les régiments choisis sont des plaques identiques (terre, liseré de boue). Rien ne dit ce qui est permanent, ce qui est un ordre, ce qui est une fiche.
- **Trois familles** [ancienne] Non retenu (v0.10.0). Un bandeau d'instruments en haut (le temps, la mission, les morts : permanent, sans cadre) ; des cartes de régiment à liseré bleu et une barre d'effectif (les ordres) ; une fiche encadrée à en-tête plein (ce qu'on ouvre). On distingue l'état de l'action sans lire.
- **Des papiers de campagne** [ancienne] Retenu en v0.10.0, remplacé : la montre de gousset est retirée depuis la v0.30.0 (l'heure est dans le billet). Plus intradiégétique : une montre de gousset pour l'heure, une feuille de situation (papier, lignes, tampon « ébranlé », barre debout / blessés / tombés) pour le régiment, un râtelier d'obus (debout : prêt ; couché : se recharge), des croix au crayon pour les morts.
- **Avec le carnet de bord** [ancienne] Retenu en v0.10.0, la mise en page a changé depuis (v0.19.0, v0.20.0, v0.30.0). Les papiers de campagne, et un carnet de bord : les événements marquants à l'heure où ils arrivent (la préparation d'en face, la sortie, le dernier défenseur, le tronçon perdu), la ligne la plus récente surlignée. La mémoire de la pause active.

## La barre de vie (`barre-vie`)
- **Le duel** [actuelle, v0.33.0] Retenue (v0.33.0), en jeu. Un jeu de combat en un contre un : une barre de chaque côté d'un médaillon (le jour), la vie collée au centre, ce qu'on a perdu qui se vide vers le bord. Aucun chiffre : passez la souris sur un segment (debout, blessés hachuré, tombés). Dessous, les tronçons tenus : soixante-quatre graduations d'os (tenus) ou de terre (perdus), sans couleur de camp.
- **Les biseaux** [sans statut, v0.32.2] Des barres penchées, épaisses, avec un liseré d'os, le nom du camp collé au bord extérieur et un losange (la bataille, 2 sur 11) au centre. Les tronçons en quatre groupes, un par secteur.
- **Le fil du haut** [sans statut, v0.32.2] Des barres fines collées au bord de l'écran, chacune une moitié de la largeur ; le jour pend au centre comme une languette. Presque rien : le champ reste grand (le souci d'un écran de 13 pouces, v0.30.0).
- **Un segment par régiment** [sans statut, v0.32.2] Chaque barre est faite de huit segments, les huit régiments d'un camp : on voit lequel tient et lequel fond. Au survol d'un segment, le régiment (« 3 · Viride : 38 debout · 6 blessés · 12 tombés »). Les tronçons en quatre groupes dessous.
- **Le papier des pertes** [ancienne] Jusqu'à la v0.32 : un papier à deux lignes, une par camp (le nom, une barre, « debout · blessés · tombés », les tronçons tenus en chiffres). Tout est en chiffres : il faut lire pour savoir qui gagne.

## Le clic sur un régiment (`clic-regiment`)
- **Les équerres** [actuelle, v0.33.0] Retenues (v0.33.0), en jeu : la caméra glisse aussi sur le régiment (0,6 s). Quatre coins d'os se referment sur l'emprise du régiment, comme un cadre de sélection qui se dessine ; la carte s'allume un instant.
- **Le fanion** [sans statut, v0.32.2] Un pin numéroté, à la couleur de l'armée, tombe du ciel au-dessus du régiment et rebondit ; la carte se soulève et retombe.
- **Le fil** [sans statut, v0.32.2] Un trait pointillé se déroule de la carte jusqu'au régiment, où un anneau bat deux fois ; on voit d'où l'on vient et où l'on va.
- **Le sonar** [ancienne] En jeu en v0.32.2, remplacé par les équerres en v0.33.0 : un clic sur la carte d'un régiment, la caméra glisse sur lui (0,6 s) ; deux anneaux d'os se resserrent autour de lui, la carte s'enfonce d'un cran. Cliquez une carte du bas.

## La fenêtre d'ordres (`fenetre-ordres`)
- **Le rabat** [actuelle, v0.34.6] Retenu (v0.34.6), en jeu : posé juste au-dessus de la carte du régiment. Le papier est un rabat de carte qui se relève d'un coup, charnière en bas, sur la carte : comme on ouvre un porte-cartes.
- **Le tiroir** [sans statut, v0.33.0] Le papier sort de la carte : il se déplie vers le haut, ancré à elle, en un quart de seconde. On voit d'où il vient.
- **Une seule feuille** [sans statut, v0.33.0] La carte et la fenêtre ne font plus qu'une feuille : la carte s'efface dans le papier de la fenêtre, collée à elle, sans ombre entre les deux, et la feuille se déroule vers le haut. Plus de papier qui flotte.
- **Ligne à ligne** [sans statut, v0.33.0] Le papier est posé d'un coup mais s'écrit : le titre, puis chaque ligne et chaque bouton apparaissent l'un après l'autre, à quelques centièmes d'écart, comme un ordre qu'on rédige.
- **Au régiment** [ancienne] En jeu en v0.34.0 et v0.34.1, remplacée par le rabat en v0.34.6. La fenêtre quitte le bas de l'écran : elle vient près des hommes, juste au-dessus de la boîte de leur nom (v0.34.1 ; la maquette la pose au-dessus de leur emprise), reliée à eux par une pointe, et les suit quand ils marchent. Elle fait un petit bond en arrivant.
- **Elle apparaît d\'un coup** [ancienne] Jusqu'à la v0.33 : un clic sur la carte, et le papier des ordres (le régiment, ce qu'il fait, les formes, Marcher, Regagner, Fiche) est là, posé au-dessus de la carte, sans lien avec elle. Cliquez une carte du bas.

## Le clic sur un bouton (`clic-bouton`)
- **Le rebond** [actuelle, v0.41.3] Retenu (v0.41.3), en jeu : Dès l'appui, le bouton s'enfonce (94 %), puis revient en dépassant un peu (105 %) : 280 ms. Le plus discret et le plus universel ; il dit « j'ai senti ton doigt » avant même que l'ordre parte.
- **Sans retour** [ancienne, v0.40.1] Jusqu'à la v0.41.2 : Ce que le jeu faisait : le bouton s'allume au survol (glaise), et au clic l'ordre part, sans que le bouton lui-même réagisse. Seule la carte d'un régiment s'enfonce de deux pixels (v0.32.2). Une maquette du papier de campagne : les boutons de la fenêtre d'ordres, les batteries, le temps. Le journal sous le papier dit l'ordre reçu.
- **Le tampon** [sans statut, v0.40.1] Une empreinte REÇU, penchée, se plaque sur le bouton et s'efface en une seconde ; le bouton s'enfonce d'un cran. C'est le ton du jeu (les papiers de campagne, le registre) : un ordre se tamponne. Au son, un coup sourd (le jeu est muet pour l'instant).
- **L\'onde** [sans statut, v0.40.1] Un disque de glaise part du point cliqué (le centre au clavier) et remplit le bouton en 460 ms avant de s'éteindre. Le retour dit où l'on a cliqué : utile sur les boutons larges (« Regagner sa tranchée »).
- **Le cran** [sans statut, v0.40.1] Une touche de télégraphe : le bouton a un pied (une ombre de 3 px), descend de 2 px d'un coup, tremble deux fois en deux images, puis remonte. Sans adoucissement (steps) : sec, mécanique, comme un levier.
- **Le maintien** [sans statut, v0.40.1] Un ordre qui compte se tient un quart de seconde : une jauge se remplit au pied du bouton, puis il se retourne (os sur terre) et l'ordre part ; lâché avant, rien ne part. Évite les clics maladroits et donne du poids. Au clavier : Espace ou Entrée tenus. À réserver aux ordres lourds, pas à « Fiche ».

## Un ordre sur un secteur (`ordre-secteur`)
- **Le fanion et la réponse des hommes** [actuelle, v0.41.3] Retenu (v0.41.3), en jeu : en terrain libre, un fanion tombe au point cliqué et se plante pendant que chaque homme lève un « ! » et lance un peu de poussière, du plus près du secteur au plus loin. Sur une tranchée, rien de plus que le clignotement des tronçons. Cliquez un secteur : les régiments 1 et 2 y marchent vraiment.
- **Sans retour** [ancienne, v0.40.1] Jusqu'à la v0.41.2 : Ce que le jeu faisait : les régiments choisis se mettent en marche ; sur une tranchée, ses tronçons clignotent trois secondes (v0.21.0). En terrain libre, rien ne marque le point cliqué. Ici : cliquez un secteur, les régiments 1 et 2 y marchent vraiment (un ordre impossible est refusé à voix haute).
- **Le fanion planté** [sans statut, v0.40.1] Un fanion tombe au point cliqué, rebondit et se plante, la toile se déploie ; un fil pointillé court de chaque régiment au fanion. Le point d'arrivée reste marqué 2,6 s : on voit où l'on a envoyé quelqu'un.
- **L\'onde du secteur** [sans statut, v0.40.1] Trois anneaux partent du point cliqué sur le sol (en perspective) et l'emprise de l'ordre se dessine en pointillés qui défilent. On lit la zone, pas seulement le point (l'emprise est indicative : 46 m sur 18 m).
- **La réponse des hommes** [sans statut, v0.40.1] Chaque homme lève un petit « ! » puis lance un nuage de poussière à ses pieds, du plus près du secteur au plus loin : le régiment s'ébranle comme une vague. C'est le retour le plus « vivant », et le plus lourd (un dessin par homme).
- **La bannière** [sans statut, v0.40.1] La bannière numérotée de chaque régiment se déploie au-dessus de ses hommes, flotte deux secondes puis se replie : on voit qui a reçu l'ordre, et le numéro est celui de sa carte. Au zoom 1 et 2, elle remplace ce que le point ne dit pas.
- **Le réticule** [sans statut, v0.40.1] Quatre coins d'os se referment sur l'emprise de l'ordre et une croix se pose au milieu en tournant d'un quart : le geste d'un état-major qui pointe. Le plus économe, et le plus proche des équerres du clic sur un régiment.

## Le coup d'obus (`coup-obus`)
- **La trajectoire** [actuelle, v0.41.3] Retenu (v0.41.3), en jeu : Un trait d'os suit l'obus du ciel jusqu'au sol, et son ombre grandit sur la cible jusqu'au rayon du calibre : on voit venir le coup, on sait où il tombe, on peut crier. Au son, un sifflement qui monte (le jeu est muet pour l'instant).
- **Sans retour** [ancienne, v0.40.1] Jusqu'à la v0.41.2 : Ce que le jeu faisait : la visée (le cercle du souffle) puis l'obus tombe, la gerbe, l'onde et la fumée du moteur, le cratère dans le sol. Ici : choisissez un calibre (75, 155, 220), cliquez le champ, un seul obus tombe où vous avez cliqué, après 1,3 s.
- **L\'impact en trois temps** [sans statut, v0.40.1] Un éclair d'os d'un dixième de seconde sur la gerbe, puis un anneau de poussière qui s'élargit en une demi-seconde ; la fumée qui reste est celle du jeu. Le coup a un début net, un milieu, une fin.
- **L\'onde de choc** [sans statut, v0.40.1] Un anneau de pression court sur le sol jusqu'à trois fois le rayon, et le champ tremble : 1,5 px pour un 75, 3,5 pour un 155, 7 pour un 220, une demi-seconde. Le calibre se sent dans les mains. Coupée si le système demande un mouvement réduit.
- **La terre qui retombe** [sans statut, v0.40.1] Des éclats de terre (14, 26 ou 44 selon le calibre, de la couleur du sol) partent en l'air et retombent autour du cratère, puis s'effacent. La terre arrachée par l'obus devient visible : c'est le thème du jeu.
- **Le gel d\'image** [sans statut, v0.40.1] Sur un 155 et un 220, l'image se fige 50 ou 90 ms au moment du choc, sous un voile d'os qui s'éteint ; rien sur un 75. La logique continue : on reprend le fil, les hommes ont déjà bougé. À essayer par petites doses : trop, il saccade.

## Le nom d'un régiment (`nom-regiment`)
- **Le cartouche** [actuelle, v0.41.3] Retenu (v0.41.3), en jeu : un carré à numéro (bleu ; orange quand le régiment est ébranlé, rouge quand il est en déroute), le nom et le secteur (h1), le statut (h2 : « Tient », « Ébranlé », « En déroute », ou la corvée de la nuit), la barre debout / blessés au pied ; 44 px de haut au moins, un clic le choisit (Maj : en ajouter). Orange et rouge sont hors de la palette du terrain (`ALERTES` de palette.js).
- **Une ligne** [ancienne, v0.41.0] Jusqu'à la v0.41.2 : Ce que le jeu faisait : « 2 · Protogyne · B · Au contact de l'ennemi », sur une ligne de papier au-dessus des hommes (v0.40.2 : un clic la choisit, mais elle reste une cible d'une dizaine de pixels). Aucune hiérarchie : le nom, le secteur et l'état se lisent d'un bloc. Cliquez un nom.
- **Trois étages** [sans statut, v0.41.0] Le nom en grand (h1 : numéro et nom), le statut dessous (h2 : « Au contact », « Ébranlé », « Repos », ou « Tient »), le détail en corps de texte (secteur, hommes debout, blessés). Une cible de 44 px au moins, un liseré bleu comme les cartes de la rangée.
- **La pastille** [sans statut, v0.41.0] Un rond numéroté de 36 px, tout le champ reste net ; le nom n'apparaît que pour le régiment choisi, ou quand son statut compte (au contact, ébranlé, repos). Le moins gênant sur la vue d'ensemble, mais il faut cliquer ou attendre un statut pour lire un nom.
- **Le fanion** [sans statut, v0.41.0] Un papier de carte posé sur une hampe qui descend vers les hommes ; le nom en h1, le détail dessous, et le statut en tampon penché sur le coin (comme « ébranlé » de la fenêtre d'ordres). La hampe dit où est le régiment, le tampon n'est là que si quelque chose ne va pas.

## Les toasts (`toasts`)
- **Sous le duel** [actuelle, v0.41.3] Retenu (v0.41.3), en jeu : Une languette qui descend du haut, au centre, juste sous les pertes : le seul endroit du champ où rien d'autre n'est posé. Un liseré dit le genre (bleu : information, glaise : refus, vert kaki clair : alerte) et un petit mot en capitales (« Ordre refusé », « Attention »).
- **Sur la rangée** [ancienne, v0.41.0] Jusqu'à la v0.41.2 : Ce que le jeu faisait : un papier d'os en bas au centre, deux secondes et demie, exactement sur la rangée des cartes de régiment : il en cache une ou deux et se lit mal sur leur texte. Déclenchez les trois messages à gauche.
- **La pile du bord** [sans statut, v0.41.0] Les messages s'empilent au bord droit sous la carte, jusqu'à trois, le plus récent en haut : un refus qui suit un autre ne le cache plus. Aucun message ne recouvre le champ ni la rangée, mais la colonne est loin du curseur.
- **Dans le carnet** [sans statut, v0.41.0] Rien ne flotte : la ligne s'écrit au bas du carnet de bord (en haut à gauche), surlignée de la couleur du genre. Le carnet est déjà l'endroit où le jeu raconte, et la ligne reste ; mais un refus peut passer inaperçu si le carnet est replié.
- **À l\'objet** [sans statut, v0.41.0] Un refus parle depuis le régiment qu'il vise : une bulle au-dessus de ses hommes, avec sa pointe. Les messages sans régiment (mise à jour, désynchronisation) tombent comme la languette du haut. Le plus lisible pour « qui a refusé ? », le plus bavard sur le champ.

## La carte d'ordre (`carte-ordre`)
- **Fond hachuré** [actuelle, v0.41.3] Retenu (v0.41.3), en jeu : hauteur fixe de 76 px, la barre toujours au même endroit, le nom sur une ligne (coupé par « … »), le « ! » (« !! » en déroute, orange ou rouge) sur le coin, hors du flux. Le fond d'un régiment ébranlé ou en déroute est hachuré d'os et de brume ; choisi, des hachures plus légères (terre et boue sombre).
- **Avant la v0.41.3** [ancienne, v0.41.0] Jusqu'à la v0.41.2 : Ce que le jeu faisait : numéro et nom, un « ! » flottant quand le régiment est ébranlé, les chevrons ou le mot de la corvée, la barre. Défauts relevés sur la capture de Jérôme (v0.40.1) : la barre de la carte ébranlée n'est pas à la hauteur des autres (le « ! » flottant sort du flux de la ligne du nom ; cette maquette reproduit la structure, pas ce décalage exact) ; « Au contact » remplace les chevrons ; sur un nom long, le texte est coupé.
- **Fond de boue** [sans statut, v0.41.0] Hauteur fixe, la barre toujours au même endroit : le nom (h1), le statut (h2, « Tient » quand tout va bien), les chevrons et la barre au pied. Le « ! » est sur le bord haut, hors du flux. Un régiment ébranlé : le fond passe à la boue, un ton plus brun que la terre.
- **Fond de glaise** [sans statut, v0.41.0] Même carte fixe ; le fond ébranlé est la glaise, le texte passe à la terre, le « ! » devient un tampon penché : le papier change de ton nettement. Attention : la glaise est aussi la couleur d'une corvée donnée la nuit (v0.38.3), à revoir si on la garde.
- **Bord abîmé** [sans statut, v0.41.0] Même carte fixe ; le fond ébranlé est la boue sombre, le liseré du haut passe en pointillé glaise, et le « ! » est un onglet d'os qui dépasse du bord : un papier qui a pris l'eau.

## Le bord de la carte (`bord-carte`)
- **Faux terrain dans la nuit** [actuelle, v0.33.0] Retenu (v0.33.0), en jeu (pas à l'écran titre, qui garde sa brume). Le champ se prolonge, mais qui s'éteint dans le noir au lieu de la brume : le champ se prolonge, puis la nuit le mange. Entre « Faux terrain » et « Brouillard noir ».
- **Brouillard noir** [sans statut, v0.32.2] Soixante mètres avant le bord, le sol s'enfonce dans la terre noire (`t`) ; le fond est noir : on ne voit pas la fin, on voit la nuit qui la mange. (Les arbres des marges restent debout dans le noir : à régler si retenu.)
- **Brume épaisse** [sans statut, v0.32.2] Cent mètres avant le bord, le sol se perd dans la brume (`r`), le même gris que le ciel : l'horizon se dissout, plus de ligne. Le plus calme, et le plus proche de l'écran titre.
- **Faux terrain** [sans statut, v0.32.2] Le champ continue : un plan immense, des plaques de kaki, de vert et de glaise de la couleur du sol, qui se perdent dans la brume à cinq cents mètres. On ne sait plus où finit la carte, mais on peut croire qu'elle est plus grande qu'elle n'est.
- **Le papier de la carte** [sans statut, v0.32.2] Le sol s'efface dans l'os (`o`) : le champ est un dessin sur une feuille, comme les papiers de campagne du HUD. Le jeu devient une carte d'état-major.
- **Coupé net** [ancienne] Jusqu'à la v0.32 : le terrain s'arrête sur une ligne droite, devant le ciel de brume. Vue ici à plat, tournée de 40°, vers le bord nord.

## La barre du temps (`barre-temps`)
- **La bande de météo** [actuelle, v0.31.2] La frise est elle-même la météo : chaque jour a la couleur de son temps (sec, pluie, brouillard, gel), demain hachuré, le reste en blanc ; la nuit est une barre sombre dessous ; le texte suit le repère au lieu d'avoir sa ligne. Le plus dense, et le plus lisible en un coup d'œil. En jeu depuis la v0.31.2 : de la largeur des boutons du haut, avec dessous la mission et le terrain sous la souris.
- **Quatre lignes de texte** [ancienne] Le billet d'aujourd'hui, sous les boutons de vitesse : le jour, l'heure et le temps, la prévision de demain, la mission, le terrain sous la souris. Rien ne montre où l'on en est de la bataille.
- **La frise continue** [sans statut] Une ligne de texte, puis une frise de toute la bataille : chaque jour est un jour (clair) suivi de sa nuit (sombre), un trait bleu dit où l'on est, et dessous, les seuls changements de météo (demain au trait pointillé : c'est une prévision). Les jours d'avant sont un ton plus bas.
- **Les jours en cases** [sans statut] Une case par jour, numérotée ; la case du jour s'ouvre sur ses heures (jour puis nuit) avec le trait bleu ; la météo ne se dit qu'au changement, un point sinon. Se lit comme un calendrier : « troisième jour sur onze ».
- **Une seule ligne** [sans statut] Le jour, l'heure, le temps d'aujourd'hui et celui de demain à côté des boutons de vitesse ; une règle de cinq pixels dessous, jours et nuits, le trait bleu. La mission et le terrain quittent ce papier. Presque rien à l'écran.

## Le papier de campagne (`campagne`)
- **Le registre** [actuelle, v0.36.4] Retenu (v0.36.4), en jeu : un papier posé sur le champ à la fin de chaque bataille de campagne. Un seul papier, comme un registre de compagnie : la bataille qui finit en deux phrases, puis une ligne par régiment (les chevrons, la barre vétérans pleins et recrues hachurées, qui le commande, ce qui lui est venu d'ailleurs), les régiments dissous en pied de page, un bouton pour partir. Le plus dense, tout se lit d'un coup d'œil.
- **Les cartes en rangée** [sans statut, v0.36.3] Non retenue (v0.36.4). Les cartes de régiment du jeu, les mêmes qu'au bas de l'écran de bataille : on retrouve ses régiments tels qu'ils seront. Les dissous restent dessous, barrés, avec l'endroit où leurs hommes sont passés. Moins de texte, plus de forme.
- **La lettre** [sans statut, v0.36.3] Non retenue (v0.36.4). Une lettre de l'état-major en phrases : la bataille, les régiments dissous, une phrase par régiment (ce qu'il garde, qui le commande), la mission suivante. Aucun tableau ni chiffre mis en avant : une lecture, la plus proche du ton du jeu.
- **Sur la carte** [sans statut, v0.36.3] Non retenue (v0.36.4). Les régiments sont des cercles numérotés aux places qu'ils prendront, comme sur la carte du jeu ; les dissous en pointillé au bas, avec un trait vers qui a reçu leurs hommes. Survolez ou cliquez un régiment pour son papier.

## Attaque d'une tranchée (`assaut`)
- **Le feu se voit** [actuelle, v0.9.2] Les hommes disent ce qu'ils font : ceux qu'on bombarde se tapissent et ne tirent plus, les autres tirent (éclair, traceur), un homme touché tombe et reste là. On lit à qui appartient la force sans un chiffre.
- **Le tronçon se lit** [actuelle, v0.9.2] Le monde porte l'état : des traverses découpent la tranchée en tronçons, un fanion flotte, se déchire, est amené puis remplacé par celui d'en face ; le fil de fer est coupé ; le parapet est bouleversé ; les sacs sont retournés quand le tronçon est pris. Depuis la v0.18.0 : deux traverses par tronçon, du fil de fer devant les premières lignes, une porte d'abri par niveau.
- **Le compteur** [ancienne] Ce que voyait le joueur avant la v0.9.2 : des hommes en boîtes, des obus, et « Tronçons : 12 · 11 » en coin. Rien ne dit qu'un tronçon est disputé, ni que le dernier défenseur va tomber. Allez à « Contact » avec la frise.
- **Les fusées** [sans statut] Non retenu (v0.9.2). L'avant-dernier acte : une fusée d'appel quand la sortie commence, deux fusées quand il ne reste qu'un homme (le tronçon va basculer), et celle d'en face, d'une autre couleur, quand il est pris. Un signal lisible de loin, au zoom 1.
- **Tout ensemble** [sans statut] Non retenu (v0.9.2). Le feu, les marques du tronçon et les fusées. Pour juger si le tout reste lisible, ou s'il faut en retirer.

## Les tranchées de près (`tranchees-pres`)
- **NOMS_PRES.P3** [actuelle, v0.95.0] ${NOTES_PRES.P3} Le niveau 3 à 48 pixels par mètre, le plus près (trois crans de zoom de plus : 24, 32, 48), l'échelle au milieu, des hommes dans la tranchée pour l'échelle. Boutons : la texture à comparer sur place, un détail à aller voir (l'échelle, le parapet, une meurtrière, le caillebotis, un abri, le fil téléphonique, le clayonnage), l'état de la tranchée (intacte, abîmée, détruite).
- **NOMS_PRES.P2** [ancienne, v0.95.0] NOTES_PRES.P2
- **NOMS_PRES.P1** [ancienne, v0.95.0] NOTES_PRES.P1
- **NOMS_PRES.P0** [ancienne, v0.95.0] NOTES_PRES.P0

## Les ponts (`ponts`)
- **Le tablier du jeu** [actuelle, v0.47.1] Ce que l'éditeur de carte pose aujourd'hui (v0.44.0) : un tablier de planches de 6 m sur l'eau, une seule hauteur qui part de la rive la plus haute (v0.47.1). Pleine masse en cubes : l'eau ne passe pas dessous, un obus le coupe. Les dix suivantes sont des ouvrages en volumes, au-dessus d'un fleuve de 16 m dont l'eau passe dessous.

## Les caisses de ravitaillement (`caisses`)
- **Le parachute** [sans statut, v0.38.2] Un ballon captif lâche une caisse dans le no man's land : elle descend sous un parachute d'os pendant neuf secondes, une fumée dit où, et les deux camps courent vers elle. Le premier homme à moins de cinq mètres la prend, et le contenu se dit alors (vivres, obus, cartouches, pansements, fil de fer, vin). Pas de loot : des vivres et des outils. Aucun contenu n'est branché dans le jeu.
- **La caisse piégée** [sans statut, v0.38.2] La même caisse, marquée d'un point d'interrogation : une sur trois est piégée (deux 75 quand on l'ouvre). Un pari plutôt qu'une course ; l'IA d'en face y tombe comme nous.

## Les obus ratés (`obus-rates`)
- **Il gît, un cercle** [sans statut, v0.38.2] Quatre obus sur dix d'une salve ne partent pas : ils restent couchés dans la terre, un cercle pointillé dit où ne pas marcher. Un homme qui passe dessus le fait éclater une fois sur vingt par pas. « Désamorcer (la nuit) » les retire ; c'est une corvée de plus pour la nuit.
- **Il fume** [sans statut, v0.38.2] Pas de cercle : un fil de fumée monte de l'obus raté, on le voit de loin, on le contourne ou pas. Plus sobre, moins lisible au zoom 1.
- **Il couve** [sans statut, v0.38.2] Il gît sans rien dire, et éclate seul de quinze à trente-cinq secondes plus tard, après un tic-tac d'une seconde (un anneau qui bat). L'imprévu, pas la précaution : on ne peut plus rester près d'un raté.

## Les sapes et les mines (`sapes`)
- **La galerie** [sans statut, v0.38.2] On creuse de notre ligne vers la leur (six mètres par seconde dans la maquette, un mètre à l'heure dans la vie) : la galerie se dessine en pointillés d'os, des anneaux de bruit grossissent à sa tête, et plus on approche, plus l'autre camp peut nous entendre : un camouflet crève alors la galerie. « Faire sauter » à tout moment : neuf 220 en carré, un cratère de dix-sept mètres, des morts. Sauter trop tôt, c'est faire un trou dans le no man's land.
- **Le fourneau** [sans statut, v0.38.2] Sans galerie visible ni bruit : un point d'os à la tête de la sape. Aucune chance d'être entendu, aucune de savoir où l'on en est autrement que par le papier. La mine est une surprise pour les deux camps.
- **Le cratère-lac** [sans statut, v0.38.2] Comme la galerie ; puis la nappe remonte dans le trou (l'eau du jeu, jusqu'à un mètre sous le sol d'origine) : le cratère se remplit, et l'on a fait un lac au milieu du passage. Un obstacle pour tous, pour des jours.

## Les gaz (`gaz`)
- **Les bouteilles (chlore, 1915)** [a-trancher, v0.45.0] Le gaz tel qu'il est venu la première fois, à Ypres le 22 avril 1915 : des bouteilles de chlore alignées sur le parapet d'en face (5 730 ce jour-là, environ 170 tonnes sur six kilomètres), ouvertes à la main ; une nappe jaune-verte, haute de trois à quatre mètres, avance au vent à trois mètres par seconde. On voit chaque bouteille et son tuyau, les volutes en cubes translucides. Toux (la peur monte), brûlures, morts ; « Masques » divise la dose par cinq, « Reculer d'une ligne » sort du chemin.
- **Les obus à gaz (phosgène et ypérite)** [a-trancher, v0.45.0] À partir de 1916 le gaz arrive par obus, sans vent : une salve de douze tombe sur nos lignes. Le phosgène (croix verte) fait un nuage bas, pâle, qui se dissipe vite ; l'ypérite (croix jaune, juillet 1917) laisse des flaques brunes qui restent au sol et brûlent ceux qui y passent (des blessés, rarement des morts). Aucun avertissement : ce qu'on gagne en vitesse, on le perd en prévenance.
- **Dans les creux (une nappe qui coule)** [a-trancher, v0.45.0] Plus lourd que l'air, le gaz suit le relief : une grille de colonnes qui coulent vers le bas, comme de l'eau, et s'amassent dans les tranchées et les cratères, où elles restent des minutes de plus. Un homme au fond d'un trou prend bien plus de dose que celui sur la lèvre. La tranchée devient un piège ; en vue de côté ou au ras du sol, on voit les fosses se remplir.

## Les avions (`avions`)
- **L\'œil de l\'artillerie** [ancienne, v0.52.2] Non retenu (Jérôme, v0.45.0) : reste au labo. L'avion de réglage, le rôle réel de l'aviation de 1914 à 1918 : un Breguet 14 tourne à soixante-dix mètres au-dessus de leur tranchée et corrige le tir de nos batteries. Tant qu'il vit, la salve de six 155 tombe près de la cible (dispersion de 6 m au lieu de 18) ; il rentre ou il tombe. Leur DCA (les éclatements sombres) le guette. Un choix de joueur : envoyer l'appareil (et risquer l'équipage) ou tirer à l'aveugle. Le plus proche du jeu : il ne change aucune règle de la bataille, il resserre un nombre. Essayez la salve avec et sans l'avion.
- **Le cirque (le Baron et les autres)** [ancienne, v0.52.2] Non retenu (Jérôme, v0.45.0) : reste au labo. Le ciel disputé : trois Spad (Lt Aubry, Sgt Marchand, Cpl Vidal) contre le triplan rouge du « Baron » (un Fokker Dr.I, comme celui de Richthofen, abattu le 21 avril 1918) et deux Albatros. Ils se poursuivent, tirent des traceurs, tombent en fumée. Aucun compteur de victoires (DESIGN.md) : seuls comptent le nom du pilote, son état et le résultat : qui tient le ciel prive l'autre de ses avions de réglage (A) et de ses mitraillages (C). Le plus spectaculaire, le plus indirect : le joueur ne dirige qu'un ordre, « une patrouille ici ».
- **Le mitraillage** [retenue, v0.52.2] Retenu (Jérôme, v0.45.0) ; en jeu depuis la v0.46.0 comme un 4e bouton « Avion » : une passe en ligne sur une bande, sans les trois réponses ci-dessous. Deux appareils d'attaque d'en face (de type Halberstadt) arrivent à dix mètres du sol sur un régiment, mitraillent en ligne, remontent, reviennent. Trois réponses : rien ; le feu en l'air (on tire, on reste debout : un coup au but abat l'appareil au bout de quelques passes, mais on tombe plus) ; se jeter à terre (le tiers des pertes, aucune riposte). Le dilemme du fantassin sous l'avion, en une posture de plus dans la fenêtre d'ordres, comme « feu retenu ».
- **Les bombardiers de nuit** [ancienne, v0.52.2] Non retenu (Jérôme, v0.45.0) : reste au labo. Un Gotha G.IV (bimoteur de bombardement allemand, 1917) vole la nuit sur nos lignes et cherche les lampes de l'arrière (v0.39.0) : il lâche une chaîne de six bombes sur les lampes (5 m de précision), ou au hasard si on les éteint (36 m). Éteindre les lampes protège, mais coûte : la corvée de la nuit se travaille mal dans le noir. Les projecteurs et la DCA sont un pari : peut-être l'abattre, mais leurs éclatements se voient. Le seul sujet qui prolonge une règle déjà en jeu (les lampes).

## Le sol en cubes plus fins (`sol-fin`)
- **Cubes d\'un mètre** [actuelle, v0.52.3] En jeu aux zooms 1 à 3 (Jérôme, v0.52.3 : le sol fin coûterait jusqu'à 3,4 fois plus de triangles de loin). Le sol du jeu : une case, un cube d'un mètre ; les pentes montent par marches d'un mètre. Prenez le relevé de coût en bas, puis comparez avec les autres.
- **Cubes d\'un demi-mètre** [retenue, v0.52.3] Retenu (Jérôme, v0.52.3) : en jeu à partir de 4 pixels par mètre. Chaque case se coupe en quatre cubes dont la hauteur suit la pente (arrondie au quart de mètre) : les bosses et les bords de cratère montent par petites marches. Les couleurs se découpent aussi au demi-mètre : au bord d'une tache d'herbe ou de boue, un petit cube sur deux ou trois prend la couleur du voisin, du même niveau. Un mur d'un mètre cinquante ou plus (tranchée, falaise) reste net. Jusqu'à quatre fois plus de triangles de sol : regardez le relevé, au zoom 8 puis au zoom 3.
- **Un demi-mètre, après un jour de pluie** [retenue, v0.52.3] Retenu (Jérôme, v0.52.3) : en jeu à partir de 4 pixels par mètre. Le même sol fin sur un champ labouré par les obus et trempé : c'est là que la finesse se voit, sur les bords des cratères et les rigoles.
- **Un demi-mètre, vu de loin (zoom 3)** [ancienne, v0.52.3] Non retenu (Jérôme, v0.52.3) : le jeu garde le mètre jusqu'au zoom 3. Le prix du sol fin quand on le regarde de loin : plus de sol dans l'écran, donc le coût le plus élevé. Une version du jeu ne le garderait qu'à partir du zoom 6.

## La lumière dans le relief (`lumiere-relief`)
- **Le soleil du jeu** [actuelle, v0.66.3] La référence : le soleil ne projette que les ombres des soldats et des arbres, le relief n'en a pas. Même terrain, mêmes hommes, même colline (20 m de rayon, 12 m de haut, au sud-est de la vue) pour toutes les variantes suivantes ; l'heure est figée (choisissez-la), les boutons règlent la saison et le soleil.
- **Les ombres du relief** [essai, v0.66.3] Une case que le soleil ne voit pas (derrière la colline, un parapet, au fond d'une tranchée, sous la lèvre d'un cratère) prend la couleur de sa paroi : le ton le plus sombre de sa matière, comme l'ombre des soldats. Aucune couleur nouvelle. Le soleil fait encore son arc du jeu (levant, sud, couchant).
- **Le soleil sur un côté** [essai, v0.66.3] (Jérôme, v0.66.3 : « le soleil doit toujours être sur un côté du terrain ; les ombres s'étirent vers la gauche ou vers la droite ».) Le soleil à gauche de l'écran : toute la journée l'ombre part vers la droite, un peu vers nous, longue le matin et le soir, courte à midi. Les boutons Soleil à gauche / à droite, et l'heure : regardez l'ombre de la colline s'étirer.
- **Le soleil sur un côté, parois selon le soleil** [essai, v0.66.3] Le soleil à gauche, et les parois d'un demi-mètre ou plus claires ou sombres selon qu'elles regardent le soleil : les flancs tournés vers la gauche sont éclairés, ceux tournés vers la droite et vers nous sont à l'ombre (la lumière du jeu d'avant, mais qui suit le côté choisi). La nuit, celle du jeu.
- **Sous les obus** [essai, v0.66.3] Les ombres du relief, le soleil à gauche, et un barrage toutes les 3,5 s : les cratères neufs se creusent et leurs ombres suivent, sans retarder l'image.

## Une journée en dix secondes (`journee-saison`)
- **Automne** [essai, v0.66.3] La bataille tourne en accéléré (un jour de jeu en 10 s, trente jours) sur le terrain du labo, avec la colline : le soleil se lève à gauche et se couche à droite, l'ombre de la colline passe de la droite à la gauche en vous regardant, les ombres du relief, les parois selon le soleil et les ombres de nuages. Le temps de chaque jour vient de la chaîne de la bataille : un jour de pluie ou de brouillard n'a ni ombres ni plaques de nuages. « Le temps passe » relance la journée, une heure du jour la fige.
- **Hiver** [essai, v0.66.3] La même journée de dix secondes en hiver : le soleil est bas (0,5 rad au plus haut), les ombres restent longues à midi, le sol est blanc.
- **Été** [essai, v0.66.3] La même journée de dix secondes en été : le soleil monte haut (1,2 rad), les ombres de midi sont courtes, peu de plaques de nuages par forte chaleur.

## Des cratères moins carrés (`cratere-forme`)
- **Le motif carré (avant la v0.52.5)** [ancienne, v0.52.5] Jusqu'à la v0.52.4 : une matrice de 3×3, 5×5 ou 7×7 cases en quarts de mètre, au centre de la case, et une lèvre en anneau carré autour (une case sur quatre sautée, jamais les coins). Le champ : trois obus isolés au milieu (75, 155, 220) et quarante-cinq au hasard, les mêmes dans toutes les variantes. Les deux boutons montrent le sol fin (6 pixels par mètre) et le mètre (3 pixels par mètre). Coût mesuré (Node, 10 000 obus, puis le labo en rendu logiciel) : impact() 1,5 à 2,8 µs ; 18, 40 et 66 cases touchées (75, 155, 220) ; sol 125 000 triangles au sol fin, 94 000 au mètre.
- **Un motif rond** [ancienne, v0.52.5] Non retenu (Jérôme, v0.52.5) : reste au labo. Un disque à la place de la matrice, pris au point exact de l'obus (au décimètre, pas au mètre) : profondeur p·(1 − (d/R)²) calculée en quatre points par case, donc des bords en pente au lieu de gradins. Le rayon est choisi pour creuser le même volume que la matrice ; la profondeur au centre est celle du calibre (le plancher et la dureté s'appliquent comme avant) et varie de 0 à 10 % avec le numéro de l'impact. La lèvre suit le disque (anneau rond, même épaisseur partout). Rayon de tir et létalité inchangés. Coût mesuré : impact() 7 à 10 µs (+5 à 7 µs : quatre points par case) ; 17, 45 et 56 cases ; volume creusé 94 à 96 % de la matrice ; sol 121 000 triangles au sol fin, 91 000 au mètre (−3 %).
- **"Une lèvre jetée d'un côté"** [ancienne, v0.52.5] Non retenu (Jérôme, v0.52.5) : reste au labo. Le motif carré d'avant, mais la terre jetée forme un anneau rond, plus large (de 0 à 2,2 m du bord), plus épais d'un côté (le côté est tiré du numéro de l'impact, trois fois plus épais que l'autre) et interrompu par endroits ; aucun coin. Le même volume de terre jetée en moyenne : seule sa place change. Coût mesuré : impact() 5 à 9 µs ; 16, 43 et 68 cases ; terre jetée −10 à −15 % ; sol 121 000 / 92 000 triangles.
- **Des éclats autour** [ancienne, v0.52.5] Non retenu (Jérôme, v0.52.5) : reste au labo. Le motif carré et la lèvre carrée d'avant, plus de petits creux et monticules d'un quart de mètre sur deux à trois anneaux autour : 4 pour un 75, 8 pour un 155, 14 pour un 220, à des angles et des distances tirés du numéro de l'impact. Sans aucune autre forme, le contour reste carré : à voir surtout avec les autres. Coût mesuré : impact() 2 à 3 µs (inchangé) ; 22, 48 et 79 cases (+20 % de cases à refaire) ; sol 125 000 / 93 000 triangles.
- **Un cratère ovale** [ancienne, v0.52.5] Non retenu (Jérôme, v0.52.5) : reste au labo. Un disque étiré (grand axe × 1,25, petit axe ÷ 1,25 : la même aire) et tourné au hasard du numéro de l'impact, avec sa lèvre ovale. Les cratères ne sont plus tous des copies les uns des autres ; coût de la logique identique au disque. Coût mesuré : impact() 6 à 11 µs ; 16, 45 et 56 cases ; volume creusé 88 à 100 % ; sol 121 000 / 91 000 triangles.
- **Rond, lèvre jetée et éclats** [retenue, v0.52.5] Retenu (Jérôme, v0.52.5), en jeu : le disque, sa lèvre jetée d'un côté, plus les éclats : tout ce qui précède sauf l'ovale. Le plus lourd pour la logique (voir le relevé) et pour le dessin : plus de cases changent, plus de morceaux de sol à refaire. Coût mesuré : impact() 6 à 13 µs ; 20, 51 et 68 cases ; sol 122 000 / 92 000 triangles. Une salve de 24 obus de 75 coûte 0,15 ms de plus : rien à l'échelle d'un pas.

## Des angles adoucis (`angles-adoucis`)
- **Les cubes francs (le jeu)** [actuelle, v0.92.0] Le jeu : des cubes aux arêtes vives. Le sol (cubes d'un demi-mètre) et les touffes de feuilles des arbres sont des boîtes qui s'interpénètrent ; là où deux touffes se croisent, la ligne de rencontre est en marches d'escalier. Prenez le relevé de triangles et de temps, puis comparez avec les trois suivantes.
- **Feuillage aux angles coupés** [essai, v0.92.0] Chaque touffe est une boîte dont les huit arêtes (le dessus et les verticales) sont coupées d'un pan : le dessus prend la couleur du dessus, les arêtes verticales celle du flanc, aucune couleur de plus. Trente triangles par touffe au lieu de dix : voyez le relevé. Le pan fait 12 % de la touffe, au plus 30 cm.
- **Sol du jeu, une colline et des cratères** [actuelle, v0.92.0] Le sol du jeu au demi-mètre, sur une colline à flancs raides et un champ labouré : la référence pour juger le liseré, aux zooms 4, 6, 8 et 16.
- **Sol : un liseré sur les arêtes** [essai, v0.92.0] Le haut de chaque paroi d'un demi-mètre ou plus prend la couleur du dessus de la case sur un pixel d'écran (jamais plus de deux cinquièmes de la paroi) : l'arête paraît arrondie, comme un fil de lumière. Aucun triangle, aucune couleur de plus : seul le nuanceur du sol change. Même scène que la précédente.
- **Feuillage coupé et liseré du sol** [essai, v0.92.0] Les deux ensemble : le sol au demi-mètre avec le liseré, les arbres aux angles coupés.

## Des arbres plus variés (`arbres-varies`)
- **Les arbres d\'avant** [ancienne, v0.52.6] Remplacé (Jérôme, v0.53.1) : reste au labo. Le jeu : un tronc de 6 à 9 m, quatre branches nues d'une boîte chacune, tous pareils, nus en toute saison ; de loin ou aux zooms 1 et 2, le tronc seul. Au coin le plus boisé du secteur, 6 pixels par mètre. Le relevé du bas compte les triangles des arbres seuls (`arbres`) et le tri à chaque image. Mesuré au labo (200 soldats, rendu logiciel) : arbres 7 600 triangles à 4 pixels par mètre, 2 700 à 8, 2 100 à 16 ; tri 0,2 ms.
- **Six formes, sans feuilles** [ancienne, v0.52.6] Non retenu seul (Jérôme, v0.53.1) : les formes sont en jeu avec leurs feuilles. Six familles tirées du hachage de la position (le terrain et la graine du monde ne changent pas) : le droit (30 %), le penché (18 %), le double tronc (14 %), le mort brisé par les obus (10 % : sommet cassé, branches qui pendent), le jeune (16 %, petit et fin), le grand (12 %). La hauteur suit toujours `v` et varie de -10 à +14 %, la largeur de ±10 %, le sens se tire aussi. Toujours nus : on ne juge ici que la silhouette. Arbres : 7 300 / 2 500 / 2 000 triangles à 4, 8 et 16 pixels par mètre (autant qu'avant), tri 0,05 à 0,12 ms (un seul passage sur les arbres au lieu de seize).
- **Été feuillu** [retenue, v0.52.6] Retenu (Jérôme, v0.53.1), en jeu. Les six formes avec des touffes de feuilles, vertes (`v` dessus, `w` flancs, `s` pour la touffe sombre) : des boîtes aux bouts des branches et au sommet. Seulement à partir de 4 pixels par mètre et de près (le tronc seul aux zooms 1 à 3 et de loin, comme avant). Le mort ne porte jamais de feuilles. Les boutons du bas changent de saison à chaud. Arbres : 12 900 / 4 400 / 3 500 triangles à 4, 8 et 16 pixels par mètre (+70 % contre les arbres d'avant ; la scène +9 % à 4, +9 % à 8) ; dessin dans le bruit de la mesure.
- **Automne, un arbre sur trois dégarni** [retenue, v0.52.6] Retenu (Jérôme, v0.53.1), en jeu. Les feuilles de l'automne en glaise et en herbe morte (`g`, `h`, flancs en boue `b`) ; un arbre sur trois (hachage) ne garde que la moitié de ses touffes. La saison par défaut du jeu. Arbres : 11 500 / 4 000 / 3 100 triangles à 4, 8 et 16 pixels par mètre.
- **Automne qui se dégarnit jour après jour** [ancienne, v0.52.6] Non retenu (Jérôme, v0.53.1) : reste au labo. Comme la précédente, mais la part des arbres dégarnis puis nus grandit au fil des jours de la bataille (`horloge.jour`) : au jour 1 un tiers des arbres sont dégarnis, au dernier tous sont nus. Les boutons « Jour » du bas passent d'un jour à l'autre. Une règle de dessin seulement : rien n'est sauvegardé, tout vient du jour et du hachage. Essayez les jours 1, 4, 7 et 10 d'une bataille de dix jours.
- **Hiver : nus, puis de la neige** [retenue, v0.52.6] Retenu (Jérôme, v0.53.1), en jeu. En hiver les arbres sont nus (les formes seules) ; les jours de neige (`horloge.neige`), de petites coiffes d'os (`o`) se posent sur les bouts de branches et sur le sommet des troncs, flancs en brume (`r`). Essayez « Hiver » puis « Hiver · neige ». Le mort garde une coiffe sur son éclat. Arbres sous la neige : 12 600 / 4 500 / 3 600 triangles ; nus (hiver sans neige) : ceux de la variante « Six formes ».
- **Printemps (une teinte, sans règle)** [ancienne, v0.52.6] Non retenu (Jérôme, v0.53.1) : reste au labo, sans règle. Pas une saison du jeu (Jérôme, v0.52.6 : pas de printemps dans `SAISONS`) : seulement une teinte du feuillage, pour voir. Des touffes plus petites et clairsemées (60 %, 40 % sur un arbre sur deux), vertes sur des flancs d'herbe morte. Le sol et la météo restent ceux de l'automne.
- **Abattus : souche éclatée et tronc long** [retenue, v0.52.6] Retenu (Jérôme, v0.53.1), en jeu. Un arbre abattu par un obus : une souche aux éclats, un tronc couché de 4,6 m (de 3,9 à 5,3 m selon l'arbre) dans un sens tiré de la position, deux branches cassées. Du bois sombre, jamais de feuilles ; le feu reste à la souche. Des obus de 75 tombent sur les arbres ; l'abattu d'avant (une souche et un bâton dressé) est dans la première variante.

## Les grades se voient (`grades`)
- **Avant : tous pareils** [ancienne, v0.68.0] Remplacé (Jérôme, v0.69.0), reste au labo. Le jeu d'avant : capitaine, sergent et soldat ont la même silhouette ; le grade ne se lit que sur la fiche. Les boutons du bas mènent à un capitaine, de chaque camp. La parade range deux régiments face à face, le commandement au milieu du premier rang (`placesCommandement`) : le jeu, lui, place encore le capitaine au bout du rang, c'est une proposition à part (docs/archives/pistes-avancees.md, piste 7).
- **Le fanion** [ancienne, v0.68.0] La silhouette d'abord : se lit de loin. Le capitaine porte un fanion de commandement (deux bandes, os sur terre, à 3,5 m) qui dépasse de la troupe, la capote longue, le képi, l'arme de poing à la place du fusil (plus de baïonnette qui dépasse du rang), trois galons aux manchettes, un corps de 6 % plus haut. Le lieutenant (et le sous-lieutenant) : képi, capote longue, pistolet, deux galons. Le sergent (et l'adjudant) : un baudrier sombre en travers de la poitrine, deux chevrons. Le caporal : un brassard. Aux zooms 1 et 2 : le capitaine est un point de 4 pixels, le lieutenant de 3.
- **Les jumelles et la carte** [ancienne, v0.68.0] Les accessoires de commandement : pas de mât, la troupe garde sa ligne. Le capitaine : képi, capote longue, jumelles sur la poitrine, étui de carte à la ceinture, pistolet, trois galons, 4 % plus haut. Le lieutenant : képi, étui de carte, pistolet, deux galons. Le sergent : baudrier et un chevron ; le caporal : brassard. Se lit à partir de 6 pixels par mètre ; de loin, la capote et le képi du capitaine.
- **Le képi et les galons** [retenue, v0.68.0] Retenu (Jérôme, v0.69.0), en jeu, avec un petit C d'os sur fond de terre au-dessus du capitaine (il ne tourne pas avec lui). L'uniforme seul, le plus discret : le képi, les galons aux manchettes, les épaulettes. Le capitaine : capote longue, trois galons, 10 % plus haut ; le lieutenant : képi, deux galons ; le sergent : deux chevrons et des épaulettes ; le caporal : un chevron. Aucun accessoire : les petits signes ne se lisent que de près (12 et 16 pixels par mètre), de loin on voit le képi, la capote et la taille.

## Des buissons plus variés (`buissons-varies`)
- **Les buissons d\'avant** [ancienne, v0.62.0] Remplacé (Jérôme, v0.63.0) : reste au labo. Le jeu d'avant : deux ou trois boîtes basses, dessus glaise (`g`) et flancs boue (`b`), trois tailles, tous pareils en toute saison ; aucun buisson aux zooms 1 et 2. Au coin le plus fourni du secteur ; les boutons du bas changent de saison.
- **Sept formes, l\'été** [retenue, v0.62.0] Retenu (Jérôme, v0.63.0), en jeu. Sept formes tirées du hachage de la position (le terrain et la graine du monde ne changent pas) : rond (30 %), étalé (20), haut et mince (14), en touffes (14), ajonc hérissé (10), ronces rampantes (6) et l'épineux brisé, penché (6) ; une rotation de 0, 90, 180 ou 270° et une taille tirées aussi. Feuillage vert (`v` dessus, `w` et `s` flancs) et de petits cubes de fleurs claires (`o`) sur le dessus.
- **Sept formes, l\'automne** [retenue, v0.62.0] Retenu sans les baies (Jérôme, v0.63.0), en jeu. Les mêmes formes dans les teintes des arbres d'automne (orange, ocre, rouille), des flancs bruns (exception de palette déclarée avec les feuilles d'arbre, v0.59.2). Les baies sombres du premier essai sont retirées.
- **Hiver : branches nues, puis neige** [retenue, v0.62.0] En hiver les buissons sont nus (des boîtes plus fines et plus basses, boue et terre sombre) ; un jour de neige (bouton « Neige »), le dessus devient os (`o`). Ni fleurs ni baies.
- **Sept formes, de plus près** [retenue, v0.62.0] Les mêmes formes à 8 pixels par mètre, l'été : pour juger les silhouettes et les cubes de fleurs.

## Le sol vert (`sol-vert`)
- **Des plaques de vert** [actuelle, v0.9.3] Des plaques d'une dizaine de mètres, vertes dans le sec et l'humide, en plus des taches : le champ vire par endroits, comme une prairie qui reprend. Le kaki reste le fond.
- **Sans vert** [ancienne] Le sol d'avant la v0.9.3 : l'herbe morte (kaki), la glaise, la boue. L'herbe éparse est dans la couleur de la glaise.
- **Des taches vertes** [sans statut] Même sol ; l'herbe éparse (une case sur 9 à 41) est verte (mousse) au lieu de glaise, vert sombre dans l'humide. Presque rien ne change, sauf des touches de vert vivant.
- **Une prairie** [sans statut] Presque tout le sec est vert, le kaki n'est plus que des plaques. Le cratère (lèvre claire, creux sombre) et la boue gardent leurs couleurs : à vous de dire si le vert écrase le ton « catastrophe peinte avec calme ».
- **Une prairie, après trois jours** [sans statut] La prairie après quatre-vingt-dix obus et une journée de pluie : on voit où le vert tient et où il est retourné.

## La nuit sans trame (`nuit`)
- **Voile et halos** [actuelle, v0.9.3] Le voile, et la lumière peint en plus une lueur chaude (os et herbe sèche) autour des lanternes, des feux et des fusées.
- **La trame** [ancienne] La nuit d'avant la v0.9.3 : un pixel sur deux de la terre (Bayer 4 × 4), trouée autour des lumières. Aucune couleur de plus ; coût mesuré dans le rendu logiciel (voir « Dessin » ci-dessous).
- **Un voile continu** [sans statut] Le même noir, sans trame : il monte en dégradé, les lumières le percent en douceur. Des couleurs qui n'existent pas dans la palette (un mélange continu entre la terre et le sol).
- **Halos, tout dézoomé** [sans statut] Les halos au zoom 1 : le champ entier, les lanternes le long des lignes.

## Caméra (`camera`)
- **Libre, vers l\'horizon** [actuelle, v0.28.0] La caméra du jeu depuis la v0.28.0 n'est plus bornée : n'importe quelle direction, de l'horizon presque au zénith, le ciel de la couleur de la brume ; seul le sol la relève. Ici, à plat, tournée de 40°. (Touches : A, E, R, F et la molette ; C recentre.)
- **Perspective et respiration** [sans statut] La caméra d'avant la v0.28.0 (bornée : tournée de 34° au plus, inclinée de 40° à 77°) : un angle de 30°, plongée de 54°, tournée de 9° (les régiments lointains paraissent plus petits), et elle se balance d'elle-même, très lentement (2° en 23 s) : le champ vit même quand rien ne bouge. La perspective et la respiration sont restées dans la caméra libre.
- **Immobile** [sans statut] La même perspective, sans la respiration (v0.3.0).
- **Sans perspective** [sans statut] Presque la caméra de la v0.2 : un angle de 4°, tout a la même taille de près comme de loin.
- **Plus de perspective** [sans statut] Un angle de 50° et une plongée de 45° : le lointain rapetisse vite, l'horizon se rapproche.
- **Respiration marquée** [sans statut] Le balancement deux fois plus ample (4°).

## Soldats de près (`soldats`)
- **Équipé, bras qui balancent** [actuelle, v0.28.0] Le même, dont les bras balancent à l'opposé des jambes quand il marche (calculé dans le nuanceur, rien de plus pour le processeur).
- **Silhouette complète** [ancienne] Jambes, vareuse, visage, casque, le fusil à l'épaule et le sac au dos (la glaise). Environ 55 triangles par homme de près.
- **Une boîte** [sans statut] Le soldat de la v0.7 : une boîte de la couleur de son camp, son dessus en guise de casque, et son ombre. Environ 10 triangles par homme.
- **Jambes, tête et casque** [sans statut] Les bandes molletières sombres (deux jambes), la vareuse, le visage clair, le casque plus large que la tête. Environ 40 triangles, seulement de près (6 pixels par mètre et plus) ; de loin, la boîte, puis le point.
- **La boîte et un fusil** [sans statut] La boîte de la v0.7, un fusil à l'épaule (un trait de terre) : la silhouette du fantassin pour 8 triangles de plus.
- **Équipé** [sans statut] Étape (v0.27.0, avant les bras qui balancent) : la silhouette et son équipement. Bottes, bandes molletières, capote aux basques rabattues, ceinturon, trois cartouchières, gourde, couverture roulée, mains, baïonnette ; chez nous le casque Adrian (cimier, visière) et la moustache du poilu, en face le casque à pointe et son couvre-nuque. Environ 190 triangles par homme, de 6 pixels par mètre et plus.
- **Équipé, vu de moins près** [sans statut] Le même équipé à 8 pixels par mètre : ce qu'il en reste quand on regarde un régiment entier.
- **Silhouette qui marche** [sans statut] La silhouette complète, et les jambes qui se balancent quand il marche (calculé dans le shader, selon sa vitesse : rien de plus pour le processeur).

## Cadavres (`cadavres`)
- **Poses variées, équipés** [actuelle, v0.28.0] Les poses variées, avec le soldat équipé (bottes, ceinturon, cartouchières, gourde, couverture, casque de son camp) : les morts sont les hommes qu'on voyait debout, avec tout ce qu'ils portaient.
- **La planche** [ancienne] Aujourd'hui : une boîte couchée de 1,7 m, la couleur du camp le jour même, la glaise le lendemain. Rien ne dit que c'était un soldat.
- **Le soldat couché** [sans statut] Étape (v0.27.0) : le soldat lui-même, couché sur le dos, vareuse, bandes molletières, casque, fusil et sac comme debout ; de 4 pixels par mètre la silhouette allégée, dès 6 celle du style choisi. La glaise le lendemain.
- **Poses variées** [sans statut] Le même soldat, tombé comme il est tombé : sur le dos, sur le ventre ou sur le côté, les bras et les jambes écartés selon son numéro (il reste ainsi d'une image à l'autre).

## Effets (`effets`)
- **Tout ensemble** [actuelle] Gerbe, onde, obus qui tombe, feu, fusées et corbeaux ; la fumée des obus reste 40 à 90 s et vire parfois au noir selon le calibre (v0.27.0) ; les fusils fument aussi (un petit nuage à chaque coup).
- **Les effets de la v0.7** [sans statut] L'éclair, la terre jetée, une fumée tramée qui monte et se dissipe en quelques secondes.
- **Gerbe de terre et onde** [sans statut] Une colonne de terre et de mottes, haute et serrée, qui retombe ; un anneau de poussière qui court au ras du sol.
- **L\'obus qui tombe** [sans statut] Un quart de seconde avant l'explosion, une traînée claire descend du ciel jusqu'au point de chute (avec la gerbe).
- **La fumée qui reste** [sans statut] Plus de fumée, qui dure huit à seize secondes et dérive avec le vent vers l'est : après un barrage, le champ reste voilé un moment.
- **Le feu** [sans statut] Un arbre abattu ou un buisson arraché brûle un moment : des flammes (l'os et l'herbe morte) et une fumée qui dérive.
- **Fusées éclairantes** [sans statut] Le soir (après 16 h ; ici, toujours) : une fusée monte, s'ouvre et descend lentement sous son parachute, une fumée derrière elle.
- **Les corbeaux** [sans statut] Quelques points noirs qui tournent lentement au-dessus des morts (ici, au-dessus du champ).

## Projections (`projections`)
- **Le jeu tel qu\'il est** [actuelle, v0.32.3] Un vrai obus de la logique sur un régiment en marche (zoom 8 pixels par mètre, choisissez le calibre, « Tirer un obus »). Les morts sont jetés à l'opposé (v0.24.0), les survivants du souffle reçoivent une poussée (v0.16.0) mais ne sautent plus (retiré en v0.32.3 : soit projection, soit ralentissement, pas de saut) : rien ne ralentit ceux qui sont près. Le cercle plein est le rayon mortel, le pointillé la zone du souffle (1,8 rayon).
- **Projetés en arc** [sans statut, v0.32.0] Tous ceux du souffle (le rayon du calibre) partent en l'air à l'opposé du point de chute, en arc, aussi loin qu'ils étaient près ; en retombant, les plus proches sont tués, les autres blessés (ils restent tapis). Ceux de l'anneau (jusqu'à 1,8 rayon) sont ralentis au même instant, plus ou moins selon la distance, puis reprennent leur pas tous ensemble en deux secondes et demie : pas de vague.
- **Fauchés au ras du sol** [sans statut, v0.32.0] Le souffle est un peu plus large et rase la terre : un vol bas, rapide, plus long (une demi-seconde). Ceux de l'anneau sont sonnés : ils s'arrêtent net, se tapissent un instant (d'autant plus longtemps qu'ils sont près), puis repartent. Le plus brutal, le plus lisible de loin.
- **Soulevés, retombent près** [sans statut, v0.32.0] Le souffle les soulève presque à la verticale (un vol de plus d'une seconde, très haut) et ils retombent près d'où ils étaient, à peine plus loin. Ceux de l'anneau marchent au ralenti, d'un pas égal pendant deux secondes et demie, puis le reprennent d'un coup : la poussière, la terre qui retombe.

## Visée d'un obus (`visee`)
- **Des cibles concentriques** [retenue, v0.32.3] En jeu depuis la v0.32.3 (Jérôme : « D ») : quand on vise un barrage, le souffle du calibre est une zone assombrie (un mélange de terre et de sol, hors palette comme les ombres), avec deux anneaux pointillés à deux tiers et à un tiers du rayon : plus on est près du centre, plus on tue. Dit l'étendue ET la gravité. Passez le pointeur sur le champ : un quatrième cercle le suit, du calibre choisi.
- **Un trait** [sans statut, v0.32.0] Un cercle plein d'un trait d'os (ombré de terre pour se lire sur l'herbe comme sur la boue), du rayon du souffle de chaque calibre, un point au centre. Le plus sobre.
- **Des tirets qui tournent** [sans statut, v0.32.0] Le même cercle en tirets, qui tournent doucement : on voit tout de suite que c'est une visée, pas un tracé du terrain.
- **Des repères au bord** [sans statut, v0.32.0] Un cercle fin, quatre repères au bord (nord, est, sud, ouest) et le rayon écrit en mètres sous le cercle : on lit la taille sans comparer aux hommes.
- **Le carré du jeu** [ancienne, v0.32.3] Avant la v0.32.3 : le curseur en croix, puis un petit carré à l'endroit visé pendant deux secondes. Rien ne disait le rayon de l'obus. Les trois cercles de cette vue sont donc des carrés, un par calibre (75, 155, 220 mm).

## Le grain du sol (`grain-sol`, v0.136.0 → v0.138.0)
- **Aujourd'hui : la case unie** [ancienne] Chaque case du sol d'une seule lettre de la palette.
- **B · Le grain** [sans statut] Des points de 25 cm dans chaque case (mottes, fentes, cailloux, brins), aux couleurs de la case, de sa paroi ou de la lettre claire de sa matière ; bords francs.
- **C · Le grain et les bords déchiquetés** [actuelle, v0.138.0] Retenu (Jérôme). B, et la case lue à 45 cm au plus de chaque point : les limites herbe / boue / glaise s'effrangent. +7 à +12 % en rendu logiciel.
- **D · Le grain gros et les bords** [sans statut] Points de 50 cm, une fois et demie plus nombreux, dès 2 px/m.

## Des arbres réalistes (`arbres-reels`, v0.137.0 → v0.138.0)
- **Aujourd'hui : les familles de formes** [ancienne] Six familles de formes (droit, penché, double, jeune, grand, mort), les mêmes teintes de saison pour tous.
- **B · Les essences** [sans statut] Peuplier d'Italie, saule têtard, chêne, hêtre, bouleau, jeune, mort ; leurs tons par saison dans la palette (et les teintes d'automne et de printemps admises).
- **C · Les essences en grappes** [sans statut] B, chaque touffe en trois boules serrées de tons différents.
- **D · En grappes, verts étendus** [actuelle, v0.138.0] Retenu (Jérôme), **les grappes réservées au proche** (`ARBRES_GRAPPES.ppm` = 6) et les verts d'été par essence admis hors palette. Mesuré avant la limite : +9 à +16 % en rendu logiciel.

## L'herbe dense (`herbe-dense`, v0.137.0 → abandonnée en v0.138.0)
- **B · Plus dense** [non retenu] Des touffes de sept brins tirées case par case (≈ 8 fois plus), vertes ou sèches selon le sol. +24 à +38 % en rendu logiciel (8 000 soldats).
- **C · Une prairie** [non retenu] B deux fois et demie plus dense. +62 à +82 %.
- Abandonnée (Jérôme, v0.138.0) : trop chère sans carte graphique (chaque brin, plus fin qu'un pixel, se paie) ; le grain du sol fait les brins vus de haut. Code : l'historique git (`js/data/herbe.js`, `majHerbeDense`, `herbeDenseMat`, v0.137.0).

## Le nettoyage du 4 décembre (Jérôme : « archive ce qui n'est plus d'actualité dans le labo »)

Toutes les variantes « ancienne » (non retenues, remplacées, ou le dessin d'avant gardé pour comparer) sont sorties du labo ; les sujets « Le papier de la nuit »
et « La fiche de fin de journée », vides ensuite, aussi. Le code qui ne servait qu'à elles est retiré (`js/labo-fiches.js`, `soiree`, `soiree2`, `papierNuit`,
`bilanRapport`, `bilanFrise`, les quatre fiches de `labo-recompenses.js`, `paquet`, `choixPaquets`, `ouverture` de `labo-cartes-soir.js`) : l'historique git les garde.

### La soirée (`soiree`)
- **Les trois étapes, deuxième jet** (v0.149.3) : Remplacée par le troisième jet (Jérôme, 18 nov.).
- **Les trois étapes** (v0.149.3) : Remplacée par le deuxième jet (Jérôme, 18 nov.).
- **Les onglets** (v0.149.2) : Non retenue (Jérôme, 18 nov.).
- **Trois colonnes** (v0.149.2) : Non retenue (Jérôme, 18 nov.).
- **Le défilé guidé** (v0.149.2) : Non retenue (Jérôme, 18 nov.).

### Le papier de la nuit (`papier-nuit`)
- **Deux colonnes** (v0.134.0) : Remplacée en jeu par la soirée en trois étapes (v0.150.0, sujet « La soirée »).
- **Les étages** (v0.134.0) : Non retenue (Jérôme, 15 nov.).
- **Le tableau croisé** (v0.134.0) : Non retenue (Jérôme, 15 nov.).
- **Le front** (v0.134.0) : Non retenue (Jérôme, 15 nov.).

### La fin de partie (`fin-partie`)
- **La frise** (v0.134.0) : Non retenue (Jérôme, 15 nov.).
- **Le registre des jours** (v0.134.0) : Non retenue (Jérôme, 15 nov.).

### Les données : le bilan du soir (`donnees-bilan`)
- **Le rapport** (v0.117.0) : Non retenu (Jérôme, 8 nov.).
- **La frise** (v0.117.0) : Non retenu (Jérôme, 8 nov.), mais ses courbes (les effectifs de chaque jour, lus dans l'historique des soirs)

### Les données : les fiches (`donnees-fiches`)
- **Les tuiles** (v0.119.0) : Remplacée en v0.153.0 par la bande noire.
- **Le profil** (v0.119.0) : Non retenu (Jérôme, 8 nov.).
- **La compacte** (v0.119.0) : Non retenu (Jérôme, 8 nov.).

### La fiche de fin de journée (`fiche-jour`)
- **Deux colonnes** (v0.98.0) : Remplacée par « Le papier de la nuit » (v0.134.0).
- **Trois étages** (v0.98.0) : Remplacée par « Le papier de la nuit » (v0.134.0).
- **Le registre** (v0.98.0) : Remplacée par « Le papier de la nuit » (v0.134.0).
- **D'abord ce qui reste à faire** (v0.98.0) : Remplacée par « Le papier de la nuit » (v0.134.0).

### Les tranchées (`tranchees`)
- **La tranchée E (avant les trois niveaux de détail)** (v0.88.1) : 

### Au repos dans la tranchée (`repos`)
- **La pose tenue** : Le jeu d'avant la v0.143.4, de 12 px/m à 32 : au repos, chaque homme tient sa pose (le poids sur une jambe, le fusil à deux mains)

### La mort et les morts (`morts`)
- **Couchés comme avant** : Ce que le squelette savait faire jusqu'ici : tous sur le dos, raides, les bras le long du corps, le fusil sur l'épaule.

### Épaules et crânes (`formes`)
- **En boîtes** : Le jeu d'avant la v0.145.1, de 24 px/m à 32 : le tronc, le haut des bras et la tête sont des boîtes ; les épaules font un angle droit, le crâne (visible quand le casque est tombé)

### Les casques de près (`casques`)
- **Les anneaux octogonaux** : Le jeu d'avant la v0.143.4, de 24 px/m à 32 : l'Adrian est quatre anneaux octogonaux de boîtes qui se resserrent (deux boîtes par anneau, l'une tournée de 45°), le Stahlhelm trois ; des marches nettes se voient sur…

### Les démarches et le tir en marchant (`demarches`)
- **De près : les démarches d'avant** : Le jeu d'avant la v0.142.2, de 12 px/m à 32 : tous les hommes ont la même marche (une foulée de quatre images, le buste raide, les épaules fixes), seul le départ de la foulée change ; quand l'un tire, il se tourne…
- **Les silhouettes d'avant (6 px/m)** : Le jeu d'avant la v0.142.2, de 6 à 8 px/m : le fusil en bandoulière le long du flanc, les bras qui balancent, tous les hommes au même rythme ; quatre régiments marchent.

### Des soldats tous différents (`variete-soldats`)
- **Tous pareils** : Le jeu d'avant la v0.141.1 : dans un régiment au repos, chaque homme a la même teinte, regarde exactement vers l'ennemi et tient sa place au centimètre ; dans la tranchée, tous debout.

### La boue sur les hommes (`boue-soldats`)
- **Des uniformes propres** : Le jeu d'avant la v0.139.2 : chaque homme est un aplat de la couleur de son armée, le même au premier matin et au dixième jour, sur l'herbe comme dans la boue.

### Les cartes du soir (`cartes-soir`)
- **Carte · le liseré** (v0.170.5) : Non retenue (Jérôme, 26 nov. : l'étiquette est retenue).
- **Carte · le tampon** (v0.170.5) : Non retenue (Jérôme, 26 nov. : l'étiquette est retenue).
- **Paquet · le paquet ficelé** (v0.170.1) : Remplacée par le booster et sa déchirure (Jérôme, 26 nov.).
- **Paquet · l'enveloppe** (v0.170.1) : Remplacée par le booster et sa déchirure (Jérôme, 26 nov.).
- **Paquet · la caisse** (v0.170.1) : Remplacée par le booster et sa déchirure (Jérôme, 26 nov.).
- **Ouverture · le ruban coupé** (v0.170.1) : Remplacée par le booster et sa déchirure (Jérôme, 26 nov.).
- **Ouverture · le cachet brisé** (v0.170.1) : Remplacée par le booster et sa déchirure (Jérôme, 26 nov.).
- **Ouverture · le couvercle** (v0.170.1) : Remplacée par le booster et sa déchirure (Jérôme, 26 nov.).

### Le camp et ses bâtiments (`camp`)
- **Le camp autour d'une cour** (v0.85.0) : Non retenu (Jérôme, 27 octobre).
