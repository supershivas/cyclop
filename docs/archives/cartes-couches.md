# Les couches des cartes du soir (archivé le 29 nov.)

Retirées : Jérôme, 29 nov. (« on oublie les couches pour les cartes »). Cinq avaient un dessin au labo (variante « Les couches », v0.170.8), la règle n'a jamais été écrite ; coût d'une reprise : un état par carte (jours restants, rareté tirée), un ruban et un filtre de plus par rareté.

## Les couches (proposition, 29 nov. : « une couche, brûlée, noyée, ancienne… s'ajoute à une carte existante, comme un foil, et change son effet »)

Une couche se pose sur n'importe quelle carte, par-dessus la matière de sa rareté, et change sa règle. Toutes s'appuient sur ce qui existe (la pluie, les pertes du jour, la déroute, les blessés qui se relèvent, la nappe de gaz).

| Couche | L'effet | Ce qu'on voit |
|---|---|---|
| Brûlée | l'effet compte double ; la carte se consume en trois jours, puis disparaît | des bords calcinés qui avancent chaque jour, des braises |
| Noyée | les jours de pluie, l'effet compte double ; par temps sec, rien | papier gondolé, encre qui coule, gouttes |
| Ancienne | l'effet de la rareté au-dessus, un jour sur deux | sépia, craquelures, coins écornés |
| Sanglante | l'effet grandit avec nos morts de la veille (un cran par centaine) | des éclaboussures (le sang, exception de la palette) |
| Trouée | deux fois par jour, mais rate une fois sur trois | trois trous de balle, la lumière au travers |
| Censurée | sa rareté est tirée chaque matin (de commune à mythique), cachée jusqu'à l'aube | bandes noires sur le texte, tampon « CENSURÉ » |
| Endeuillée | quand un de nos régiments part en déroute, l'effet joue une fois de plus, tout de suite | liseré noir de faire-part, crêpe |
| Bénie | le soir où elle a joué, les blessés de notre régiment le plus éprouvé se relèvent | image pieuse en filigrane, halo pâle |
| Enterrée | dort deux jours, puis joue à deux raretés de plus | terre collée, une motte sur un coin |
| Gazée | chaque fois qu'elle joue, une petite nappe de gaz part devant leurs lignes ; le vent est au hasard | un voile de brume qui dérive, un masque à gaz en filigrane |

**Gardées (Jérôme, 29 nov.)** : brûlée, sanglante, censurée, enterrée, endeuillée (`COUCHES` de `js/data/cartes.js` ; le dessin au labo, sujet « Les cartes du soir », variante « Les couches ») ; noyée, ancienne, trouée, bénie et gazée sont écartées.

Proposé pour la règle : une couche par carte (une nouvelle remplace l'ancienne) ; environ une carte sur dix en porte une, un paquet rose toujours ; la couche se lit par son nom sur un ruban en travers de la carte, expliqué au survol ; elle se superpose au foil de la rareté.
