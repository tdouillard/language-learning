# Changelog

Une version par modification que les utilisateurs peuvent remarquer, la plus récente en premier. Une fonctionnalité augmente la version mineure (0.x.0), une correction augmente la version corrective (0.x.y). La documentation, l'intégration continue (CI) et les autres changements internes n'ont pas de version. La version en haut est celle de `package.json` et de `package-lock.json` ; l'application l'affiche en bas de la page Réglages.

Les versions antérieures à 0.10.0 ont été numérotées après coup, à partir de l'historique des commits : `package.json` indiquait 0.1.0 jusque-là, et l'application n'affichait pas sa version.

`CHANGELOG.md`, en anglais, est la source de cette traduction.

## 0.12.0 - 2026-12-28

### Minor Changes

- Le panneau Nouveautés affiche les changements dans la langue de l'application : anglais, français, allemand ou néerlandais.

## 0.11.0 - 2026-12-28

### Minor Changes

- Le numéro de version en bas de la page Réglages ouvre le panneau Nouveautés, avec les changements de chaque version.

### Patch Changes

- Tu restes connecté quand la session est renouvelée, y compris avec l'application ouverte dans plusieurs onglets.
- Se déconnecter ne déconnecte que ce navigateur, pas tes autres appareils.

## 0.10.0 - 2026-12-27

### Minor Changes

- L'application affiche sa version en bas de la page Réglages.

## 0.9.1 - 2026-12-21

### Patch Changes

- Les questions du test de niveau se préparent plus vite. (`08f897e`)

## 0.9.0 - 2026-12-21

### Minor Changes

- Les points de grammaire viennent avec des jeux : le prétérit (past simple), les terminaisons des adjectifs, les comparatifs, les pronoms, les possessifs, les verbes séparables et l'ordre des mots. Les formes des verbes et des adjectifs s'affichent avec leurs libellés. (`6247bda`)
- Les fiches de règle utilisent les exemples de leur propre point de grammaire. Les dialogues affichent à droite les répliques que tu dis, avec un bouton pour voir ou masquer la traduction. (`6247bda`)

## 0.8.0 - 2026-12-21

### Minor Changes

- Néerlandais, niveau A2 : 743 nouveaux mots en 18 unités thématiques, avec des traductions en anglais et en allemand, et un point de grammaire par leçon. Les nouveaux mots sont rédigés par machine et attendent la relecture d'un locuteur natif. (`27f3cee`)
- Les dialogues A2 sont dans leurs unités thématiques. (`27f3cee`)

## 0.7.0 - 2026-12-21

### Minor Changes

- Leçons de dialogue : une leçon peut être une conversation entre plusieurs personnes, avec une fiche pour l'apprendre avant les jeux. Les unités affichent leurs objectifs « je peux ». (`83d6c31`)
- Néerlandais A1 et A2, première série : 12 dialogues, 315 nouveaux mots A1 et 8 points de grammaire A2. Le contenu est rédigé par machine et attend la relecture d'un locuteur natif. (`83d6c31`)

## 0.6.0 - 2026-12-19

### Minor Changes

- Les mots de l'étape Leçon, et les réponses à ses petits tests, règlent la fréquence à laquelle on te les redemande. (`d4f169e`)
- Les puces d'article sur les fiches de règle ont une couleur selon l'article. (`d4f169e`)
- Chaque type de jeu a sa propre illustration d'aide. (`d4f169e`)
- 49 nouveaux sprites en pixel art : couleurs, nombres, animaux, maison et corps. (`d4f169e`)

## 0.5.0 - 2026-12-19

### Minor Changes

- Apprendre avant de tester : une séance recommandée commence par une étape Leçon (mots, règles et petits tests, une fois par leçon), puis viennent les jeux. (`5e4e698`)
- Les jeux ont trois niveaux : reconnaître, rappeler et juger. Rappeler et juger se débloquent à mesure que la leçon est maîtrisée. (`5e4e698`)
- Chaque jeu a un court texte d'aide, en quatre langues. (`5e4e698`)

## 0.4.0 - 2026-12-19

### Minor Changes

- Chaque écran a la barre du haut avec le menu du compte du Hub. (`4f12d23`)

## 0.3.0 - 2026-12-18

### Minor Changes

- Les mots sont lus à voix haute avec 1 203 clips audio, et les clips ont des sous-titres. (`9b303cf`)
- La page Jouer s'ouvre plus vite. (`9b303cf`)
- Les touches de réponse de Pixel Blaster tiennent sur un téléphone tenu à la verticale. (`9b303cf`)
- Mode hors ligne : corrections des fichiers en cache de l'application. (`9b303cf`)

## 0.2.2 - 2026-12-18

### Patch Changes

- Dungeon Doors : les mauvais choix ne sont jamais une autre forme correcte du mot. (`ccb019e`)
- Pixel Blaster sur un téléphone tenu à la verticale : les voies sont disposées en grille 2x2. (`ccb019e`)

## 0.2.1 - 2026-12-18

### Patch Changes

- Page Jouer : les leçons verrouillées ont un contour en tireté au lieu d'un texte estompé, pour que leur texte reste facile à lire. (`01a8a8c`)

## 0.2.0 - 2026-12-18

### Minor Changes

- Chaque langue compte 413 mots. (`ae173ed`)
- Un test de niveau pour trouver le niveau de départ. (`ae173ed`)
- Une carte d'introduction. (`ae173ed`)
- L'application a ses propres icônes, y compris une fois installée sur un téléphone. (`ae173ed`)
- Améliorations d'accessibilité et plusieurs corrections dans les jeux. (`ae173ed`)

## 0.1.0 - 2026-12-18

### Minor Changes

- Première version : 20 mini-jeux en pixel art pour apprendre les langues, dans quatre thèmes (jeux vidéo, BD, thriller et cuisine), avec répétition espacée, un parcours de leçons, une page Progression, la connexion avec le Hub et une application installable qui fonctionne hors ligne. (`7fa36a5`)
