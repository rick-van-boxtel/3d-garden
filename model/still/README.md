# Fotorealistisch beeld vanaf een vaste plek

Proef: dezelfde tuin als in de wandeling, met licht dat vooraf straal voor straal is berekend (Blender Cycles). De wandeling zelf verandert niet.

```bash
npm run build && (cd dist && python3 -m http.server 3111 &)
export STILL=/tmp/still && mkdir -p $STILL
node model/still/shapes.mjs
node model/still/export.cjs          # leest de wandeling uit: 29 augustus, 18:20, Compleet
python3 model/still/build.py         # Python 3.13 met bpy 5.1.2, scipy en pillow
python3 model/still/render.py $STILL/breed.exr 2400 1504 400 5.35,1.36,.42 6.15,1.36,3.9 21 noise=.012 limit=600 shift=.02 exr=1
python3 model/still/render.py $STILL/staand.exr 1290 2680 400 5.35,1.36,.42 6.3,1.36,3.9 21 noise=.012 limit=600 shift=.12 exr=1
python3 model/still/grade.py $STILL/breed.exr $STILL/breed.jpg .65
node model/still/compare.cjs         # de wandeling vanaf precies dezelfde plek
```

- Maten, zonstand, meubels, houtwerk en de plek van elk blad komen uit de wandeling. `export.cjs` leest die uit de pagina.
- Alleen voor het beeld toegevoegd: gazon van losse sprieten, uitgeknipte bladeren met golving, verweerd hout, voegen in het tafelblad, een paar gevallen bladeren, en op tafel een karaf, twee glazen en een schaal druiven.
- De verhouding tussen zon en hemellicht is op het oog gekozen, dit is geen lichtmeting.
- `build.py` herkent materialen deels aan hun volgnummer in de scène. Verandert de wandeling, controleer dan `group()`.
