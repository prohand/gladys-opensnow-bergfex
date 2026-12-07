# OpenSnow / Bergfex

L'enneigement des stations de ski dans Gladys : hauteur de neige au sommet et en bas des pistes, neige fraîche des dernières 24 heures, remontées et pistes ouvertes, état de la neige et risque d'avalanche. Les bulletins viennent de [bergfex](https://www.bergfex.fr) (Alpes et Europe centrale, sans compte) et de l'[API OpenSnow](https://opensnow.com/api/) (monde entier, clé d'API réservée aux partenaires d'OpenSnow).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **OpenSnow / Bergfex** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** de l'intégration :

- **Stations bergfex** : les stations à suivre sur bergfex, séparées par des virgules. Ouvrez la page de la station sur [bergfex](https://www.bergfex.fr/schneebericht/) et copiez son adresse (`https://www.bergfex.com/les-saisies/schneebericht/`) ou seulement le chemin après le domaine (`les-saisies`). Les adresses des autres sites bergfex (`bergfex.fr`, `bergfex.at`…) fonctionnent aussi.
- **Clé d'API OpenSnow** (facultative) : la clé qu'OpenSnow fournit à ses partenaires commerciaux. Sans elle, les stations OpenSnow sont ignorées.
- **Stations OpenSnow** : identifiants OpenSnow (`alta`) ou numéros, séparés par des virgules.
- **Intervalle de rafraîchissement** : minutes entre deux lectures des bulletins, de 15 à 1440 (30 par défaut). Les stations publient leur bulletin une ou deux fois par jour.

Enregistrez, puis cliquez sur **Vérifier les stations** : l'intégration lit toutes les stations tout de suite et indique, pour chacune, si son bulletin a pu être lu.

> bergfex n'a pas d'API publique : comme l'intégration Home Assistant, celle-ci lit les pages publiques des stations. bergfex protège son site contre les robots (Cloudflare) et peut refuser certaines requêtes ; l'intégration le signale (« refusé par la source ») et ne cherche jamais à contourner la protection.

## Appareils

Allez dans **Découverte** : chaque station apparaît comme un appareil ; ajoutez celles qui vous intéressent. Chaque appareil a ces fonctionnalités :

| Fonctionnalité               | Unité | Source   |
| ---------------------------- | ----- | -------- |
| État (open, closed)          | texte | les deux |
| Hauteur de neige (sommet)    | cm    | les deux |
| Hauteur de neige (vallée)    | cm    | les deux |
| Neige fraîche (24 h)         | cm    | les deux |
| Remontées ouvertes           | -     | les deux |
| État de la neige             | texte | les deux |
| Pistes ouvertes              | km    | bergfex  |
| Niveau de risque d'avalanche | 1-5   | bergfex  |
| Pistes ouvertes (nombre)     | -     | OpenSnow |

Une valeur que la station ne publie pas reste vide (jamais mise à zéro). Avec OpenSnow, les hauteurs au sommet et en vallée sont le haut et le bas de la fourchette d'enneigement, ou l'enneigement de base sans fourchette.

## Scènes et tableaux de bord

**Déclencheurs de scène** (dans l'éditeur de scènes, sous l'intégration) :

- **Neige fraîche dans une station** : un bulletin annonce de la neige fraîche. Variables : nom de la station, neige fraîche, hauteurs au sommet et en vallée.
- **Station ouverte ou fermée** : filtre sur le nouvel état. Variables : nom de la station, remontées ouvertes.
- **Nouveau bulletin d'enneigement** : une station a publié un nouveau bulletin. Variables : nom, état, hauteurs, neige fraîche, remontées ouvertes.
- **Bulletin indisponible** : le bulletin ne peut plus être lu (refusé, station introuvable, clé d'API refusée, source injoignable, aucun bulletin). Se déclenche une fois, jusqu'à ce que la source réponde de nouveau.

Chaque déclencheur peut être limité à une station. Les événements sont calculés par les rafraîchissements programmés : un redémarrage de l'intégration ne rejoue rien.

**Actions de scène** :

- **Lire un bulletin d'enneigement** : lit une station tout de suite et transmet ses valeurs aux actions suivantes de la scène (bulletin lu, nom, état, hauteurs, neige fraîche, remontées ouvertes, état de la neige).
- **Actualiser les bulletins d'enneigement** : lit toutes les stations tout de suite (sorties : stations lues, stations en échec).

Ces actions ne déclenchent jamais elles-mêmes un déclencheur ; c'est le rafraîchissement programmé suivant qui le fait.

**Widget de tableau de bord** **Bulletin d'enneigement** : choisissez une station dans ses réglages (sinon la première). Il affiche les hauteurs au sommet et en vallée, la neige fraîche et les remontées ouvertes, puis l'état, l'état de la neige, les pistes ouvertes, le risque d'avalanche et l'heure du bulletin, avec un bouton **Actualiser** et un lien vers la page de la station.

## Pays

bergfex couvre l'Autriche, l'Allemagne, la Suisse, l'Italie, la France, la Slovénie, la Tchéquie, la Pologne et la Slovaquie ; OpenSnow surtout l'Amérique du Nord, avec des stations dans le monde entier.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-opensnow-bergfex/issues).
