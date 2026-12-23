# Tuin 33 · Wandelen

Open `/wandelen.html` via de webbuild. Het tuinmodel en de meetgegevens worden gelezen zonder de editor te wijzigen. Het ontwerp toont de smalle pergola met kabels en druif, de overkapping, staptegels, eettafel en loungeset. Losse editorinstellingen voor kleuren, wateropvang en beplanting worden hier nog niet overgenomen. Via de knop Nu zie je de basis zonder ontwerpmeubels. De offlineversie van de editor heeft geen wandelknop.

- Sleep om te kijken en houd de pijltjes of WASD ingedrukt om te lopen. De knoppen Pui, Terras, Gazon en Lounge zijn vaste startplekken.
- De tijd is lokaal voor Kaatsheuvel. Kleuren, begroeiing, reflecties en contactschaduw zijn visuele benaderingen. Gebruik de aparte daglichtstudie voor de berekende vergelijking.
- Op de Quest 2 kan de VR-knop verschijnen via HTTPS in een browser met immersive-vr en local-floor. Kies het seizoen, de tijd en het ontwerp vóór het starten. Wijs naar de vloer en druk op de trekker om naar een groene ring te springen. De zijknoppen draaien de camera in stappen van 30°. Houd de veiligheidsgrens ingeschakeld en blijf binnen op een vrije plek staan. Virtuele grenzen beperken alleen de cameraverplaatsing via de bediening.
- Voor VR vervalt de extra graslaag. De overige geometrie wordt gedeeld met de webversie. Beeldsnelheid en comfort moeten nog op een echte headset worden getest.

## Samenwerken

- Werk aan de omliggende huizen, hoogtematen, slagschaduw en daglichtdata kan in de eigen branch doorgaan. Deze wandelmodus importeert `neighborhood(base)` uit `neighbors.mjs`, `surroundings(base)` uit `sun-shadows.mjs` en de zonfuncties uit `solar.mjs`. Behoud bij voorkeur de functies `fit(L)`, `look(camera)`, `moveFence(depth)` en de groepen `group`.
- De wandelmodus volgt dezelfde schaal. Eén eenheid is één meter, Y gaat omhoog en Z loopt naar de achterschutting. De terrasvloer ligt op Y = 0,05 m. De opgeslagen maten uit `tuin33.metingen.1` worden op het bestaande GLB-model toegepast.
- Visuele materialen, camera, navigatie en WebXR staan in `walk/`. De editor krijgt één link. `build.mjs` bouwt de extra pagina. De wandeling schrijft niet naar `garden.glb`, `renders/`, `surroundings.json` of de rekenresultaten.
- Na het samenvoegen van beide branches eerst `npm test` en `npm run build` uitvoeren. Vergelijk vervolgens Pui en Gazon bij Nu en Ontwerp in juni en december met de zonstand in de editor. Controleer specifiek de zichtbare huizen en hun schaduwen.
- De synthetische oppervlaktemappen zijn meegeleverd. Alleen voor opnieuw genereren is `python3 walk/generate.py` nodig met NumPy, Pillow en SciPy. De procedurele houtstructuur zegt niets over de feitelijke houtsoort.

## Fotolijst voor een volgende versie

Zes foto's zijn een goed begin. Gebruik de normale 1× camera bij droog, bewolkt weer. Vermijd flits, filters, harde schaduw en natte oppervlakken. Stuur de originele resolutie. Leg een meetlint vlak op of tegen het materiaal aan de rand van de close-up. Laat het midden vrij.

| Onderdeel | Overzicht | Detail |
| --- | --- | --- |
| Schutting | Recht van voren één heel vak met paal, afdekking en onderplaat | Twee of drie planken met nerf, schroeven en naden |
| Terras | Recht omlaag op vier tegels met een kruising van voegen | Circa 30 × 30 cm tegel plus een rand en voeg |
| Gazon | Circa 1 × 1 m gras van boven | Laag en schuin op de sprieten bij de opsluitband |

Optioneel daarna

- Gevel en kozijnen. Eén recht beeld van circa 1 m² metselwerk met voegen en één detail van de overgang naar de witte pui.
- Soulac. Bij voorkeur zonder hoes, één foto van voren, één schuin vanaf het uiteinde en één close-up van stof, bies en houten plateau. De hoofdmaten zijn al bekend.
- Eetset. Als je een specifiek model hebt gekozen, zijn een productlink en de opgegeven maten handig. Anders blijft het de tafel van 240 × 95 cm met acht stoelen.
- Lichtcontrole. Twee foto's van dezelfde plek bij de pui met zicht op de grond en de schaduw van een vast object. Noteer de datum en lokale tijd per foto. Hiermee kunnen we de schaduwrichting controleren. Voor absolute luxwaarden is later een meting nodig.

Geen nieuwe plattegronden, foto's van de buren, betaalde modellen of 3D-scans nodig. Laat herkenbare personen en kentekens buiten beeld.
