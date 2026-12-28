import { writeFile } from 'node:fs/promises';
const [team, bundle, output] = process.argv.slice(2);
if (!/^[A-Z0-9]{10}$/.test(team ?? '') || !/^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(bundle ?? '') || !output) {
  console.error('Usage: node scripts/ios/associated-domains.mjs REAL_TEAM_ID bundle.identifier output-file'); process.exit(1);
}
const id=`${team}.${bundle}`;
await writeFile(output,JSON.stringify({applinks:{details:[{appIDs:[id],components:[{'/':'/u/*'},{'/':'/auth/callback'}]}]},webcredentials:{apps:[id]}},null,2),{flag:'wx'});
console.log('Generated only. Serve this file at /.well-known/apple-app-site-association over HTTPS after approval.');
