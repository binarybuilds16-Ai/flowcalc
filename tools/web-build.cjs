const fs = require('node:fs')
fs.mkdirSync('dist/fonts', { recursive: true })
for (const file of ['style.css','demo.js','history.js','currency.js','silk.webp','favicon.svg','fonts/manrope.ttf','fonts/manrope.txt','FlowCalc-icon.png']) {
  fs.copyFileSync(file, 'dist/'+file)
}
const html = fs.readFileSync('index.html','utf8').replace(
  /<hr><a href="FlowCalc-debug.apk".*?<\/dialog>/,
  '<hr><a href="https://github.com/binarybuilds16-Ai/flowcalc" target="_blank" rel="noopener noreferrer">FlowCalc on GitHub ↗</a></dialog>'
)
if (html.includes('FlowCalc-debug.apk')) throw Error('Unexpected download links')
fs.writeFileSync('dist/index.html', html)
