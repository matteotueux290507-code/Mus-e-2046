# Cyber Escape Challenge — « Opération Mnémosyne »

Défi **Cyber Escape Challenge** · Nuit de l'Info 2026 · intégré au site **Musée 2046**.

- Page : `Musée 2046/escape.html`, accessible depuis la barre de navigation de l'accueil (**Cyber Escape**) et depuis le pied de page (utile sur mobile, où la barre de liens est masquée).
- Même barre de navigation, même pied de page, mêmes boutons et même thème clair/sombre que le musée ; la zone de jeu adopte une ambiance « salle des serveurs ».
- Tout est simulé : aucune vraie vulnérabilité dans le site.

## 1. Scénario

Le Musée 2046 expose les 8 inventions qu'un étudiant a ramenées d'un saut de vingt ans dans le futur, avant que ses souvenirs ne s'effacent.
Ces souvenirs sont conservés dans **MNÉMOSYNE**, l'archive numérique du musée. Cette nuit, un pirate qui signe **« l'Effaceur »** l'a chiffrée : sans la clé maîtresse, les fiches du musée vont disparaître.

Le joueur est le technicien de nuit. Il fouille les salles du musée et récupère des **fragments de clé**. Chaque fragment est un indice sur l'invention dont le mot-clé ouvre le coffre. **3 fragments sur 5 suffisent.**

Le lien avec l'application : chaque branche se déroule dans une salle du musée, l'énigme Crypto se résout en consultant la frise des inventions, et l'énigme finale se joue sur la collection du musée.

## 2. Fonctionnement

```
                 [ BRIEFING ]
     ┌──────┬──────┼──────┬──────┐
   [WEB] [CRYPTO] [FORENS] [NET] [REVERSE]
   Salle03 Salle04 Salle01 Salle02 Salle03
     └──────┴──────┼──────┴──────┘
             [ COFFRE ]  ← 3 fragments sur 5
```

| Élément | Détail |
|---|---|
| Arbre | Carte SVG générée en JS. Nœuds : verrouillé (gris, cadenas), disponible (cyan, halo pulsant), résolu (vert, lueur). Les liens s'allument et les nœuds « rebondissent » au déblocage. Nœuds utilisables au clavier (Tab, Entrée). |
| Déblocage | Le briefing ouvre les 5 branches, que l'on fait dans l'ordre voulu. Le coffre s'ouvre à 3 branches résolues : on peut en sauter deux. |
| Vérification | La saisie est normalisée (`trim`, minuscules, accents retirés), hachée en **SHA-256** avec l'API Web Crypto, puis comparée à l'empreinte stockée. Retour immédiat : « ACCÈS AUTORISÉ » (vert) ou « ACCÈS REFUSÉ » (console qui tremble, rouge). |
| Fragments | Le texte de chaque fragment est chiffré en **AES-GCM** avec une clé dérivée de la bonne réponse (`SHA-256("m2046|" + réponse)`). Il n'est donc lisible qu'après avoir trouvé la réponse. Même principe pour le code du portail Web et le message de victoire. |
| Indices | 2 indices par énigme, débloqués un par un. Compteur global affiché. |
| Sauvegarde | `localStorage`, clé `musee2046_escape` (énigmes résolues, fragments, indices, chrono, cookie simulé). Bouton « Réinitialiser ». |
| Fin | Écran de victoire avec pluie de caractères, temps, fragments et indices utilisés. |
| Accessibilité | Respecte l'option « Réduire les animations » du musée et `prefers-reduced-motion`. Messages annoncés aux lecteurs d'écran (`aria-live`). Responsive jusqu'à 320 px. |

## 3. Énigmes et solutions

### Branche 1 · Web Security — « Le portail du conservateur » (Salle 03)

**Énoncé.** Un faux navigateur affiche le portail conservateur (onglets Page, Source, Cookies). Il faut récupérer le code d'accès réservé aux conservateurs.

**Solution.**
1. L'onglet **Source** montre que le portail teste `getCookie("role") === ROLE_CONSERVATEUR`, et un commentaire de Gérard renvoie à sa note de maintenance « dans le code source de la page escape.html ».
2. Afficher le code source de la page (`Ctrl+U` / `Cmd+Option+U`) : un commentaire HTML indique que le portail lit le cookie `role`, avec les rôles `visiteur < guide < conservateur`.
3. Onglet **Cookies** : remplacer `visiteur` par `conservateur`, puis **Recharger la page**.
4. Le portail affiche le code d'accès.

**Réponse :** `ARCHIPEL-2026` → fragment : « la clé maîtresse est exposée en Salle 01 ou en Salle 04 ».
**Notion :** un contrôle d'accès fait côté client (cookie modifiable) n'est pas une protection.

### Branche 2 · Cryptography — « Le message de Séléné » (Salle 04)

**Énoncé.** Message intercepté, en-tête `cipher=vigenere ; key=nom de code de la dernière invention exposée au musée (lettres seules)` :
```
Skprg, mum w'Isjsgpye. Pw gzjsvw hp Qaiesdcai k'sfzei szpg yi ese SEFAXP. ...
```

**Solution.**
1. Sur la frise de l'accueil, la dernière invention (2046) est l'ascenseur orbital **« Séléné-1 »** → clé `SELENE`.
2. Entrer la clé dans le déchiffreur intégré (ou déchiffrer à la main : chaque lettre recule de la valeur de la lettre de clé correspondante, A = 0).
3. Texte clair : « Agent, ici l'Effaceur. Le coffre de Mnemosyne s'ouvre avec le mot ORBITE. Ne le dis a personne : les souvenirs du voyageur m'appartiennent. »

**Réponse :** `orbite` → fragment : « la clé maîtresse date d'après 2035 mais d'avant 2045 ».

### Branche 3 · Digital Forensics — « La photo de la vitrine 07 » (Salle 01)

**Énoncé.** La photo de la vitrine 07 (Béton à Mycélium) a été remplacée à 03:07. Quel pseudo l'a retouchée ?

**Solution.**
1. Télécharger `escape/vitrine-07.jpg`.
2. Le déposer dans l'analyseur intégré (ou bouton « Analyser directement » ; ou `exiftool`, `strings` en option).
3. L'analyseur liste les segments JPEG : un segment **COM (0xFFFE)** contient `Edited-By: lethe | Host: VITRINE-07 | Tool: ChronoShop 3.1 | 2046-03-03T03:07:12`.

**Réponse :** `lethe` (Léthé, le fleuve de l'oubli) → fragment : « la clé maîtresse produit une énergie propre ».
**Notion :** les métadonnées d'un fichier trahissent souvent son auteur, son poste et son logiciel.

### Branche 4 · Network Security — « Les journaux du réseau » (Salle 02)

**Énoncé.** 34 lignes de journal d'accès du serveur (balises PodiaGuide, capteurs, robot d'indexation…), avec un filtre. Quelle IP a volé l'archive ?

**Solution.**
1. Les adresses `10.0.x.x` sont internes (balises, capteurs, sauvegarde légitime `10.0.3.7`).
2. `91.198.174.192` est un robot qui ne lit que des pages publiques.
3. `185.20.46.66` teste `/admin`, `/wp-login.php`, `/.env`, `/backup.zip` (404), force `/api/login` (4 × 401 puis 200), télécharge `/api/souvenirs/export?format=zip` (**48,2 Mo**), puis lance `/api/mnemosyne/encrypt` et remplace `vitrine-07.jpg`.

**Réponse :** `185.20.46.66` → fragment : « la clé maîtresse ne sert ni à soigner, ni à bâtir, ni à voyager dans l'espace ».

### Branche 5 · Reverse Engineering — « Le firmware des Lunettes LSF » (Salle 03)

**Énoncé.** Fonction obfusquée extraite du verrou :
```js
var _0x3a=[0x59,0x44,0x4f,0x47,0x53,0x5e,0x1f,0x25];
function _0x5c1f(_0xs){
  if(_0xs['length']!==_0x3a['length'])return![];
  for(var _0xi=0x0;_0xi<_0xs['length'];_0xi++){
    if(((_0xs['charCodeAt'](_0xi)^0x2a)+_0xi)!==_0x3a[_0xi]) return![];
  }
  return!![];
}
```

**Solution.**
1. `![]` = `false`, `!![]` = `true` : le code doit faire 8 caractères et vérifier `(c ^ 0x2a) + i === _0x3a[i]`.
2. Inverser : `c = (_0x3a[i] - i) ^ 0x2a`.
3. i=0 : 0x59^0x2a = 0x73 `s` · i=1 : 0x43^0x2a = 0x69 `i` · i=2 : 0x4d^0x2a = 0x67 `g` · i=3 : 0x44^0x2a = 0x6e `n` · i=4 : 0x4f^0x2a = 0x65 `e` · i=5 : 0x59^0x2a = 0x73 `s` · i=6 : 0x19^0x2a = 0x33 `3` · i=7 : 0x1e^0x2a = 0x34 `4`.
4. Vérifiable dans le banc d'essai intégré (renvoie `true`).

**Réponse :** `signes34` → fragment : « la clé maîtresse s'inspire du monde végétal ».

### Énigme finale · Le coffre MNÉMOSYNE

**Énoncé.** Les fragments récupérés + la collection du musée (8 inventions avec leur mot-clé, que l'on peut barrer). Trouver le mot-clé de l'invention qui sert de clé maîtresse.

| Invention | éliminée par les indices |
|---|---|
| Archipel NDI (2026, S03) | 1, 2, 3, 5 |
| Neo-CRISPR (2028, S04) | 2, 3, 4 |
| Béton à Mycélium (2029, S01) | 2, 3, 4 |
| PodiaGuide (2030, S02) | 1, 2, 3, 5 |
| Lunettes LSF (2034, S03) | 1, 2, 3, 5 |
| Vélo-Lave-Linge (2036, S02) | 1, 3, 5 |
| Séléné-1 (2046, S04) | 2, 4, 5 |
| **Arbres-Centrales « Photosynthèse » (2041, S01)** | aucun |

Chaque fausse piste est éliminée par au moins 3 indices sur 5 : **n'importe quels 3 fragments** suffisent donc à ne garder qu'une invention.

**Réponse :** `photosynthese` (la saisie « Photosynthèse » est acceptée).

## 4. Technologies

- HTML, CSS et JavaScript natifs, sans framework ni dépendance (comme le reste du site). Hébergement GitHub Pages.
- SVG généré en JS pour l'arbre, animations CSS, `<canvas>` pour la pluie de caractères de la victoire.
- API **Web Crypto** : SHA-256 (vérification) et AES-GCM (fragments chiffrés).
- `FileReader` / `Blob.arrayBuffer` pour l'analyseur de fichier, `localStorage` pour la sauvegarde.
- Fichiers : `Musée 2046/escape.html`, `escape.css`, `escape.js`, `escape/vitrine-07.jpg` ; `index.html` ne reçoit que deux liens.
