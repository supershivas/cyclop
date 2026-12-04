# Les cartes du soir (proposition, 24 nov. ; relue le 25 nov. ; le modèle des paquets, 26 nov. ; rien n'est en jeu)

**Le modèle (Jérôme, 26 nov. ; maquette au labo, sujet « Les cartes du soir »)** : le soir, on choisit **un paquet parmi trois** (trois familles de cartes : la musette, les hommes, les engins…) ; un paquet tient **3 à 5 cartes** (hasard) ; on l'ouvre (on le déchire), puis on **garde une carte**. Un paquet a sa rareté : **mat** (commun), **brillant**, **rose** (brillant, et toujours une carte mythique dedans). Une carte existe dans les **six raretés** des largages ; sa rareté change sa description (sa valeur) et sa matière (peu commun : lignes ; rare : foil bleu ; épique : foil d'argent et halo ; légendaire : foil doré, halo, lévitation ; mythique : rose, foil en nuages, étincelles). **Cinq raretés, sans le mot** (Jérôme, 2 déc., v0.176.0) : le peu commun est retiré des cartes (les caisses le gardent) ; le bandeau de rareté en haut est retiré : la rareté se lit en losanges (un à cinq) dans le coin de l'image, à sa couleur ; l'image est une **capture du moteur**, une scène par carte (`outils/cartes-images.mjs` → `assets/cartes/<id>.png`) ; **un relief 3D de 0,5 mm pour toutes les cartes** (Jérôme, 2 déc., v0.176.1 : l'image, le nom et les losanges ; `RELIEF.mm`, une carte de 63 mm pour 150 px) ; la pente est menée par une seule boucle (`inclinable`) qui glisse du curseur au balancement : rien ne saute quand le curseur part (une animation CSS qui change de liste repart de zéro) ; épique et au-dessus : le nom irisé, la carte qui se balance (des couches empilées en `translateZ`, la carte en `preserve-3d`, qui se balance au repos ; piège : un calque en `mix-blend-mode` aplatit la 3D, ces cartes posent leur foil en fondu normal). **L'ouverture en lumière** (Jérôme, 3 déc., v0.176.5 : « une lumière qui sort du paquet, plus ou moins forte selon la rareté ; le paquet tremble, étincelles… ») : tout suit la carte la plus rare (`niv`, 1 à 5) : le tremblement (durée 260 + 170 × niv ms, amplitude 0,6 + 0,9 × niv px), la fente lumineuse et ses étincelles (`etincellesOuverture`), la colonne de lumière posée au milieu du sachet (elle sort par l'ouverture, la face la cache dessous), les rayons dès le légendaire, l'éclair du mythique ; des fondus normaux seulement (un mode de fusion aplatirait la 3D). Le brillant : des reflets holographiques aux couleurs des raretés (`bo-holo`). **L'ouverture, en mieux** (Jérôme, 3 déc., v0.176.4 : « garder l'actuelle, en mieux », parmi le geste, la cinématique, la donne) : la bande se recourbe vers nous pendant la déchirure (charnière au bout droit) puis s'envole en tournoyant ; avant la plus rare (rare et au-dessus), l'ombre du sachet luit de sa couleur ; chaque carte monte droite (penchée dans le sachet, la 3D la faisait passer à travers la face) puis se cabre en se posant ; un éclat par rareté (`ECLAT`, rien pour le commun). **Le paquet en 3D** (Jérôme, 2 déc., v0.176.2 : « dans le même esprit ») : l'épaisseur suit le nombre de cartes (`EPAISSEUR` : 1,6 mm de papier et de bombé, 0,6 mm par carte ; une tranche par pixel, clippée comme la face), dentelures fines (32 dents de 3 px), soudures de 15 px rayées au pixel, un bombé (`bo-coussin`), les textes en vrai relief (Jérôme, 3 déc., v0.176.3 : les couches empilées en `translateZ` se dessinaient chacune à part, crénelées et dédoublées ; désormais un flanc continu d'ombres au quart de pixel, dans le plan du paquet, que la pente déplace : `--sx`, `--sy` d'`inclinable` ; l'encre nette par-dessus) à l'encre mate, métal ou irisée ; le brillant en bleu acier (le dégradé ne passe plus par la boue) ; l'ombre est une plaque floue derrière (un `filter` sur le paquet aplatissait la 3D), le reflet est posé 2 px devant (à plat avec la face, l'ordre 3D le cachait par endroits) ; `js/data/cartes-images.js` (écrit par l'outil) liste les images tournées, pour ne demander que celles-là. **Le foil n'est pas partout** (Jérôme, 2 déc., v0.175.1) : le cadre et le bandeau dès le rare, une tache de l'image dès l'épique (sa place vient du nom de la carte, `tache` de `js/labo-cartes-soir.js`) ; la description reste mate. Épique et au-dessus : l'encre du nom, du signe de l'image et du bandeau en relief et irisée (les couleurs des raretés, l'exception des objets parachutés). Une carte ne montre que **son nom** (en Antonio, la police des titres), **son image**, **sa description**, **sa rareté** : le dessin « l'étiquette » est retenu (le bandeau de rareté en haut, l'image en grand, le texte dessous). **La rareté remplace les niveaux** : une carte déjà tenue, tirée de nouveau, prend la rareté au-dessus de la sienne. Les tableaux plus bas (niveaux I, II, III) datent d'avant ce modèle : ils restent comme réserve d'effets, à reverser dans les six raretés de chaque carte (les neuf cartes de la maquette le sont déjà, `CARTES` de `js/labo-cartes-soir.js`).


Décidé (Jérôme, 24 nov., v0.169.0 ; remplacé par le modèle des paquets, ci-dessus) : le soir, 3 cartes tirées, on en garde une, jusqu'à la fin de la campagne ; une carte déjà tenue, tirée de nouveau, monte d'un niveau. Une carte change ce qu'on voit en jeu, jamais « +5 % ». Raretés : celles des largages (`RARETES` de `data/largages.js`) : C commun, PC peu commun, R rare, É épique, L légendaire, M mythique. Les cartes **maudites** donnent un gros bonus contre un défaut visible.

**Règle de la liste (Jérôme, 24 nov.)** : une carte ne s'appuie **que sur ce qui existe en jeu** : les effets des objets parachutés (`e` de `OBJETS`, `data/largages.js`) et les caprices (`data/caprices.js`). Une carte est donc **un objet qui revient** (chaque matin, à chaque vol, au premier assaut) ou **un caprice qu'on déclenche soi-même** (une fois par jour ou par partie, dans la musette). Rien qui demande une mécanique nouvelle (première liste retirée : voir en bas).

**Le survol (Jérôme, 25 nov.)** : comme dans Slay the Spire, les termes propres au jeu sont **soulignés** sur la carte ; le survol d'un terme ouvre une petite bulle qui l'explique (le glossaire est plus bas : une ligne par terme, des chiffres plutôt que des phrases). Dans ce document, un terme souligné est écrit <ins>ainsi</ins>.

**Les durées** sont en heures de l'horloge du jeu (une journée de 12 h fait 360 s : **1 h = 30 s** à vitesse normale). Les chiffres viennent des objets et des caprices tels qu'ils sont dans `data/`.

**Les niveaux** : le niveau I est l'effet de base ; II, la carte tirée une deuxième fois ; III, une troisième. Un niveau III n'existe que là où le jeu a déjà une marche visible au-dessus (« — » sinon : la carte s'arrête au niveau II, et tirée de nouveau elle est remplacée par une autre). Voir « Le niveau III » plus bas.

## La musette et l'artillerie

| Carte | Niveau I : ce qu'on voit | Niveau II | Niveau III | S'appuie sur | Rareté |
|---|---|---|---|---|---|
| Le dépôt | Chaque matin, une <ins>salve de 75</ins> (24 obus) arrive dans la <ins>musette</ins> | Une salve le matin, une autre à midi | Le matin, un <ins>barrage de 155</ins> à la place de la salve | `fuseeRouge`, `fuseeVerte` | C |
| La musette profonde | La <ins>musette</ins> garde 5 objets au lieu de 3 (touches 7, 8, 9, 0 et une cinquième : Jérôme, 25 nov.) | 7 objets | — | `LARGAGE.musette` | PC |
| Le train de munitions | Chaque matin, un <ins>barrage de 220</ins> (6 gros obus qui crèvent les tranchées) dans la <ins>musette</ins> | Le matin et à midi | — | `obus220` | R |
| Le barrage roulant | Chaque midi, un <ins>barrage roulant</ins> dans la <ins>musette</ins> : trois salves de 75 qui avancent de 30 m en 30 m vers eux, toutes les 8 s ; on fait marcher un régiment derrière | Le matin et à midi | — | `barrageRoulant` | É |
| Le cuirassé | Une fois par partie, l'<ins>obus de 400</ins> dans la <ins>musette</ins> : quatre barrages de 220 au même endroit (24 obus) | Deux fois par partie | — | `obus400` | M |

## Les largages

| Carte | Niveau I : ce qu'on voit | Niveau II | Niveau III | S'appuie sur | Rareté |
|---|---|---|---|---|---|
| Les coureurs | Quand une <ins>caisse</ins> descend, nos 5 <ins>coureurs</ins> courent deux fois plus vite que les leurs | Nos coureurs sont 10 au lieu de 5 | Ils partent de deux fois plus loin (320 m au lieu de 160) | `brodequins`, `LARGAGE.coureurs`, `LARGAGE.rayonCourse` | C |
| Le pilote ami | Un <ins>avion de largage</ins> de plus chaque jour ; sa <ins>caisse</ins> tombe du côté de nos lignes (Jérôme, 25 nov.) | Deux avions de plus | — | `LARGAGE.intervalle` | PC |
| La bonne étoile | Chaque jour, une <ins>caisse</ins> tombe du côté de nos lignes (Jérôme, 25 nov.) ; les objets des caisses montent d'une <ins>rareté</ins> (un commun devient peu commun, un épique légendaire) | Deux raretés | — | `RARETES` | É |
| La pluie de caisses en poche | Une fois par partie, quand on veut (dans la <ins>musette</ins>) : la <ins>pluie de caisses</ins>, cinq avions qui larguent cinq caisses le long du front | Deux fois par partie | Une fois par jour | caprice `pluieCaisses` | L |

## Les caprices en poche (on les déclenche, pour nous)

Un caprice en poche est un objet de la <ins>musette</ins> : il se déclenche avec les touches 7-8-9 comme un barrage.

| Carte | Niveau I : ce qu'on voit | Niveau II | Niveau III | S'appuie sur | Rareté |
|---|---|---|---|---|---|
| Les héros | Chaque matin, un de nos hommes de <ins>première ligne</ins> devient <ins>invincible</ins> pendant 3 h et charge seul leur tranchée, avec des <ins>balles sûres</ins>. Eux n'ont pas de héros (le <ins>caprice</ins> ordinaire en donne un à chaque camp) | Deux héros chaque matin | Trois héros, qui chargent ensemble | caprice `heros` | PC |
| Notre zeppelin | Une fois par jour, on envoie le <ins>zeppelin</ins> : il traverse lentement le front, bas, et lâche une bombe (comme un obus de 155) toutes les 3 s sur leurs tranchées | Deux fois par jour | — | caprice `zeppelin` | É |
| Notre as | Une fois par jour, on envoie l'<ins>as</ins> : il passe trois fois au-dessus de leurs lignes en mitraillant ; son avion est six fois plus solide qu'un autre ; abattu, il tombe avec une <ins>caisse</ins> légendaire | Six passages au lieu de trois | — | caprice `as` | É |
| L'éclipse | Une fois par partie, quand on veut : la nuit tombe en plein jour pendant 1 h 30 ; leurs régiments s'arrêtent, les nôtres obéissent toujours | Deux fois par partie | — | caprice `eclipse` | R |
| La mine | Une fois par partie, on clique une de leurs tranchées : elle saute (un <ins>cratère</ins> géant, un tronçon rasé, une brèche ouverte) | Deux mines | — | caprice `mine` | L |
| Le tremblement de terre | Une fois par partie, quand on veut : le front tremble, des tranchées **des deux camps** s'effondrent au hasard et ensevelissent leurs hommes ; l'avantage, c'est de choisir le moment (eux en pleine marche, nous à l'abri) | Seules **leurs** tranchées s'effondrent | — | caprice `seisme` | M |

## Les hommes et la vue à la personne

| Carte | Niveau I : ce qu'on voit | Niveau II | Niveau III | S'appuie sur | Rareté |
|---|---|---|---|---|---|
| Le porte-bonheur | L'homme qu'on prend <ins>à la personne</ins> court deux fois plus vite sans se fatiguer et tire trois fois plus vite, tant qu'on est dans ses yeux | Ses dix premières balles de chaque jour sont des <ins>balles sûres</ins> | — | `brodequins`, `cartouches`, `lunette` | C |
| Le Lebel à lunette | L'homme qu'on prend <ins>à la personne</ins> a chaque jour vingt <ins>balles sûres</ins> qui portent jusqu'à 400 m | Quarante balles | — | `lunette` | R |
| Le fusil du canonnier | L'homme qu'on prend <ins>à la personne</ins> a chaque jour douze coups où chaque balle est un obus de 75 qui tombe là où elle va | Vingt-quatre coups | — | `canonnier` | L |
| Le clairon | Chaque matin, le premier régiment à qui l'on donne un ordre a le <ins>clairon</ins> pendant 4 h : il court une fois et demie plus vite et il est <ins>sans peur</ins> | Les deux premiers régiments | — | `clairon` | PC |
| Les grenadiers | Au <ins>premier assaut du jour</ins>, chaque homme du régiment lance trois grenades sur ceux d'en face à moins de 30 m | Aux deux premiers assauts | — | `citrons` | R |
| Le lance-flammes | Au <ins>premier assaut du jour</ins>, un homme du régiment reçoit un <ins>lance-flammes</ins> pendant 1 h : il crache le feu à 15 m devant lui, ceux d'en face y brûlent ou s'enfuient | Deux hommes du régiment | Aux deux premiers assauts, deux hommes chaque fois | `lanceflammes` | É |
| Le drapeau | Une fois par partie, un <ins>drapeau</ins> dans la <ins>musette</ins>, à planter où l'on veut : pendant 6 h, le régiment perd quatre fois moins d'hommes, ne part plus en <ins>déroute</ins> et tire une fois et demie plus vite, nos régiments à 50 m aussi ; à la fin, ses blessés se relèvent. Un homme d'en face qui l'atteint l'arrache | Deux drapeaux par partie | — | `drapeau` | L |
| Les renforts du soir | Chaque soir, dix hommes (une <ins>demi-section</ins>) rejoignent notre régiment qui a le moins d'hommes | Vingt hommes (une section) | Quarante hommes (une compagnie) | `demiSection`, `section`, `compagnie` | C |
| Les taxis de la Marne | Une fois par partie, quand on veut : deux <ins>régiments frais</ins> se déploient tout de suite, sans rien prendre à la <ins>réserve</ins> | — | — | `taxi` | M |

## Les engins et les armes

| Carte | Niveau I : ce qu'on voit | Niveau II | Niveau III | S'appuie sur | Rareté |
|---|---|---|---|---|---|
| Le mécanicien | Chaque matin, nos <ins>chars</ins>, sur le champ et au <ins>parc</ins>, sont réparés | Le matin et à midi | — | `outils` | C |
| Le blindage | Nos <ins>chars</ins> ont deux fois plus de points de vie, toute la campagne | Trois fois plus | — | `blindage` | R |
| Les balles incendiaires | Les mitrailleuses de nos avions tuent deux fois plus, toute la campagne | Trois fois plus | — | `incendiaires` | PC |
| Les bombes Aasen | À chaque vol de nos avions, quatre <ins>bombes Aasen</ins> (comme des obus de 155) tombent sur leur passage | Huit bombes | — | `aasen` | R |
| L'escadrille | Deux avions de plus à l'<ins>aérodrome</ins>, toute la campagne | Quatre avions de plus | — | `escadrille` | É |
| La cheddite | Chaque matin, leur <ins>fil de fer</ins> saute sur 60 m devant notre régiment le plus avancé (une brèche pour passer) | 120 m | Devant nos deux régiments les plus avancés | `cheddite` | C |
| Le nid du matin | Chaque matin, un <ins>nid de mitrailleuse</ins> est posé sur notre <ins>première ligne</ins>, devant notre régiment le plus avancé | Deux nids | — | `hotchkiss` | R |

## Maudites (un gros bonus, un défaut visible)

| Carte | Niveau I : ce qu'on voit | Niveau II | Niveau III | S'appuie sur | Rareté |
|---|---|---|---|---|---|
| Les artilleurs ivres | Chaque matin, deux <ins>barrages de 155</ins> dans la <ins>musette</ins> ; **mais** chaque jour, un <ins>tir trop court</ins> : un barrage de 155 tombe sur notre <ins>première ligne</ins>, sans prévenir | Trois barrages le matin ; toujours un seul tir court | — | `fuseeVerte`, caprice `tirCourt` | C |
| Le vent qui tourne | Une fois par jour, on lâche la <ins>nappe de gaz</ins> depuis nos lignes ; **mais** le vent est tiré au hasard : elle peut revenir sur nous | Deux fois par jour | — | caprice `gaz` | PC |
| Le général à cheval | Nos régiments sont <ins>sans peur</ins>, toute la campagne ; **mais** chaque jour, un de nos régiments reçoit un <ins>ordre absurde</ins> : il sort seul à l'assaut et l'on ne peut ni l'arrêter ni le commander pendant 2 h | Le régiment qui sort a le <ins>clairon</ins> | — | `intrepide`, caprice `ordreAbsurde` | R |
| Les chars fous | Chaque matin, un <ins>char</ins> neuf de plus ; **mais** il sort tout seul et fonce droit sur leur première ligne, sans ordre | Deux chars chaque matin | — | `ft`, caprice `charsPerdus` | R |

35 cartes. Les **pistes** d'un run : **la musette** (le dépôt, le train de munitions, la musette profonde, les artilleurs ivres), **à la personne** (le porte-bonheur, le Lebel à lunette, le fusil du canonnier), **les caprices en poche** (le zeppelin, l'as, la mine, l'éclipse), **les engins** (le blindage, l'escadrille, les bombes Aasen, le mécanicien).

## L'audit des 22 cartes (27 nov. : « des cartes ont peu d'utilité, on peut les garder en stock mais pas en jeu »)

La question pour chaque carte : **change-t-elle ce que le joueur fait ou voit sur le champ de bataille ?** Les vrais problèmes d'une bataille : prendre une tranchée (l'assaut), tenir sous la contre-attaque, l'artillerie d'en face, la peur et la déroute, l'usure sur 10 à 15 jours. ★★★ décisive ou spectaculaire et voulue ; ★★ utile, sentie ; ★ presque invisible ou sans décision.

| Carte | Note | Pourquoi |
|---|---|---|
| Le dépôt | ★★★ | des barrages en plus chaque matin, sans recharge : sert tous les jours, on choisit où |
| Le barrage roulant | ★★★ | l'outil de l'assaut : il décide **quand** on attaque, et fait marcher un régiment derrière |
| Le 400 de Douaumont | ★★ | un grand moment par partie ; mais en commun, un seul 220 par partie : rien. Revoir les basses raretés |
| La musette profonde | ★ | du rangement : ne compte que si la musette déborde, rien ne se voit |
| Les coureurs | ★ | deux ou trois caisses par jour, cinq hommes : la vitesse des coureurs ne se remarque pas |
| Le pilote ami | ★★ | plus d'objets, mais au hasard ; fait doublon avec la bonne étoile |
| La bonne étoile | ★★ | idem ; les deux tiennent en une seule carte |
| Les héros | ★★ | peu de morts en face, mais la danse macabre même : un homme qui traverse seul le no man's land |
| Notre zeppelin | ★★★ | spectaculaire, une ligne entière bombardée, on choisit le moment |
| Notre as | ★★★ | idem, et il peut tomber (une caisse légendaire) |
| La mine | ★★★ | on choisit la tranchée : une brèche à prendre, la meilleure ouverture d'un assaut |
| Les renforts du soir | ★★ | invisible sur le moment, mais l'usure de 10 à 15 jours est le vrai ennemi ; dans l'édition itch (sans les paquets de 10 de la soirée), le seul moyen de remplir un régiment |
| Le clairon | ★★ | vitesse et sans peur pour une sortie : bon avec le barrage roulant |
| Le lance-flammes | ★★★ | vide une tranchée, se voit de loin |
| Les grenadiers | ★★★ | idem, au corps à corps du premier assaut |
| La cheddite | ★ | les obus coupent déjà le fil (v0.98.0) : couper du fil le matin ne change presque rien |
| Le mécanicien | ★ | nos chars sont peu nombreux et meurent vite ; réparer au parc ne se voit pas |
| Les bombes Aasen | ★ | quelques bombes sous un avion qu'on ne vise pas : pas de décision |
| Le blindage | ★ | ne compte que si on joue les chars, et ne se voit pas |
| Les artilleurs ivres | ★★★ | la bonne maudite : un gros bonus, et la peur du tir court chaque jour |
| Le vent qui tourne | ★★ | le chaos, voulu ; la décision : lâcher ou non selon le vent |
| Le général à cheval | ★★ | sans peur toute la journée est fort ; l'ordre absurde coûte un régiment, c'est lisible |
| Les chars fous | ★★ | un char de plus, mais sans ordre : drôle, pas toujours utile |

**En stock (gardées dans les données, plus tirées)** : la musette profonde, les coureurs, le pilote ami (fondu dans la bonne étoile), la cheddite, le mécanicien, les bombes Aasen, le blindage. La famille des engins perd ses quatre cartes, celle des largages en garde une : il faut deux séries pour les remplacer.

## Les nouvelles séries proposées (27 nov. ; toutes sur des objets et des caprices qui existent)

**1. La percée (remplace les engins)** : des engins qu'on commande et qui ouvrent un assaut.
- **Le FT du matin** (`ft`) : chaque matin, un char neuf sous nos ordres (les chars fous sans la malédiction) ; plus haut : deux chars, puis blindés.
- **Le moteur gonflé** (`moteur`) : au premier assaut du jour, nos chars vont deux fois plus vite pendant 2 h ; plus haut, à chaque assaut.
- **Le crapouillot** (`crapouillot`) : chaque matin, un tir de mortier dans la musette (un 155 court qui coupe aussi le fil, sur une tranchée proche) ; plus haut, deux, puis matin et midi.
- **Le nid du matin** (`hotchkiss`) : chaque matin, un nid de mitrailleuse posé sur notre première ligne, là où l'on clique ; plus haut, deux.
- **L'escadrille** (`escadrille`, `incendiaires`) : deux avions de plus ; plus haut, leurs balles incendiaires (ils tuent deux fois plus).

**2. La main (à la personne)** : des armes pour l'homme qu'on incarne (bouton « À la personne » de sa fiche) ; le pilier « immersion », et le lot 3 met cette vue au centre.
- **Le Revenant** (`revenant`) : l'homme qu'on incarne est invincible et tire huit fois plus vite pendant 2 h, une fois par jour.
- **Le Chauchat sans enrayage** (`chauchat`) : il porte un fusil-mitrailleur qui ne s'enraye jamais, chaque jour.
- **Le tromblon** (`vb`) : il lance une grenade par seconde pendant 1 h.
- **Le Lebel à lunette** (`lunette`) et **le fusil du canonnier** (`canonnier`) : déjà dans la liste d'origine, à rendre à cette série.

**3. Le drapeau (tenir)** : contre la contre-attaque et la déroute, rejoint la famille des hommes.
- **Le drapeau du matin** (`drapeau`) : chaque matin, un drapeau dans la musette, à planter où l'on veut (quatre fois moins de pertes, plus de déroute autour) ; plus haut, deux.
- **La caisse de cartouches** (`caisseCartouches`) : chaque matin, notre régiment le plus engagé tire une fois et demie plus vite pendant 4 h.
- **La relève** (`releve`) : tous les trois jours, un régiment frais qui ne coûte rien à la réserve ; plus haut, tous les deux jours.
- **Les taxis de la Marne** (`taxi`) : une fois par partie, deux régiments frais tout de suite.

**4. Le chaos en poche (complète les caprices, reprend la bonne étoile)** : des caprices qu'on déclenche quand on veut.
- **L'éclipse** (`eclipse`) : la nuit tombe en plein jour, eux s'arrêtent ; le moment idéal d'un assaut.
- **Les obus perdus** (`obusPerdus`) : une heure d'obus au hasard, mais seulement sur leur moitié du champ.
- **La pluie de caisses** (`pluieCaisses`) : cinq caisses, toutes de notre côté.
- **La bonne étoile** (fondue avec le pilote ami) : des caisses de notre côté, des raretés en plus.
- **Le tremblement de terre** (`seisme`) : seules leurs tranchées s'effondrent.

**5. Deux maudites de plus** :
- **Les obus de tout le monde** (`obusPerdus`, `obus220`) : chaque matin, un barrage de 220 dans la musette ; mais chaque jour, une heure d'obus perdus sur tout le champ, nous compris.
- **La foire aux caisses** (`pluieCaisses`) : chaque jour, une pluie de caisses ; mais elles tombent au milieu, et eux courent aussi.

**Les familles qui en sortent** (six, trois tirées chaque soir) : la musette (le dépôt, le barrage roulant, le 400, le crapouillot), les caprices (le zeppelin, l'as, la mine, les héros, l'éclipse, les obus perdus, la pluie de caisses, la bonne étoile, le tremblement), les hommes (les renforts, le clairon, le lance-flammes, les grenadiers, le drapeau, la caisse de cartouches, la relève, les taxis), la percée (le FT du matin, le moteur gonflé, le nid, l'escadrille), la main (le Revenant, le Chauchat, le tromblon, le Lebel, le canonnier), les maudites (les artilleurs ivres, le vent qui tourne, le général à cheval, les chars fous, les obus de tout le monde, la foire aux caisses). Environ 36 cartes, dont un paquet de départ de ~20.

**Décidé (Jérôme, 27 nov.)** : les sept cartes ★ en stock (la musette profonde, les coureurs, le pilote ami, la cheddite, le mécanicien, les bombes Aasen, le blindage) ; la percée et la main écrites en six raretés et ajoutées ; les deux maudites nouvelles aussi ; la bonne étoile rejoint les caprices. Le drapeau et le chaos en poche restent des propositions. En données : 35 cartes, 28 tirées (`js/data/cartes.js`).

## Les effets en jeu : la première mesure (S1, 29 nov.)

Les effets sont branchés (`js/cartes-effets.js`, `data/cartes-effets.js` ; détail : `docs/domaines/bataille.md`, « Les cartes du soir »). Mesure : **un seul jour**, graine 7, 600 soldats, la carte tenue dès le matin, **un joueur passif** qui vide sa musette toutes les 10 s sur leur première ligne et incarne un homme sans tirer ; les morts **nous / eux** du jour. Sans carte : **53 / 7**. (Script de session, non gardé : à refaire en outil si l'équilibrage commence.)

| Carte | Commune (nous / eux) | Mythique (nous / eux) |
|---|---|---|
| depot | 55 / 8 | 46 / 14 |
| roulant | 49 / 10 | 39 / 41 |
| quatreCents | 48 / 11 | 31 / 90 |
| bonneEtoile | 43 / 7 | 33 / 25 |
| heros | 56 / 49 | 58 / 286 |
| zeppelin | 54 / 15 | 46 / 17 |
| as | 43 / 121 | 35 / 175 |
| mine | 51 / 23 | 51 / 23 |
| renforts | 48 / 7 | 68 / 6 |
| clairon | 53 / 7 | 28 / 21 |
| flammes | 53 / 7 | 53 / 7 |
| grenadiers | 53 / 7 | 53 / 7 |
| ftMatin | 60 / 11 | 35 / 25 |
| moteur | 53 / 7 | 53 / 7 |
| crapouillot | 31 / 29 | 44 / 23 |
| nidMatin | 45 / 4 | 42 / 5 |
| escadrille | 53 / 7 | 53 / 7 |
| revenant | 53 / 7 | 53 / 7 |
| chauchat | 53 / 7 | 53 / 7 |
| tromblon | 52 / 15 | 66 / 54 |
| lunette | 53 / 7 | 53 / 7 |
| canonnier | 53 / 7 | 53 / 7 |
| artilleursIvres | 90 / 25 | 36 / 42 |
| ventQuiTourne | 51 / 34 | 42 / 77 |
| chargeFolle | 92 / 45 | 98 / 54 |
| charsFous | 46 / 71 | 34 / 239 |
| obusDeTous | 41 / 25 | 45 / 35 |
| foireCaisses | 55 / 16 | 66 / 13 |

**Ce qu'on lit** (un jour, un joueur passif : un ordre de grandeur, pas un équilibrage) :
- **Trop fortes, sans rien faire** : les héros mythiques (286 morts en face : trois hommes invincibles, deux fois par jour), les chars fous (71 en commun, 239 en mythique : des chars contre une IA qui ne s'en défend pas), l'as (121 dès le commun). À revoir avant l'écran : moins de héros ou plus courts, l'as en « une fois par partie » plus longtemps.
- **Le 400 de Douaumont mythique** (90) et **le barrage roulant mythique** (41) : forts mais visés, c'est voulu.
- **Les maudites coûtent** : l'ordre absurde du général à cheval double nos pertes (92 et 98 contre 53) ; les artilleurs ivres en commun aussi (90). Le défaut se voit : c'est le but.
- **Invisibles sans le joueur** (aucun effet mesuré) : le clairon, les lance-flammes, les grenadiers, le moteur (il faut des ordres, des assauts), la main (il faut tirer à la personne), l'escadrille (il faut faire voler les avions). À mesurer avec un joueur scripté qui donne des ordres et tire.
- La mine mythique vaut la commune sur un jour (une mine par jour, une par partie au premier) : la différence est sur la bataille entière.

## Les couches : retirées (Jérôme, 29 nov.)

Dix proposées, cinq dessinées au labo, puis tout retiré : `docs/archives/cartes-couches.md`. Ne pas reconstruire.

## Le glossaire du survol

Ce que dit la bulle quand on survole un terme souligné. Une ligne, des chiffres ; une icône quand le jeu en a déjà une (celles des catégories de `CATEGORIES` et des caprices).

**L'image (Jérôme, 26 nov.)** : en production, chaque bulle montre une image au-dessus de sa ligne : une capture de l'interface (un bouton, une barre, une fenêtre) ou une capture du jeu (le zoom est indiqué) qui montre la chose telle que le joueur la verra. Les images se tirent du jeu lui-même, à graine fixe (un script de captures, comme `outils/captures.mjs`), pour être refaites quand l'écran change ; elles sont en basse résolution, à la palette du jeu.

| Terme | La bulle | L'image de la bulle |
|---|---|---|
| <ins>musette</ins> | Ce que vous gardez pour plus tard : 3 objets au plus, lancés avec les touches 7, 8, 9 puis un clic sur le terrain | Capture de l'interface : les trois emplacements de la musette au-dessus du râtelier, un objet dans chacun (liseré de rareté), les chiffres 7, 8, 9 |
| <ins>salve de 75</ins> | 24 petits obus en quelques secondes, là où l'on clique ; tue les hommes à découvert, abîme peu les tranchées | Le jeu, zoom 4 : une salve de 75 qui tombe sur des hommes à découvert, petites gerbes serrées |
| <ins>barrage de 155</ins> | 12 obus moyens ; creuse le sol, abîme les tranchées | Le jeu, zoom 4 : un barrage de 155 sur une tranchée, des cratères moyens dans le parapet |
| <ins>barrage de 220</ins> | 6 gros obus ; chacun crève une tranchée et laisse un cratère | Le jeu, zoom 4 : la même tranchée après un 220, coupée par un grand cratère |
| <ins>barrage roulant</ins> | Trois salves de 75 qui avancent de 30 m toutes les 8 s ; une troupe qui marche juste derrière arrive sur des tranchées sonnées | Le jeu, zoom 2 : trois lignes d'explosions qui avancent, un régiment qui marche derrière (une flèche montre le sens) |
| <ins>obus de 400</ins> | L'obus mythique : quatre barrages de 220 au même endroit | Le jeu, zoom 2 : le champ après l'obus de 400, un trou béant au milieu des lignes |
| <ins>caisse</ins> | Un avion la largue au-dessus du no man's land ; le premier homme, d'un camp ou de l'autre, qui l'atteint prend l'objet | Le jeu, zoom 8 : une caisse sous son parachute, puis l'objet qui flotte sous sa flèche de couleur |
| <ins>coureurs</ins> | Les 5 hommes de chaque camp, à moins de 160 m, qui courent vers une caisse qui descend | Le jeu, zoom 4 : des hommes des deux camps qui courent vers une caisse qui descend |
| <ins>avion de largage</ins> | L'avion qui lâche les caisses : un toutes les 3 à 5 heures du jour | Le jeu, zoom 4 : l'avion de largage au-dessus du no man's land, la caisse qui se détache ; à côté, l'annonce à l'écran |
| <ins>rareté</ins> | Commun, peu commun, rare, épique, légendaire, mythique : la couleur de la flèche au-dessus de l'objet | Planche : les six flèches de rareté côte à côte, de commun à mythique, avec leur nom |
| <ins>pluie de caisses</ins> | Cinq avions à la suite, cinq caisses le long du front, cinq courses en même temps | Le jeu, dézoomé : cinq parachutes le long du front ; à côté, le bandeau du caprice |
| <ins>caprice</ins> | Un événement par jour, annoncé 12 s avant ; d'habitude il tombe au hasard sur un camp | Capture de l'interface : l'annonce d'un caprice (icône, nom, compte à rebours de 12 s) |
| <ins>première ligne</ins> | La tranchée la plus proche de l'ennemi | Le jeu, zoom 2 : nos tranchées, la plus proche de l'ennemi entourée |
| <ins>invincible</ins> | Les balles et les obus ne le blessent pas | Le jeu, zoom 8 : un héros qui court sous les balles, l'icône du boost au-dessus de lui |
| <ins>balles sûres</ins> | Chaque balle tue celui qu'elle vise | Capture de l'interface : la fiche d'un homme avec le Lebel à lunette et le compte des balles qui restent |
| <ins>zeppelin</ins> | Un dirigeable lent et bas qui traverse le front en lâchant ses bombes (comme des 155) ; on peut l'abattre | Le jeu, zoom 4 : le zeppelin bas au-dessus des tranchées, des bombes qui tombent |
| <ins>as</ins> | Un pilote d'élite : trois passages de mitrailleuse, un avion six fois plus solide | Le jeu, zoom 4 : l'avion de l'as en rase-mottes, la traînée de ses rafales au sol |
| <ins>cratère</ins> | Un trou d'obus ; un grand cratère ouvre un passage dans la tranchée, et l'eau y monte s'il pleut | Le jeu, zoom 8 : un grand cratère qui coupe une tranchée, de l'eau au fond |
| <ins>à la personne</ins> | Le bouton « À la personne » de la fiche d'un homme : on voit par ses yeux, on le fait marcher, viser et tirer soi-même | Deux captures côte à côte : le bouton « À la personne » de la fiche d'un homme, puis la vue par ses yeux |
| <ins>clairon</ins> | Le régiment court une fois et demie plus vite et n'a plus peur | Le jeu, zoom 4 : un régiment qui charge, l'icône du clairon au-dessus ; sa barre dans la rangée des régiments |
| <ins>sans peur</ins> | Le régiment ne recule jamais sous le feu et ne part pas en déroute | Capture de l'interface : la barre de moral d'un régiment, marquée sans peur (pleine, verrouillée) |
| <ins>déroute</ins> | Un régiment brisé fuit vers l'arrière et n'obéit plus jusqu'à ce qu'il se reforme | Le jeu, zoom 4 : un régiment en déroute qui reflue vers l'arrière ; sa carte de régiment marquée « en déroute » |
| <ins>premier assaut du jour</ins> | Le premier régiment envoyé, ce jour-là, au-delà de notre première ligne (dans le no man's land ou chez eux) | Schéma sur une capture dézoomée : notre première ligne en trait, la flèche d'un régiment qui la franchit |
| <ins>lance-flammes</ins> | Le lance-flammes Schilt, l'arme française de 1915 : un jet de feu à 15 m, deux fois par seconde | Le jeu, zoom 8 : un homme qui crache le feu dans une tranchée ennemie |
| <ins>drapeau</ins> | Planté, il tient le régiment autour de lui ; si un homme d'en face l'atteint, il l'arrache | Le jeu, zoom 8 : le drapeau planté, le cercle de 50 m autour, les régiments qu'il touche |
| <ins>demi-section</ins> | Dix hommes ; une section en fait vingt, une compagnie quarante | Planche : 10, 20, 40 silhouettes en rang, sous les mots demi-section, section, compagnie |
| <ins>régiments frais</ins> | Des régiments complets, reposés, qui n'ont pas encore combattu | Le jeu, zoom 4 : un régiment frais qui sort de la caserne, sa carte de régiment pleine |
| <ins>réserve</ins> | Les régiments frais qui attendent à la caserne ; on les envoie pour relever un régiment épuisé | Capture de l'interface : la caserne ouverte, la liste des régiments en réserve |
| <ins>chars</ins> | Nos chars FT : on les envoie depuis le parc vers leurs lignes ; ils tirent au canon | Le jeu, zoom 8 : un char FT de notre camp qui avance vers leurs lignes |
| <ins>parc</ins> | Le bâtiment du camp où attendent et se réparent les chars | Capture de l'interface : la fenêtre du parc, la liste des chars (déployés, au parc, détruits) |
| <ins>bombes Aasen</ins> | Des bombes à main lâchées par nos aviateurs | Le jeu, zoom 4 : un de nos avions qui lâche ses bombes, les explosions sur son passage |
| <ins>aérodrome</ins> | Le bâtiment du camp d'où partent nos avions | Capture de l'interface : la fenêtre de l'aérodrome, la liste de nos avions |
| <ins>fil de fer</ins> | Les barbelés devant leurs tranchées : un homme qui les traverse va au pas, à découvert | Le jeu, zoom 8 : les barbelés devant leur tranchée, avec une brèche ouverte par la cheddite |
| <ins>nid de mitrailleuse</ins> | Une mitrailleuse Hotchkiss dans un abri : elle balaie le no man's land devant elle | Le jeu, zoom 8 : un nid Hotchkiss sur notre tranchée, son cône de tir ; à côté, sa fiche |
| <ins>tir trop court</ins> | Notre artillerie se trompe de réglage : un barrage tombe sur nos propres hommes | Le jeu, zoom 4 : un barrage qui tombe sur notre propre tranchée, l'annonce du caprice à côté |
| <ins>nappe de gaz</ins> | Un nuage de chlore qui dérive avec le vent 2 h ; ceux qui sont dedans ne tirent plus, fuient ou tombent | Le jeu, zoom 2 : le nuage de gaz qui dérive, une flèche pour le vent |
| <ins>ordre absurde</ins> | L'état-major envoie un régiment à l'assaut, tout de suite ; pendant 2 h, on ne peut plus lui donner d'ordre | Le jeu, zoom 4 : un de nos régiments qui sort seul ; sa carte de régiment marquée verrouillée (cadenas, 2 h) |

Le survol se construit une fois pour toutes (un module : le terme, sa bulle), et sert aussi aux fiches des objets et aux bandeaux des caprices.

## Ce qu'un joueur neuf ne comprend pas (relecture du 25 nov.)

En lisant les cartes comme quelqu'un qui découvre le jeu :

1. **« Au premier assaut du jour, un homme du régiment porte le Schilt »** : trois inconnues. « Schilt » est le nom d'un lance-flammes français de 1915 : la carte dit maintenant « lance-flammes » et le nom passe dans la bulle. « Le premier assaut du jour » n'existe pas en jeu : il faut une règle (proposée : le premier régiment envoyé au-delà de notre première ligne ce jour-là). « Porte » ne dit pas l'effet : la carte dit maintenant 1 h, 15 m, brûlent ou fuient. Même chose pour « Les grenadiers ».
2. **« L'homme qu'on incarne »** : le joueur ne sait pas qu'on peut voir par les yeux d'un homme. Le terme devient « à la personne », le nom du bouton de la fiche, souligné. Et la carte doit dire ce qui se passe si on n'y va jamais : rien (c'est une piste de jeu, pas un bonus pour tous).
3. **Les calibres (75, 155, 220, 400)** ne parlent à personne : la carte donne le nombre d'obus, la bulle dit ce que fait chacun (tue / creuse / crève une tranchée).
4. **Les caisses sont à tout le monde** : « Le pilote ami » et « La bonne étoile » donnent aussi des caisses (et de meilleures) à l'ennemi, s'il court plus vite. Écrit tel quel, le joueur croit que les caisses sont les siennes. À trancher : la caisse du pilote ami tombe du côté de nos lignes (un paramètre de largage, pas une mécanique), ou la carte dit franchement « pour le premier qui y court ».
5. **« La musette profonde »** : 5 objets, mais la musette n'a que trois touches (7, 8, 9). Il faut une touche de plus (0 ?) ou que la musette fasse défiler ses objets.
6. **« Le tremblement de terre »** frappe les deux camps : sans le dire, le joueur ne voit pas pourquoi le prendre. La carte le dit ; le niveau II le rend à nous seuls (le caprice tire déjà ses tranchées : il suffit de filtrer le camp).
7. **« Les héros (eux n'en ont pas) »** : la parenthèse supposait qu'on connaisse le caprice ordinaire. Dit en clair.
8. **Les noms qui ne disent pas l'effet** : « Le porte-bonheur » (on attend de la chance, c'est de la vitesse) et « Le cuirassé » (on attend un navire, c'est l'obus de 400). Proposé : « Les brodequins » et « Le 400 de Douaumont ».
9. **« Chaque matin, dans la musette »** quand la musette est pleine : l'objet est-il perdu ? Le joueur ne le saura pas. À dire sur la carte, ou l'objet attend qu'une place se libère.

## Le niveau III

Possible, mais pas partout :

- **Le compte** : une bataille de 10 à 15 soirs, 3 cartes par soir, un paquet de ~20 cartes au départ. Tirer une carte trois fois et la garder trois fois n'arrive qu'à celui qui suit une piste : c'est une récompense, pas la règle. Le niveau III ne pèse donc pas sur l'équilibre ordinaire.
- **Là où il marche** : quand le jeu a déjà une marche visible au-dessus (les renforts : demi-section, section, compagnie ; le dépôt : 75 puis 155 ; la cheddite : un puis deux régiments ; les coureurs : plus vite, plus nombreux, plus loin). Le joueur voit le saut.
- **Là où il casse** : un « une fois par partie » mythique passé à trois (trois obus de 400, trois tremblements) devient le jeu entier ; un « deux fois plus » passé à « quatre fois plus » redevient un pourcentage. Ces cartes s'arrêtent au niveau II.
- **Décidé (Jérôme, 25 nov.)** : niveau II pour toutes (sauf les taxis), niveau III pour sept cartes (le dépôt, les coureurs, la pluie de caisses, les héros, le lance-flammes, les renforts du soir, la cheddite). Une carte au plus haut niveau ne revient plus dans les tirages.

## Retirées de la première liste (elles demandaient une mécanique absente)

Les obus rebondissants, l'entonnoir, le dépôt qui saute, la mine de Messines en trois nuits (le joueur ne voit pas le résultat : remplacée par « La mine », le caprice), le barrage qui marche, le tremblement sur commande (remplacé par le caprice), les taupes, la forêt de Birnam, les cyclistes, la roulante, les pigeons, les chiens, les éléphants (les canons n'ont pas de place sur le terrain), la cavalerie, le char-tortue, le train blindé, l'écluse, le gel, l'as aveugle, le cinéaste, le faiseur de pluie, l'œil du tireur (le ralenti). Certaines pourront revenir **le jour où leur mécanique existe** (une particularité de campagne, un boss) : on ajoute alors la mécanique d'abord, la carte ensuite.

## Décidé le 26 nov. (Jérôme)

- **Six familles, trois tirées chaque soir** : la musette, les largages, les caprices en poche, les hommes, les engins, les maudites (les sections de ce document).
- **Les paquets** : 70 mats, 25 brillants, 5 roses sur 100.
- **Les raretés dans un paquet** : mat, celles des caisses (50, 25, 13, 7, 4, 1 sur 100) ; brillant, au moins une carte rare ou mieux ; rose, une carte mythique, les autres aux chances des caisses.
- **Une carte mythique déjà tenue** n'est plus proposée : une autre carte de la même famille la remplace au tirage.
- **Le premier assaut du jour** : le premier régiment envoyé ce jour-là au-delà de notre première ligne.
- **L'objet du matin, musette pleine** : il attend qu'une place se libère (une petite pile à côté de la musette) ; rien n'est perdu.
- **La musette profonde** : touches 7, 8, 9, 0 et le tiret.
- **La suite** : les données (`data/cartes.js`) et la règle (`js/cartes.js` : tirage à graine, carte gardée, effets, tests, sauvegarde), avant l'écran.
- Les paquets (trois à choisir, 3 à 5 cartes, mat / brillant / rose), les cinq raretés de carte (le peu commun retiré, Jérôme, 2 déc.) et leurs matières, l'ouverture qu'on déchire : voir « Le modèle » en tête.
- La rareté remplace les niveaux II et III : une carte tirée de nouveau prend la rareté au-dessus.
- Le dessin de carte : l'étiquette.

## Décidé le 25 nov. (Jérôme)

- Le niveau III : sur les sept cartes proposées seulement (remplacé le 26 nov. par la rareté).
- Les caisses du pilote ami et de la bonne étoile tombent du côté de nos lignes (un réglage du largage).
- La musette profonde : des touches à la suite de 7, 8, 9 (0, puis une cinquième).

## Ce qui reste à décider

- Le tri de la liste et le paquet de départ (proposé : ~20 cartes ; les autres se débloquent par les campagnes finies).
- Le bouton qui déclenche un caprice en poche (la musette, touches 7-8-9, est l'endroit naturel).

## Les images des 28 cartes (3 déc.)

Toutes tournées dans le moteur (`node outils/cartes-images.mjs`, graine 3, une scène par carte dans `SCENES` ; `assets/cartes/`, 1,3 Mo ; la liste : `js/data/cartes-images.js`). Pièges de la mise en scène, et leur coût :
- **Un caprice forcé (`forcerCaprice`) part tout de suite**, sans les 12 s d'annonce : la mine (6 s) avait déjà sauté à 13 s, l'image ne montrait que le sol ; tournée à 3 s.
- **Un avion vole à 55 m** : une caméra qui vise le sol ne montre que son ombre (l'as, l'escadrille) ; `suivre` et `surAvion` donnent la hauteur (`haut`).
- **Les caisses d'une pluie tombent loin les unes des autres** : leur milieu ne montre rien ; `surCaisses` cadre la plus basse sous son parachute, serrée comme le dépôt.
- **Le lance-flammes** : quatre hommes posés à 7 m de leur tranchée, l'objet en main (`auContact`) ; le jet de feu ne se voit pas encore (l'image montre les hommes et leurs anneaux d'objet) : à reprendre.

## Sans doublon (Jérôme, 4 déc., v0.176.9)

Un paquet tire ses cartes **sans remise** (`tirerOffre` de cartes.js) : s'il y a moins de cartes proposables que la taille tirée (3 à 5), le paquet est plus petit. Coût d'avant : en partie 1 d'une campagne (beaucoup de cartes coupées), un paquet montrait cinq fois « Le nid du matin » à cinq raretés. Le tirage change donc pour une graine donnée (les offres d'une même graine ne sont plus les mêmes qu'en v0.176.8). Test : « sans doublon » (test/cartes.test.mjs). **Tranché (Jérôme, 4 déc., v0.176.10)** : jamais un paquet d'une seule carte ; une famille n'est proposée que si elle a encore au moins deux cartes (`SOIR_CARTES.minimum` de data/cartes.js) ; s'il en manque, moins de paquets ce soir-là.

**L'ouverture (même jour, v0.176.11)** : la lumière (la colonne et les rais) est une couche de la table, `.bo-halo` (z-index 5), **sous** les cartes posées (10 et plus) et derrière le sachet (60) ; elle reste pendant toute la sortie et s'efface en 2,2 s, une demi-seconde après la dernière carte (Jérôme : « les lumières doivent rester et disparaître discrètement après la dernière carte ; elles apparaissent sous les cartes, en rayons réalistes et aléatoires »). Les rais : 9 à 24 selon la rareté, chacun son angle, sa longueur, sa largeur (effilé vers le sachet), son flou, son heure d'allumage et son vacillement, tirés de la graine de l'ouverture. **La source (v0.176.12 ; Jérôme : « elle doit sortir de l'ouverture »)** : une lueur sur la bouche du sachet (`.bo-bouche`, dans le sachet, devant sa face), qui vacille ; sans elle, les rais posés derrière le sachet semblaient venir de derrière lui. **La couleur suit le sachet (v0.176.13 ; Jérôme : « lumière blanche, bleue et mythique en fonction des sachets »)** : `LUMIERE_PAQUET` de labo-cartes-soir.js : blanche (os) au mat, bleue (le bleu du rare) au brillant, mythique (les deux tons de la brillance du mythique, des rais mêlés d'os) au rose ; la force et le nombre des rais suivent toujours la carte la plus rare. Coût d'avant : dans le sachet, la lumière passait au-dessus des cartes et les voilait ; la v0.176.10 l'éteignait à la première carte, trop tôt.

## Plus aucun marron (Jérôme, 4 déc., v0.176.14)

« Enlever complètement les reflets marrons (et couleur marron) de toutes les cartes et boosters ; os pour les cartes communes et le booster commun ; les reflets du booster bleu sont turquoise et bleu ciel. » Fait dans `labo-cartes-soir.js` (le jeu et le labo) :
- **Les cartes** : le fond est l'os (`.cs-c`, `.cs-b`), l'image vide sur la brume ; le liseré et les losanges du commun en brume (le gris os des caisses tirait sur le marron) ; les flancs du relief foncés au noir, plus à la terre ; les titres irisés de l'épique, du légendaire et du mythique en reflets foncés (`FONCE`), lisibles sur l'os.
- **Les paquets** : leur couleur suit la rareté, plus la famille (la glaise de la musette et l'herbe morte de la percée étaient marron) : os au commun (encre sombre, flancs de brume), bleu horizon au brillant, rose du mythique au rose ; les dégradés du métal, les tranches, les soudures et le coussin foncés au noir. Le brillant : des reflets et une encre turquoise et bleu ciel (`REFLETS_BRILLANT`, une exception de la palette), sa lumière aussi.
- **Pas touché** : les variantes anciennes du labo (le paquet ficelé, l'enveloppe, la caisse) ; le papier sombre du soir qui porte les cartes (celui du jeu) ; la terre comme encre des textes (le plus sombre de la palette).

## Les paquets et les images qui tournent (Jérôme, 4 déc., v0.176.15)

- **Les armes et les engins tournent** (« si c'est une arme, on doit voir l'arme en gros plan, sans fond, si possible une animation de rotation ; idem s'il s'agit
  d'un véhicule ») : `outils/cartes-rotations.mjs` tourne une fois les modèles 3D du jeu (les objets parachutés, le Schneider, le SPAD, le zeppelin :
  `zeppelinModele` de rendu/caprices.js) en 32 vues à fond transparent, en une bande `assets/cartes/<id>-tour.png` ; la carte en fait défiler le fond
  (`.cs-rot`, 3,2 s). Seize cartes (`MODELES` de l'outil) ; les autres gardent leur scène du moteur. Piège : une bande large déplacée par `transform`
  débordait de la carte (la 3D de l'ouverture ignore `overflow: hidden`) : c'est le fond qui défile, la boîte reste en place.
- **La déchirure n'existe qu'au clic** : avant, la soudure du haut est droite ; `corps._dechirer()` pose la ligne irrégulière quand la déchirure commence.
- **Les rayons sortent du milieu du sachet** : la couche de lumière est posée à mi-hauteur, derrière lui ; des rais naissent sans cesse (tous leurs traits
  tirés au hasard : angle, longueur, largeur, opacité, flou du bord, durée de vie), s'éteignent et sont remplacés, jusqu'à l'effacement après la dernière carte.
- **Les paquets « pauvres »** (Jérôme a retenu les quatre propositions) : une texture imprimée à l'encre (le grain du mat, les petits points du brillant, les
  nuages du rose : un bruit SVG dont la valeur fait l'opacité d'une encre de la palette) ; l'illustration de la famille (le modèle de sa carte `vedette`,
  data/cartes.js, qui tourne) dans une fenêtre à cadre doré biseauté (« l'image sur le booster n'a pas de cadre ») ; un reflet holographique qui suit le
  curseur sur toute la face, et des crans plus marqués qui brillent sous lui ; un sceau doré en relief (« CYCLOPÉEN » autour, l'icône de la famille ; l'or
  est l'orange des raretés éclairci d'os) ; la mise en scène du soir (`miseEnScene`) : les paquets tombent en tournant, rebondissent avec un froissement de
  papier (`son.interface_('papier')` ; la déchirure : `'dechire'`), puis flottent et respirent au-dessus d'un halo de leur rareté.

## Le choix définitif, les images explicites, le mythique en relief (Jérôme, 4 déc., v0.177.0)

- **L'illustration du paquet sans cadre** (« l'image est sur fond transparent ; elle n'a pas de texture mais un relief, comme un pin au-dessus ») : le
  modèle est posé à même le sachet, avec un liseré clair en haut, sombre en bas et une ombre portée (`PIN` de labo-cartes-soir.js, des `drop-shadow`).
- **Tout reste jusqu'au choix** (« la disparition du paquet ne va pas du tout, son ombre et les rayons restent ») : le sachet, son halo et les rayons restent
  pendant qu'on regarde les cartes ; **le clic garde la carte** (Jérôme a choisi « définitif au clic » : pas de bouton « Garder »), tout le reste s'éparpille
  hors de l'écran en tournant (`disperser`), la carte gardée vient au milieu avec l'éclat de sa rareté, puis « Continuer la bataille ».
- **Des images explicites partout où le jeu a un modèle** (« les images qui donnent un renfort de soldats doivent montrer une foule ») : `cartes-rotations.mjs`
  sait aussi poser les hommes du jeu (le soldat articulé : ils marchent sur place en boucle, vus de trois quarts ; le nuanceur ignore la matrice de l'objet,
  c'est donc la caméra qui tourne pour un homme seul) et le parachute des largages. Les renforts ont **une image par rareté** (`renforts-<rareté>-tour.png` :
  10, 20, 30, 40, 80 hommes, comme le texte) ; les héros chargent baïonnette en avant ; le Revenant épaule. Les caisses, le barrage roulant, les obus, les
  bombes, le blindage, les outils, la cheddite, les brodequins, le biplan ami ont leur objet du jeu. **Restent des scènes** (aucun modèle) : la bonne étoile,
  le vent qui tourne, le général à cheval, la mine, les artilleurs ivres ; les captures remplacées par un modèle sont retirées, et `cartes-images.mjs` ne
  retourne plus une scène qui a son modèle (sauf `--carte`).
- **Le mythique** (« le fond de l'image est celui de la carte, pas de cadre, l'image plus grande, effet pin ») : ni fond ni bord, le modèle déborde de sa boîte
  (la hauteur du texte ne bouge pas : mesuré, aucun texte ne sort de plus de 6 px, comme le commun) avec le relief `PIN` ; une scène s'y fond par ses bords.
- **Le labo** : « Toutes les cartes » (sujet « Les cartes du soir », A) montre chaque carte par famille à la rareté choisie ; les 38 variantes anciennes et deux
  sujets vides sont archivés (`docs/archives/labo-archive.md`, « Le nettoyage du 4 décembre »).

## Le coureur et la typographie (Jérôme, 4 déc., v0.177.1)

- **« Montre un homme qui court pour les coureurs »** : le jeu n'a pas d'allure de course (la marche seule, `poseDe` de pose-soldat.js). `cartes-rotations.mjs`
  la fait pour l'image (`course` : la marche amplifiée, de grandes foulées, le genou haut derrière, le buste penché de 0,32 rad, le corps qui monte à chaque
  appui, le fusil à deux mains par `porterArme`), posée image par image par `poserLibre` (la pose libre de l'atelier d'animation). Les brodequins sont retirés.
- **La typographie des cartes** (« des points-virgules en début de ligne, etc. ») : la règle des bulles du jeu (`typographie` de hud/infobulle.js : une
  insécable avant « : ; ! ? », dans les guillemets), plus un nombre qui ne quitte pas son unité (« 3 h », « 40 hommes ») : `typo` et `typographier` de
  labo-cartes-soir.js, sur le texte des cartes, les termes, leur bulle ; l'écran du soir de l'édition itch la pose sur tout ce qui s'y écrit (un
  `MutationObserver`, jamais sur une feuille de style). Mesuré sur les 175 cartes des cinq raretés (la place de chaque caractère) : avant, deux lignes
  commençaient par « ; » (l'escadrille et les obus de tout le monde, en mythique) ; après, aucune.

## La chute, la bulle, les raretés lisibles (Jérôme, 4 déc., v0.177.2)

- **« La chute des paquets est très laide, ils montent en glissant de bas en haut »** : le paquet partait de 520 px au-dessus, sous une courbe d'accélération
  globale qui le gardait en haut presque toute la durée ; la scène du soir le coupe (`overflow: hidden`, pour l'éparpillement) : on ne voyait que la fin,
  10 px trop bas, puis le rebond qui remontait. Maintenant (`miseEnScene`) il tombe vers la table depuis l'œil (grand ×1,6 et flou, puis à sa taille), reste
  dans le cadre, s'écrase un instant au contact (×1,04 sur ×0,95) et se pose : aucun mouvement vers le haut.
- **La bulle d'un terme au mauvais endroit** : elle était dans le papier du soir, dont un ancêtre est transformé : `position: fixed` prenait ce papier pour
  repère. Une seule bulle, dans `<body>`. L'image à faire (« image : … ») ne s'y montre plus qu'au labo (`brancherBulles(r, { maquette: true })`).
- **Les raretés** (« on a à nouveau du mal à distinguer les types de cartes ») : le liseré s'épaissit à chaque rang (`LISERE` : commune 0, rare 3, épique 4,
  légendaire 5, mythique 6 px ; l'image lui cède sa place, pas le texte) ; l'épique a un foil irisé mauve (l'orange des raretés passe au mauve `RC.epique`,
  avec les reflets bleu et rose), un halo mauve et un fond d'image mauve pâle ; la légendaire est dorée partout (le fond de la carte et de l'image, `OR`, un
  reflet irisé qui suit le curseur, un grain de paillettes). Le mythique garde une image souple (un texte long lui reprend de la place). Mesuré : aucun texte
  ne sort de la carte sur les 175 cartes.
