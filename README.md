# Tuin 33

Interactief model van de bestaande tuin van bouwnummer 17, type C1. De nieuwe inrichting komt in een volgende ontwerpfase.

## Openen

Open het losse bestand **Tuin-33.html** in een recente desktopbrowser. Dit bestand bevat het model, de beelden, het lettertype en de viewer. Je kunt ook deze projectmap als statische site starten met `npm ci` en `npm start` en `http://localhost:3000` openen. De viewer heeft geen externe diensten nodig.

- Elk camerastandpunt opent met een Blender-render. Sleep om het model te draaien, schuif met de rechtermuisknop en zoom met het wiel. De realtime weergave vereist WebGL 2. Kies hetzelfde standpunt opnieuw voor het gerenderde beeld.
- **Overzicht** is een doorsnede. **Woning** toont ook de garage, bovenverdieping en kap. **Plattegrond** is een loodrechte projectie. Kies het meetgereedschap en klik twee punten aan voor een horizontale afstand. Deze meting geldt voor het model.
- **Maten** toont vier groepen op het gevelaanzicht of de plattegrond. Kies gevel en deuren, terras en paden, gazon en borders of erfgrenzen. Met Escape sluit je de maatlijnen. **≈** betekent geschat. **Exporteren** geeft een PNG van het beeld, een origineel WebP-bestand of de volledige GLB in meters. Losse voorwerpen en voorgestelde bouwwerken ontbreken bewust.
- **Zon en schaduw** gebruikt een indicatieve ligging in Midden-Nederland en Nederlandse tijd voor 2026. Zuid als richting naar de poort is een aanname. Kies Woning om de kap mee te nemen. Nabije bebouwing en bomen kunnen in werkelijkheid extra schaduw geven. De vaste renders hebben per standpunt gekozen daglicht.

## Herkomst van de maten

De hoofdbron is `model/build.py`. In de viewer loopt X vanaf de linker buitenhoek van de achtergevel richting de buren en Z vanaf de gevel naar achteren. In Blender zijn dit X en −Y. De bovenzijde van de tegels ligt op 0,05 m in het model. Peil P is voorlopig op 0,10 m gezet.

| Onderdeel | Afmeting | Onderbouwing |
| --- | --- | --- |
| Gevel, van veldzijde naar buren | 216 + 104 + 161 + 181,5 + 94,5 + 94,5 + 97 = 948,5 cm | Opgegeven meetreeks. Glas samen 370,5 cm. Volgens tekening en foto's is het derde vak een deur. |
| Regenpijp | 39 cm vanaf grijze deur, 8 cm breed | Meetreeks. Hart op 3,63 m. |
| Terras | 7,20 × 3,00 m | 12 × 5 tegels, 60 cm. De grindstrook van 8 cm komt erbij. |
| Randafwerking | 6 cm goot, 40 cm border | Afstand vanaf de tegelrand tot de binnenzijde van de schutting. De opsluitrand is ≈ 5 cm. |
| Pad en tegelvlak | 1,20 m breed, 22 cm inspringing. Naast de poort 1,88 × 1,30 m | Inclusief de vaste tegels naast de poort. |
| Gaashek | 23 cm buiten gevelhoek | Foto met meetlint. Groei en volume van de haag zijn visueel geschat. |
| Uitbouw | 2,40 m | Bevestigd door eigenaar en optieplattegrond 21.567-017, wijziging 05-06-2023. De garage ligt links gezien vanuit de tuin. |
| Verdiepingen | P + 2,93 en P + 5,86 m | Expliciete peilmaten VK-07, blok 03b, doorsnede A-A, bouwnummer 17. |
| Daktrim, goot en nok | ≈ 3,21 / 5,70 / 10,09 m boven P | Geschaald uit doorsnede en aanzicht. Daktrim gebaseerd op de garage, doorlopend volgens foto's. De maat vanaf het terras is voorlopig ≈ 3,26 m. |
| Hoofdvolume en kozijnen | ≈ 9,60 m huisdiepte, ≈ 6,47 m garagediepte, ≈ 2,45 m bovenzijde kozijnen boven P | Uit tekeningschaal en foto's. Het model geeft een vereenvoudigd exterieur aan de tuinzijde. |
| Diepte tuin | ≈ 8,44 m tot hart achterpaal | 12, 10, 10 en 10 planken van 14,5 cm met 5 cm tussenruimte, inclusief palen van 10 cm. |
| Breedte tuin | ≈ 9,80 m | Gaaslijn tot hart van de zijpalen, rechte erfgrenzen verondersteld. De gevelketen eindigt 3 cm vóór de berekende binnenlijn van de schutting. |
| Achterzijde | ≈ 1,40 m poort, ≈ 1,56 m laatste vak | Na 11 planken, de poort, 12 en 10 planken past een sluitvak van circa 8 planken. Met 10 planken zou het 1,90 m zijn. Meet de achterzijde en diagonalen. |
| Gazon | ≈ 6,13 × 5,16 m | Gebaseerd op geschatte randen bij goot en schutting. |

De grijze garagedeur heeft een deurstop. Op de platte daken ligt gemengd dakgrind. De positie en afmetingen van de dakventilatie zijn geschat. De eigenaar leverde 25 foto's van de tuin en twee aanvullende dakfoto's. De oudere foto's zijn gebruikt voor de kap en gevel. De nieuwere serie bepaalt de bestrating en begroeiing. Foto's en bouwtekeningen worden niet meegeleverd. Materiaalkleuren, houtnerf, verbanden, beslag, beplanting en exacte deurhoogtes zijn benaderingen. Controleer maten op locatie voor plaatsing of uitvoering.

## Model en viewer opnieuw maken

Gebruik Blender 4.3, Python 3 met numpy, scipy en Pillow, en Node.js met npm. De gegenereerde kaarten staan al in `model/maps`. Met `python model/textures.py` zijn ze opnieuw te maken. Draai vanuit de projectmap de volgende opdrachten.

```sh
blender -b --python-exit-code 1 -P model/build.py -- 1680 16 woning overzicht gevel terras hoek boven aanzicht render export dense save
python model/finish.py woning overzicht gevel terras hoek boven aanzicht
npm ci
npm run build
python model/offline.py
python model/meetblad.py
```

`export` maakt `garden.glb` met een lagere sprietdichtheid. `dense` voegt geometrie toe voor Cycles. `save` bewaart de scène met ingepakte materiaalkaarten bij het aanzicht Woning. De offline HTML, de Blender-scène en het meetblad worden naast deze map geschreven. `model/finish.py` gebruikt het Python-pakket `oidn==0.2.1` voor ruisreductie bij een Blender-installatie zonder OpenImageDenoise. Het meetblad gebruikt ReportLab en DejaVu Sans. Bouw na een maatwijziging ook de beelden en viewer opnieuw op. Werk daarbij de beschrijvende teksten en de maatlabels in het meetblad bij.
