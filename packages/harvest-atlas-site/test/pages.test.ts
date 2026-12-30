import { atlas } from 'harvest-atlas';
import { describe, expect, it } from 'vitest';
import globe from '../../harvest-atlas-world/index.html?raw';
import { places } from '../../harvest-atlas-world/src/season';
import { createPages } from '../src/pages';

const site = createPages('https://example.org/atlas');
const pages = site.all(globe);
const at = (path: string) => pages.find((p) => p.path === path)!;

describe('the site', () => {
  it('has a page for every place and month, each at its own address', () => {
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length);
    expect(pages.filter((p) => p.path.startsWith('in-season/')).length).toBe(
      1 + places.length * 13,
    );
  });

  it('links only to pages that exist', () => {
    const known = new Set(pages.map((p) => `/atlas/${p.path}`));
    const broken = pages.flatMap((p) =>
      [...p.html.matchAll(/<a [^>]*?href="(\/[^"#]*)/g)]
        .map((m) => m[1]!)
        .filter((href) => !known.has(href) && href !== '/atlas/data.json')
        .map((href) => `${p.path} -> ${href}`),
    );
    expect(broken).toEqual([]);
  });

  it('gives every page its own title and description', () => {
    for (const tag of [/<title>(.*?)<\/title>/, /<meta name="description" content="(.*?)"/])
      expect(new Set(pages.map((p) => p.html.match(tag)?.[1])).size).toBe(pages.length);
  });

  it('says what the atlas says', () => {
    const june = atlas.inSeason('GB', 6).length;
    expect(at('in-season/united-kingdom/june/').html).toContain(
      `${june} crops are in season in the United Kingdom in June`,
    );
  });

  it('keeps pages with little of their own out of search', () => {
    const map = site.sitemap(pages);
    for (const p of pages) {
      expect(p.html.includes('content="noindex"')).toBe(!p.index);
      expect(map.includes(`<loc>https://example.org/atlas/${p.path}</loc>`)).toBe(p.index);
    }
  });

  it('describes the globe for search engines and turns its page links on', () => {
    expect(at('').html).toContain('<link rel="canonical" href="https://example.org/atlas/">');
    expect(at('').html).toContain('<meta name="atlas-pages" content="/atlas/">');
    expect(at('').html).toContain('"@type":"Dataset"');
  });
});
