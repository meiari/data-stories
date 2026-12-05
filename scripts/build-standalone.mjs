import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const base=resolve('dist');let html=readFileSync(base+'/index.html','utf8');
html=html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,(_,href)=>{let css=readFileSync(resolve(base,href),'utf8');css=css.replace(/url\(([^)]+)\)/g,(_,url)=>{url=url.replace(/["']/g,'');if(url.startsWith('data:'))return`url(${url})`;const file=resolve(base,href,'..',url);const mime=file.endsWith('.woff')?'font/woff':'application/octet-stream';return`url(data:${mime};base64,${readFileSync(file).toString('base64')})`;});return'<style>'+css+'</style>';});
html=html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g,(_,src)=>'<script type="module">'+readFileSync(resolve(base,src),'utf8').replaceAll('</script','<\\/script')+'</script>');
// Keep licenses with the embedded JavaScript, fonts and data when this file is
// shared on its own. Escape HTML so notices cannot become executable markup.
const notices=['LICENSE','THIRD_PARTY_NOTICES.md','DATA_LICENSES.md','assets/fonts/OFL.txt']
 .map(path=>`--- ${path} ---\n${readFileSync(path,'utf8')}`).join('\n\n');
const escaped=notices.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
html=html.replace('</body>',`<details style="max-width:90vw;margin:2rem auto;font:12px sans-serif"><summary>Licenses and data attribution</summary><pre style="white-space:pre-wrap">${escaped}</pre></details></body>`);
mkdirSync('artifacts',{recursive:true});writeFileSync('artifacts/data-stories.html',html);console.log('artifacts/data-stories.html',Buffer.byteLength(html),'bytes; embedded assets and notices');
