from pathlib import Path
from shutil import copyfile
root=Path(__file__).resolve().parent
assets=root/'app/src/main/assets'
(assets/'fonts').mkdir(parents=True,exist_ok=True)
for name in 'style.css silk.webp fonts/manrope.ttf fonts/manrope.txt demo.js currency.js history.js favicon.svg'.split():
    copyfile(root/name,assets/name)
html=(root/'index.html').read_text()
html=html[:html.index('<hr><a href="FlowCalc-debug.apk"')]+'''<hr><button onclick="Android.classic()">Classic calculator &amp; previous Android history</button>'''+html[html.index('</dialog>',html.index('FlowCalc-debug.apk')):]
html=html.replace('<meta charset="utf-8">','''<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-src 'none'; object-src 'none'; base-uri 'none'">''')
# Avoid four extra WebView interceptions on the critical startup path.
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+(root/'style.css').read_text()+'</style>')
for script in ['demo.js','currency.js','history.js']:
    html=html.replace(f'<script src="{script}"></script>','<script>'+(root/script).read_text()+'</script>')
(assets/'index.html').write_text(html)
