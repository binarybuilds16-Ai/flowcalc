"""Build the offline page and downloadable bundles from the checked-out site."""
from pathlib import Path
from base64 import b64encode
from zipfile import ZipFile, ZIP_DEFLATED
import os

os.chdir(Path(__file__).resolve().parent)

def data(file,mime):
    return 'data:'+mime+';base64,'+b64encode(Path(file).read_bytes()).decode()

s=Path('index.html').read_text().replace('<link rel="preload" href="fonts/manrope.ttf" as="font" type="font/ttf" crossorigin>', '')
css=Path('style.css').read_text().replace('fonts/manrope.ttf',data('fonts/manrope.ttf','font/ttf')).replace('silk.webp',data('silk.webp','image/webp'))
s=s.replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>').replace('href="favicon.svg"','href="'+data('favicon.svg','image/svg+xml')+'"')
s=s[:s.index('<hr><a href="FlowCalc-debug.apk"')]+s[s.index('</dialog>',s.index('FlowCalc-debug.apk')):]
for name in ['demo.js','currency.js','history.js']:
    s=s.replace('<script src="'+name+'"></script>','<script>'+Path(name).read_text()+'</script>')
Path('FlowCalc-Glass.html').write_text(s+'\n<!-- '+Path('fonts/manrope.txt').read_text()+' -->')
site='FlowCalc-mobile.png FlowCalc-icon.png FlowCalc-1.7-report.md FlowCalc-1.6-report.md FlowCalc-1.5-report.md FlowCalc-audit.md index.html style.css demo.js currency.js history.js history_store.py favicon.svg silk.webp server.py check.py test_server.py package_site.py package.json package-lock.json tests tools fonts FlowCalc-debug.apk FlowCalc.zip FlowCalc-Glass.html README.md'.split()
native='sync_android.py app/src app/schemas app/build.gradle.kts gradle gradlew gradlew.bat gradle.properties settings.gradle.kts BLUEPRINT.md .gitignore'.split()
for name,files in [('android',native[1:]+['README.md']),('landing',site),('complete',site+native)]:
    target=Path('FlowCalc.zip' if name=='android' else 'FlowCalc-'+name+'.zip')
    temp=target.with_suffix('.tmp')
    with ZipFile(temp,'w',ZIP_DEFLATED) as bundle:
        for file in map(Path,files):
            for path in (file.rglob('*') if file.is_dir() else [file]):
                if path.is_file():
                    bundle.write(path)
    with ZipFile(temp) as bundle:
        assert bundle.testzip() is None
    temp.replace(target)
