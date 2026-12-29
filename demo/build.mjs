import {buildSync} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read = file => readFileSync(file,'utf8')
const {outputFiles} = buildSync({absWorkingDir:process.cwd(),entryPoints:['app.js'],bundle:true,platform:'browser',target:'es2020',minify:true,write:false})
const page = read('page.html').replace('<!-- SCENE -->',()=>read('scene.svg'))
  .replace('/* BUNDLE */',()=>outputFiles[0].text)
writeFileSync('index.html',page+'\n<!--\n'+read('../LICENSE')+'-->\n')
