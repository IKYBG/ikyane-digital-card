import { expect, it } from 'vitest';
import {
  findEditorPlatforms,
  editorPlatforms,
  overviewLinks,
} from './link-editor';
import { platformGroups } from './contact-categories';
import type { SocialLink } from '@/types/database';
it('keeps every supported platform reachable in the searchable catalog', () => {
  expect(new Set(editorPlatforms)).toEqual(
    new Set(platformGroups.flatMap((group) => group.platforms)),
  );
  expect(editorPlatforms).toHaveLength(18);
  expect(findEditorPlatforms('  TÉLÉPHONE ')).toEqual(['phone']);
});
it('divides platforms into networks and contact without losing any', () => {
  const networks = findEditorPlatforms('', 'networks');
  const contacts = findEditorPlatforms('', 'contact');
  expect(new Set([...networks, ...contacts])).toEqual(new Set(editorPlatforms));
  expect(contacts).toContain('website');
  expect(contacts).not.toContain('instagram');
  expect(findEditorPlatforms('youtube', 'contact')).toEqual([]);
});
it('shows the saved link immediately without mutating the real card order', () => {
  const links = Array.from(
    { length: 7 },
    (_, i) => ({ id: String(i) }) as SocialLink,
  );
  expect(overviewLinks(links, '6', false).map((l) => l.id)).toEqual([
    '6',
    '0',
    '1',
    '2',
  ]);
  expect(links.map((l) => l.id)).toEqual(['0', '1', '2', '3', '4', '5', '6']);
  expect(overviewLinks(links, null, true)).toEqual(links);
  expect(overviewLinks(links, 'missing', false)).toHaveLength(4);
});
