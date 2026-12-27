"""Generate scaled adaptive Android and themeable web artwork."""
from pathlib import Path
import re
res=Path('app/src/main/res/drawable')
tile='M29 16.7H71Q83.3 16.7 83.3 29V71Q83.3 83.3 71 83.3H29Q16.7 83.3 16.7 71V29Q16.7 16.7 29 16.7Z'
rail='M58.6 22.8H71Q77.2 22.8 77.2 29V71Q77.2 77.2 71 77.2H58.6Q52.4 77.2 52.4 71V29Q52.4 22.8 58.6 22.8Z'
waves=['M0 43Q24 77 72 41Q87 31 100 35V47Q82 38 56 63Q21 89 0 66Z','M0 52Q24 74 53 51Q78 34 100 39V52Q83 44 63 64Q27 85 0 71Z','M0 65Q25 78 62 48Q82 34 100 54V57Q77 45 57 66Q28 84 0 80Z','M0 76C42 61 76 72 100 25V41C75 45 55 91 0 76Z']
marks='M35.25 29.15V41.7M29 35.4H41.5M30.65 60.25L39.85 69.45M39.85 60.25L30.65 69.45'
equal='M59.75 61.6H69.8M59.75 68.05H69.8'
dots='M62.65 32.1a2.15 2.15 0 1 0 4.3 0a2.15 2.15 0 1 0 -4.3 0M62.65 39.7a2.15 2.15 0 1 0 4.3 0a2.15 2.15 0 1 0 -4.3 0'
pal={'blueF':('#3065E8','#4135B9'),'face':('#FFFFFF','#E7EBF4'),'rail':('#306DE6','#5242D6')}
defs=''.join(f'<linearGradient id="{i}" x2="1" y2="1"><stop stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>' for i,(a,b) in pal.items())
art=defs+'<g stroke="none"><rect width="100" height="100" rx="23" fill="url(#blueF)"/>'+''.join(f'<path d="{w}" fill="white" opacity=".16"/>' for w in waves)
for name,path in [('face',tile),('rail',rail)]:
 art+=f'<path d="{path}" transform="translate(0 1.5)" fill="#101D4F" opacity=".19"/><path d="{path}" fill="url(#{name})" stroke="white" stroke-opacity=".22" stroke-width=".55"/>'
art+=f'<path d="{dots}" fill="white"/><g stroke-linecap="round" fill="none"><path id="signs" stroke="#11192D" stroke-width="3.85" d="{marks}"/><path d="{equal}" stroke="white" stroke-width="3.65"/></g></g>'
Path('favicon.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><title>FlowCalc - Smart Calculator</title>{art}</svg>')
p=Path('index.html')
p.write_text(re.sub('<symbol id="brand".*?</symbol>',f'<symbol id="brand" viewBox="0 0 100 100">{art}</symbol>',p.read_text()).replace(' · 1.6',' · 1.7'))
def vector(file,body):
 (res/(file+'.xml')).write_text('<vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt" android:width="108dp" android:height="108dp" android:viewportWidth="100" android:viewportHeight="100">'+body+'</vector>')
def grad(d,name):
 a,b=pal[name]
 if name=="blueF": a,b="@color/brand_blue","@color/brand_indigo"
 return f'<path android:pathData="{d}"><aapt:attr name="android:fillColor"><gradient android:startX="20" android:startY="20" android:endX="80" android:endY="80" android:startColor="{a}" android:endColor="{b}"/></aapt:attr></path>'
def line(d,col,width):
 return f'<path android:pathData="{d}" android:strokeColor="{col}" android:strokeWidth="{width}" android:strokeLineCap="round"/>'
bg=grad('M0 0H100V100H0Z','blueF')+''.join(f'<path android:pathData="{w}" android:fillColor="#2AFFFFFF"/>' for w in waves)
fg=''.join(f'<group android:translateY="1.4"><path android:pathData="{p}" android:fillColor="#31101D4F"/></group>'+grad(p,n) for p,n in [(tile,'face'),(rail,'rail')])
white=f'<path android:pathData="{dots}" android:fillColor="#FFFFFF"/>'+line(equal,'#FFFFFF',3.65)
fg+=line(marks,'#11192D',3.85)+white
def scaled(body,k):
 return f'<group android:pivotX="50" android:pivotY="50" android:scaleX="{k}" android:scaleY="{k}">'+body+'</group>'
vector('brand_background',bg)
vector('brand_foreground',scaled(fg,.61))
vector('brand_mono',scaled(line(marks,'#FFFFFF',4.4)+white,.76))
vector('flow',bg+fg)
p=res/'logo.xml'
p.write_text(p.read_text().replace('monochrome android:drawable="@drawable/brand_foreground"', 'monochrome android:drawable="@drawable/brand_mono"'))
