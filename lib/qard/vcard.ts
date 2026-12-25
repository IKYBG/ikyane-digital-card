import { publicContacts } from './contacts';
import type { SocialLink, Profile } from '@/types/database';
const escape = (value: string) =>
  value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
export function createVCard(profile: Profile, links: SocialLink[] = []) {
  const name = escape(profile.display_name);
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${name}`,
    `N:${escape(profile.last_name ?? '')};${escape(profile.first_name ?? '')};;;`,
  ];
  for (const link of publicContacts(profile, links)) {
    if (link.platform === 'phone')
      lines.push(`TEL;TYPE=CELL:${escape(link.url.slice(4))}`);
    else if (link.platform === 'email')
      lines.push(`EMAIL;TYPE=INTERNET:${escape(link.url.slice(7))}`);
    else lines.push(`URL:${escape(link.url)}`);
  }
  if (profile.company) lines.push(`ORG:${escape(profile.company)}`);
  if (profile.job_title) lines.push(`TITLE:${escape(profile.job_title)}`);
  lines.push('END:VCARD');
  return `${lines.join('\r\n')}\r\n`;
}
