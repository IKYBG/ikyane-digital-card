import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const file='docs/ios/web-baseline.json';
const sha=data=>createHash('sha256').update(data).digest('hex');
if(process.argv.includes('--verify')){
 const baseline=JSON.parse(await readFile(file,'utf8')); const changed=[];
 for(const entry of baseline.files){try{if(sha(await readFile(entry.path))!==entry.sha256)changed.push(entry.path);}catch{changed.push(entry.path);}}
 console.log(JSON.stringify({reference:baseline.revision,checked:baseline.files.length,changed},null,2));
 if(changed.length)process.exitCode=1;
}else{
 const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 const paths=execFileSync('git',['ls-files','-z','app','components','lib','public','types'],{encoding:'utf8'}).split('\0').filter(Boolean);
 const files=await Promise.all(paths.map(async path=>({path,sha256:sha(await readFile(path))})));
 const routes=paths.filter(p=>p.startsWith('app/')&&p.endsWith('/page.tsx'));
 const dialogs=[];
 for(const path of paths.filter(p=>p.endsWith('.tsx')&&!p.includes('.test.'))){if(/QardDialog|<dialog|createPortal/.test(await readFile(path,'utf8')))dialogs.push(path);}
 await writeFile(file,JSON.stringify({revision,created:'2026-12-28',purpose:'Source identity, not proof of iOS rendering or deployment identity.',routes,dialogs,files},null,2));
 console.log(`Recorded ${files.length} files, ${routes.length} routes and ${dialogs.length} dialog/portal sources.`);
}
