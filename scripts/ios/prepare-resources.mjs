import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import postcss from 'postcss';
const root=process.cwd(), output=path.join(root,'native/ios/Resources');
for(const weight of [400,500,600,700]) await copyFile(`public/fonts/dm-sans-${weight}.woff2`,path.join(output,`dm-sans-${weight}.woff2`));
const selectors=new Set(['*','body','a','.global-error','.global-error h1','.global-error p','.qard-logo','.qard-logo sup','.button','.qard-site .button']);
const rules=[];
for(const file of ['app/globals.css','app/studio.css','app/qard-system.css']){
 const css=postcss.parse(await readFile(file,'utf8'));
 for(const node of css.nodes){
  if(node.type==='atrule' && node.name==='font-face') rules.push(node.toString().replaceAll('/fonts/',''));
  if(node.type==='rule' && (node.selector===':root' && file==='app/qard-system.css' || node.selector.split(',').some(s=>selectors.has(s.trim())))) rules.push(node.toString());
 }
}
await writeFile(path.join(output,'recovery.css'),'/* Generated from Qard CSS. Do not edit; run prepare-resources.mjs. */\n'+rules.join('\n'));
const icons=path.join(output,'Assets.xcassets/AppIcon.appiconset');
await mkdir(icons,{recursive:true});
// Same existing icon, scaled to the required app-icon canvas; no new artwork.
await sharp('public/icons/qard-512.png').resize(1024,1024).removeAlpha().png().toFile(path.join(icons,'AppIcon.png'));
await writeFile(path.join(output,'Assets.xcassets/Contents.json'),JSON.stringify({info:{author:'xcode',version:1}},null,2));
await writeFile(path.join(icons,'Contents.json'),JSON.stringify({images:[{filename:'AppIcon.png',idiom:'universal',platform:'ios',size:'1024x1024'}],info:{author:'xcode',version:1}},null,2));
console.log('Original fonts, original icon and CSS-derived recovery styles prepared.');
