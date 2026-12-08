# Onze · Cahier de normes web

Cahier de normes de l'identité visuelle Onze, covoiturage francophone du Nord de l'Ontario.
Projet UA3, cours Image de marque, Collège La Cité. Site statique d'une seule page, déployé par Vercel.

## Contenu
`index.html`, `css/style.css`, `js/main.js` (JS natif, aucune dépendance) et `assets/`.
Chapitres : 01 Présentation · 02 Logo (animation carte → logo au défilement) · 03 Palette · 04 Typographie ·
05 Éléments graphiques · 06 Imagerie · 07 À faire / à ne pas faire · 08 Applications · 09 Mockups · 10 Téléchargements.

## Modifier le site
`index.html` est produit par le script : modifier `tools/index.src.html` (page) et `tools/parts.html` (mockups HTML), puis :

    python3 tools/build.py

Outils facultatifs (Playwright) : `tools/render.js` (rendus de papeterie et écrans de l'application),
`tools/fill_photos.py` (incrustation des visuels dans les photos), `tools/qa.js` (vérification et captures).
