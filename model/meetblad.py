"""Two A4 pages for checking the garden on site. All drawing coordinates in mm."""
import json
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
root=Path(__file__).resolve().parents[1]
L=type("Layout",(),json.loads((root/'layout.json').read_text()))
c=Canvas(str(root.parent/'Tuin-33-meetblad.pdf'),pagesize=A4)
c.setTitle('Tuin 33 | Meetblad bestaande situatie')
for name,suffix in [('Sans',''),('Bold','-Bold')]:
    pdfmetrics.registerFont(TTFont(name,'/usr/share/fonts/truetype/dejavu/DejaVuSans'+suffix+'.ttf'))
ink='#213e30'
grey='#56675d'
tan='#975a21'
def text(x,y,s,size=9,b=False,col=ink,align='left'):
    c.setFillColor(HexColor(col))
    c.setFont('Bold' if b else 'Sans',size)
    {'left':c.drawString,'center':c.drawCentredString,'right':c.drawRightString}[align](x*mm,(297-y)*mm,s)
def line(x,y,a,b,col=grey,width=.5):
    c.setStrokeColor(HexColor(col))
    c.setLineWidth(width)
    c.line(x*mm,(297-y)*mm,a*mm,(297-b)*mm)
def rect(x,y,w,h,col):
    c.setFillColor(HexColor(col))
    c.rect(x*mm,(297-y-h)*mm,w*mm,h*mm,fill=1,stroke=0)
def header(title,page):
    text(16,16,'TUIN 33     /     BESTAANDE SITUATIE',8,True)
    text(194,16,'C1    •    Bouwnummer 17      /      '+page,8,False,grey,'right')
    line(16,20,194,20,'#adc0aa')
    text(16,33,title,19,True)
def checklist(top,items):
    rect(16,top-6,178,9,'#e7efe4')
    for x,label in [(19,'Controlemaat'),(141,'Model'),(170,'Gemeten')]:text(x,top,label,8,True)
    for i,(name,estimate) in enumerate(items):
        y=top+11+i*10
        text(19,y,name,8.5)
        text(141,y,estimate,8.5,True,tan)
        line(170,y+1,184,y+1)
        text(186,y,'m',8,False,grey)
        line(16,y+3.7,194,y+3.7,'#e0e5de')
def dim(x,y,a,b,s,estimate=False):
    col=tan if estimate else ink
    line(x,y,a,b,col,.65)
    c.saveState()
    c.translate((x+a)/2*mm,(297-(y+b)/2)*mm)
    if a==x:c.rotate(90)
    length=(abs(a-x)+abs(b-y))*mm
    c.setStrokeColor(HexColor(col))
    for k in (-1,1):c.line(k*length/2,-4,k*length/2,4)
    c.setFillColor(HexColor('#ffffff'))
    t=pdfmetrics.stringWidth(s,'Bold',8)+8
    c.rect(-t/2,-6,t,12,stroke=0,fill=1)
    c.setFillColor(HexColor(col))
    c.setFont('Bold',8)
    c.drawCentredString(0,-2.8,s)
    c.restoreState()
header('Plattegrond en controlemetingen','01')
text(16,41,'Schaal 1:75 bij afdruk op A4 op 100%. Bruine maten met ≈ zijn schattingen.',9,False,grey)
s=1000/75
X=lambda x:42+x*s
Z=lambda z:65+z*s
def patch(a,z,b,d,col):rect(X(a),Z(z),(b-a)*s,(d-z)*s,col)
patch(L.left,0,L.X,L.D,'#e4d7c2')
patch(0,-.8,L.W,0,'#5a6660')
text(105,60.9,'ACHTERGEVEL    •    9,485 m',8,True,'#ffffff','center')
patch(L.tx,L.tz,L.tx1,L.tz1,'#faf2df')
for i in range(13):
    x=X(L.tx+.6*i)
    line(x,Z(L.tz),x,Z(L.tz1),'#c4b8a3',.35)
for i in range(6):
    y=Z(L.tz+.6*i)
    line(X(L.tx),y,X(L.tx1),y,'#c4b8a3',.35)
patch(L.px,L.tz1,L.px1,L.D,'#b2b5b0')
patch(L.px-1.88,L.D-1.35,L.px,L.D,'#c6c8c0')
patch(L.px-1.8,L.D-.65,L.px,L.D-.05,'#f8f6ea')
patch(L.gx,L.gz,L.gx1,L.gz1,'#c6dfab')
patch(L.px1,L.gz,L.gx,L.D-L.post/2,'#79867d')
patch(L.px1,L.tz1+L.drain,L.tx1,L.gz,'#79867d')
patch(L.px1,L.tz1,L.tx1,L.tz1+L.drain,'#606d71')
patch(L.left,0,L.left+.21,L.D,'#5f8e55')
patch(L.X-.05,0,L.X+.05,L.D,'#726252')
patch(L.left,L.D-.05,L.X,L.D+.05,'#726252')
patch(L.gateX,L.D-.05,L.gateX+L.gate,L.D+.05,'#ffffff')
for a,b in [(L.grey,L.greyEnd),(L.glass,L.end)]:
    line(X(a),65,X(b),65,'#8dc1cd',2)
for a in [L.pipe,L.W-.21]:
    rect(X(a)-.55,65,1.1,1.1,ink)
dim(X(L.left),48,X(L.X),48,'≈ 9,80 m',True)
dim(31,65,31,Z(L.D),'≈ 8,44 m',True)
dim(X(L.tx),76,X(L.tx1),76,'7,20 m')
dim(154,Z(L.tz),154,Z(L.tz1),'3,00 m')
dim(X(L.px),132,X(L.px1),132,'1,20 m')
dim(X(L.gx),151,X(L.gx1),151,'≈ 6,08 m',True)
dim(153,Z(L.gz),153,Z(L.gz1),'≈ 5,16 m',True)
for x,y,t in [(109,93,'Terras'),(116,131,'Gazon'),(54,116,'Border'),(78,183,'Poort')]:
    text(x,y,t,9,True,ink,'center')
text(16,193,'Controleer ook beide diagonalen. Een verschil kan wijzen op een schuine erfgrens.',8.8,False,grey)
text(16,199,'Meet het gazon vanaf de graskant van beide opsluitbanden van 5 cm. De goot is 6 cm breed.',8.8,False,grey)
checklist(205,[('Totale achterzijde, hart gaashek tot hart hoekpaal','≈ 9,80'),('Gevel tot hart achterschutting langs de buren','≈ 8,44'),('Gevel tot hart achterschutting langs het gaas','≈ 8,44'),('Vrije breedte van de poort tussen de palen','≈ 1,40'),('Gras tot binnenkant schutting in de achterhoek','≈ 0,05'),('Hoogte van de schutting vanaf het gras','≈ 1,95')])
text(16,281,'De breedte volgt uit de gevel en het terras. De planktelling achterin laat circa 35 cm verschil zien.',8,False,tan)
c.showPage()
header('Achtergevel en uitbouw','02')
text(16,41,'Vanaf het gazon naar het huis. De veldzijde ligt links. Alle hoogtes vanaf het terras zijn voorlopig.',8.7,False,grey)
u=1000/60
x=lambda a:26+a*u
y=lambda b:121-(b-.05)*u
def face(a,b,h,k,col):rect(x(a),y(k),(b-a)*u,(k-h)*u,col)
face(0,L.W,.05,L.H,'#ad8b75')
face(0,L.W,L.H-.075,L.H,'#637569')
for a,b in [(L.grey,L.greyEnd),(L.glass,L.end)]:
    face(a,b,.05,L.doorTop,'#ffffff')
    face(a+.055,b-.055,.13,L.doorTop-.06,'#43585a')
face(L.grey,L.greyEnd,.05,1.08,'#778280')
for a in [(L.glass+L.fixed)/2,L.fixed,L.middle]:
    face(a-.035,a+.035,.05,L.doorTop,'#ffffff')
for a in [L.pipe,L.W-.21]:face(a-.04,a+.04,.05,L.H-.08,'#f8f5ed')
dim(x(0),51,x(L.W),51,'9,485 m')
for a,b,t in [(0,L.grey,'216'),(L.grey,L.greyEnd,'104'),(L.greyEnd,L.glass,'161'),(L.glass,L.end,'370,5'),(L.end,L.W,'97')]:
    dim(x(a),59,x(b),59,t)
dim(20,y(L.H),20,121,'≈ 3,26 m',True)
dim(190,y(L.doorTop),190,121,'≈ 2,50 m',True)
text(16,130,'Schaal 1:60 bij 100%. De vijf gevelstukken staan in cm. De verticale maten starten op de tegels.',8.5,False,grey)
text(16,146,'Hoogtes volgens de tekeningen',12,True)
text(16,155,'Doorsnede A-A vermeldt 2,93 m en 5,86 m boven peil voor de verdiepingsvloeren.',9)
text(16,162,'Op schaal afgelezen vanaf peil zijn de dakrand ≈ 3,21 m, de goot ≈ 5,70 m en de nok ≈ 10,09 m.',8.6)
text(16,169,'De uitbouw is 2,40 m diep. De hoogte van het terras is voorlopig 5 cm onder peil gezet.',9)
text(16,182,'Meet vanaf de bovenzijde van de tegels',12,True)
checklist(194,[('Bovenkant dakrand bij de pui','≈ 3,26'),('Onderkant daktrim bij de pui','≈ 3,19'),('Hoogste punt van de geopende tuindeur','≈ 2,50'),('Hoogste punt van de geopende garagedeur','≈ 2,50'),('Uitsteek van de regenpijp inclusief beugels','≈ 0,10'),('Vrije diepte van terrasrand tot gevel','3,08')])
text(16,271,'Bronnen  •  VK-07, blok 03b, doorsnede A-A en achtergevel C1. Optieplan 21.567-017, 05-06-2023.',8,False,grey)
text(16,279,'Ontwerpmodel voor de bestaande situatie. Controleer aansluitingen en constructie vóór uitvoering.',8,False,tan)
c.save()
