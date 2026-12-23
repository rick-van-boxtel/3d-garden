# Tuin 33 · Wandelen

Open `/wandelen.html` via de webbuild. Je begint in de woonkamer en loopt door de tuindeur naar buiten. Het tuinmodel en de meetgegevens worden gelezen zonder de editor te wijzigen. De fases zijn Nu, Pergola en Compleet. Compleet toont de smalle pergola met kabels en druif, de overkapping, staptegels, eettafel en loungeset. Losse editorinstellingen voor kleuren, wateropvang en beplanting worden hier nog niet overgenomen. Via de knop Nu zie je de tuin zonder ontwerp. De offlineversie van de editor heeft geen wandelknop.

- Sleep om te kijken. Tik op de grond om erheen te lopen, of gebruik de ronde duimknop. Op een toetsenbord werken de pijltjes en WASD. De route loopt om muren, meubels en palen heen.
- **Plekken** toont een plattegrond met je eigen positie en zeven vaste plekken. Woonkamer brengt je terug naar het beginbeeld. Een tweede tik op dezelfde plek zet je er direct neer. Op de bank, aan tafel en in de lounge zit je, met de ogen op ongeveer 1,20 m. Tik op de plattegrond om naar een andere plek te lopen.
- **Daglicht** opent de seizoensknoppen, tijdschuif en weerkeuze. Vergelijk 15 mei, 21 juni, 21 oktober en 21 december op dezelfde lokale kloktijd. Wil je ook voor deze vier knoppen de klok laten meeschuiven bij een tijdwissel? Zet **Zelfde kloktijd bij seizoensknoppen** uit in **Datum en afspelen**.
- **Datum en afspelen** geeft toegang tot de kalender tot en met 2045. Stap per dag of schuif door het jaar. Speel een jaar af in ongeveer 40 seconden of een dag in ongeveer 28 seconden. Bij het sluiten van het paneel blijft een pauzeknop zichtbaar. De tijdschuif loopt altijd van 05:00 tot 22:30, met een gele balk van zonsopkomst tot zonsondergang. Daarbuiten is het donker. De blauwe streep onder de jaarschuif markeert de zomertijd. Bij het wisselen van zomer- en wintertijd schuift de klok een uur mee, ook bij zelf schuiven of kiezen via de kalender, zodat de schaduwen niet verspringen. Kleur van lucht en licht bij lage zon is met het oog gekozen. Kies onder de tijd voor zon, sluierbewolking of bewolking. De zonstand blijft gelijk. Bij bewolking valt de directe zon weg.
- **Druif en lichtinval** toont de druif in jaar 1 tot en met 5+ na het planten, met een verwacht of een dicht bladerdak. **Groei afspelen** laat hem in ongeveer tien seconden volgroeien. In jaar 1 klimmen de scheuten langs de palen, in jaar 2 langs de voorbalk en in jaar 3 en 4 over het dak. Binnen een jaar komt er van mei tot september hout bij. Bij het afspelen van een jaar wordt de plant na de jaarwisseling een jaar ouder. De volgorde volgt algemene snoeiadviezen, het tempo is een schatting (`reach` en `onset` in `vines.mjs`). Het daglicht binnen volgt het aandeel blad boven het dak. De nerven, bladkleuren, het doorschijnende groen en de kleur van het gazon en de haag zijn illustratief. De schroeven op de schutting zijn geschat en volgen de planken bij het wijzigen van de maten.
- Start bijvoorbeeld met `/wandelen.html?datum=2026-10-21&weer=bewolkt&blad=verwacht`. De opties zijn `zon`, `sluier`, `bewolkt` voor weer en `jong` (jaar 3), `verwacht`, `vol` voor blad. Het percentage in de wandeling betreft het hemellicht door de pui bij bewolking, los van het gekozen weer. De weergave is niet op lux gekalibreerd.
- De schaduw wordt tijdens het afspelen voor elk beeld opnieuw getekend uit een lichte kopie van het model (`shadows.mjs`). Wie iets toevoegt dat schaduw geeft, zet het in `root`, `room.group`, `context.group` of de ontwerplaag.
- De woonkamer (`house.mjs`, maten in `house-plan.mjs`) volgt de kamer uit `model/room.py` en `model/interior/room.py`. De keukenkasten, de binnendeur en de meubels zijn een schatting. De verdieping en de garage zijn niet te betreden. De deur draait naar buiten met de scharnieren rechts, gezien vanuit de tuin. De werkelijke draai is niet gecontroleerd.
- Het hemellicht binnen volgt per punt uit de grootte van de pui en het keukenraam. Elke fase verlaagt het met een percentage dat volgt uit de hoeveelheid blad. De punten komen uit de doorgerekende gevallen in `model/light/room.json`, daartussen is geïnterpoleerd. Kale ranken vóór de snoei in december zijn geschat. De helderheid zelf en het weerkaatste licht zijn met het oog gekozen. Zonlicht op de vloer komt uit dezelfde schaduwen als buiten.
- Bij stilstand wordt het beeld op de volle resolutie van het scherm getekend (tot 3 beeldpunten per CSS-pixel). Tijdens bewegen en afspelen is dat hooguit 2, en minder als de telefoon het niet bijhoudt.
- De wandeling laadt een compacte kopie van `garden.glb`. `build.mjs` maakt die met `pack.mjs`: de vervangen verdieping gaat eruit en punten worden op 0,1 mm afgerond. De afbeeldingen blijven precies gelijk. De editor gebruikt nog het volledige model.
- Het laadscherm (`loading.mjs`) telt de opgehaalde bytes en daarna zeven bouwstappen. De duur per stap komt van het vorige bezoek op hetzelfde apparaat, de eerste keer is het een schatting. `warm.mjs` stuurt het model in kleine delen naar de grafische chip, zodat het laadscherm blijft lopen.
- De tijd is lokaal voor Kaatsheuvel. Kleuren, begroeiing, reflecties en contactschaduw zijn visuele benaderingen. Gebruik de aparte daglichtstudie voor de berekende vergelijking.
- Op de Quest 2 kan de VR-knop verschijnen via HTTPS in een browser met immersive-vr en local-floor. Kies het seizoen, de tijd en de fase vóór het starten. Wijs naar de vloer en druk op de trekker om naar een groene ring te springen. De zijknoppen draaien de camera in stappen van 30°. Houd de veiligheidsgrens ingeschakeld en blijf binnen op een vrije plek staan. Virtuele grenzen beperken alleen de cameraverplaatsing via de bediening.
- Voor VR vervalt de extra graslaag. De overige geometrie wordt gedeeld met de webversie. Beeldsnelheid en comfort moeten nog op een echte headset worden getest.

## Samenwerken

- Werk aan de omliggende huizen, hoogtematen, slagschaduw en daglichtdata kan in de eigen branch doorgaan. Deze wandelmodus importeert `neighborhood(base)` uit `neighbors.mjs`, `surroundings(base)` uit `sun-shadows.mjs` en de zonfuncties uit `solar.mjs`. Behoud bij voorkeur de functies `fit(L)`, `look(camera)`, `moveFence(depth)` en de groepen `group`.
- De wandelmodus volgt dezelfde schaal. Eén eenheid is één meter, Y gaat omhoog en Z loopt naar de achterschutting. De terrasvloer ligt op Y = 0,05 m. De opgeslagen maten uit `tuin33.metingen.1` worden op het bestaande GLB-model toegepast.
- Visuele materialen, camera, navigatie en WebXR staan in `walk/`. De editor krijgt één link. `build.mjs` bouwt de extra pagina. De wandeling schrijft niet naar `garden.glb`, `renders/`, `surroundings.json` of de rekenresultaten.
- Na het samenvoegen van beide branches eerst `npm test` en `npm run build` uitvoeren. Vergelijk vervolgens Pui en Gazon bij Nu en Compleet in juni en december met de zonstand in de editor. Controleer specifiek de zichtbare huizen en hun schaduwen.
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
