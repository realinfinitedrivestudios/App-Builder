import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CATEGORY_DEEP_LINKS,
  FORMAT_OPTIMIZATION_HINTS,
  buildDeepLinkUrl,
} from '../data/deepLinks';
import {
  buildIconifyPrefixes,
  filterFontsourceCatalog,
  filterPolyHavenCatalog,
  parseAmbientCgResponse,
  parseIcosaResponse,
  parseIconifyResponse,
  parseOpenverseResults,
  parseSketchfabResponse,
} from './federatedSearch';

test('buildIconifyPrefixes enforces strict green/amber whitelist', () => {
  const greenOnly = buildIconifyPrefixes(true, false);
  assert.ok(greenOnly.includes('lucide'));
  assert.ok(greenOnly.includes('material-symbols'));
  assert.equal(greenOnly.includes('game-icons'), false);

  const both = buildIconifyPrefixes(true, true);
  assert.equal(both.includes('game-icons'), true);
  assert.equal(both.length, 9);

  const amberOnly = buildIconifyPrefixes(false, true);
  assert.deepEqual(amberOnly, ['game-icons']);
});

test('parseIconifyResponse drops non-whitelisted prefixes and populates CC-BY attribution for game-icons', () => {
  const results = parseIconifyResponse(
    {
      icons: [
        'lucide:rocket',
        'game-icons:airship',
        'unlisted-pack:prohibited-icon',
      ],
    },
    true,
    true,
  );
  assert.equal(results.length, 2);
  assert.equal(results[0].licenseTier, 'no-credit');
  assert.equal(results[1].licenseTier, 'credit-req');
  assert.ok(results[1].attributionText?.includes('CC-BY 3.0'));
});

test('parseOpenverseResults maps cc0/pdm to Green, by to Amber, and hard-blocks by-sa/nc/nd', () => {
  const raw = [
    {
      id: '1',
      title: 'Sky Texture',
      foreign_landing_url: 'https://example.com/1',
      license: 'cc0',
      license_url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    },
    {
      id: '2',
      title: 'Public Domain Map',
      foreign_landing_url: 'https://example.com/2',
      license: 'pdm',
    },
    {
      id: '3',
      title: 'Airship Photo',
      foreign_landing_url: 'https://example.com/3',
      creator: 'Alex',
      license: 'by',
      license_version: '4.0',
    },
    {
      id: '4',
      title: 'ShareAlike Blocked',
      foreign_landing_url: 'https://example.com/4',
      license: 'by-sa',
    },
    {
      id: '5',
      title: 'NonCommercial Blocked',
      foreign_landing_url: 'https://example.com/5',
      license: 'by-nc',
    },
    {
      id: '6',
      title: 'NoDerivs Blocked',
      foreign_landing_url: 'https://example.com/6',
      license: 'by-nd',
    },
  ];

  const all = parseOpenverseResults(raw, 'image', true, true);
  assert.equal(all.length, 3);
  assert.equal(all[0].licenseTier, 'no-credit');
  assert.equal(all[1].licenseTier, 'no-credit');
  assert.equal(all[2].licenseTier, 'credit-req');
  assert.ok(all[2].attributionText?.includes('Alex'));

  const greenOnly = parseOpenverseResults(raw, 'image', true, false);
  assert.equal(greenOnly.length, 2);
});

test('parseSketchfabResponse strictly filters client-side on cc0 and by only and uses external viewerUrl', () => {
  const data = {
    results: [
      {
        uid: 'u1',
        name: 'Low Poly Chair',
        viewerUrl: 'https://sketchfab.com/3d-models/u1',
        user: { displayName: 'MakerOne' },
        license: { slug: 'cc0' },
      },
      {
        uid: 'u2',
        name: 'Isometric House',
        viewerUrl: 'https://sketchfab.com/3d-models/u2',
        user: { displayName: 'MakerTwo' },
        license: { slug: 'by' },
      },
      {
        uid: 'u3',
        name: 'NC Blocked',
        viewerUrl: 'https://sketchfab.com/3d-models/u3',
        license: { slug: 'by-nc' },
      },
      {
        uid: 'u4',
        name: 'Standard Blocked',
        viewerUrl: 'https://sketchfab.com/3d-models/u4',
        license: { slug: 'standard' },
      },
      {
        uid: 'u5',
        name: 'SA Blocked',
        viewerUrl: 'https://sketchfab.com/3d-models/u5',
        license: { slug: 'by-sa' },
      },
    ],
  };

  const both = parseSketchfabResponse(data, true, true);
  assert.equal(both.length, 2);
  assert.equal(both[0].url, 'https://sketchfab.com/3d-models/u1');
  assert.equal(both[0].licenseTier, 'no-credit');
  assert.equal(both[1].licenseTier, 'credit-req');
  assert.ok(both[1].attributionText?.includes('MakerTwo'));

  const amberOnly = parseSketchfabResponse(data, false, true);
  assert.equal(amberOnly.length, 1);
  assert.equal(amberOnly[0].title, 'Isometric House');
});

test('filterFontsourceCatalog, filterPolyHavenCatalog, parseAmbientCgResponse, and parseIcosaResponse normalize cleanly', () => {
  const fonts = filterFontsourceCatalog(
    [
      { id: 'inter', family: 'Inter', category: 'sans-serif', variable: true },
      { id: 'jetbrains-mono', family: 'JetBrains Mono', category: 'monospace' },
    ],
    'mono',
  );
  assert.equal(fonts.length, 1);
  assert.equal(fonts[0].licenseTier, 'no-credit');
  assert.equal(fonts[0].url, 'https://fontsource.org/fonts/jetbrains-mono');

  const ph = filterPolyHavenCatalog(
    {
      brick_wall_01: { name: 'Brick Wall 01', type: 1, categories: ['brick'] },
      studio_small: { name: 'Studio Small', type: 0, categories: ['studio'] },
    },
    'brick',
  );
  assert.equal(ph.length, 1);
  assert.equal(ph[0].source, 'Poly Haven');
  assert.equal(ph[0].licenseTier, 'no-credit');

  const acg = parseAmbientCgResponse({
    foundAssets: [
      {
        assetId: 'Wood049',
        displayName: 'Wood 049',
        displayCategory: 'Wood',
        shortLink: 'https://ambientcg.com/a/Wood049',
      },
    ],
  });
  assert.equal(acg.length, 1);
  assert.equal(acg[0].licenseTier, 'no-credit');

  const icosa = parseIcosaResponse({
    assets: [
      {
        name: 'assets/abc',
        displayName: 'Voxel Tree',
        authorName: 'PolyArtist',
        license: 'CREATIVE_COMMONS_BY',
      },
      {
        name: 'assets/blocked',
        displayName: 'Blocked NC Model',
        license: 'CREATIVE_COMMONS_BY_NC',
      },
    ],
  });
  assert.equal(icosa.length, 1);
  assert.equal(icosa[0].licenseTier, 'credit-req');
  assert.ok(icosa[0].attributionText?.includes('PolyArtist'));
});

test('CATEGORY_DEEP_LINKS covers all 8 categories and encodes query placeholders cleanly', () => {
  const categories = Object.keys(CATEGORY_DEEP_LINKS);
  assert.equal(categories.length, 8);
  assert.equal(Object.keys(FORMAT_OPTIMIZATION_HINTS).length, 8);

  const kenney = CATEGORY_DEEP_LINKS['2d-3d'].find((c) => c.label === 'Kenney.nl');
  assert.ok(kenney);
  assert.equal(
    buildDeepLinkUrl(kenney, 'space ship'),
    'https://kenney.nl/assets?q=space%20ship',
  );
  assert.equal(buildDeepLinkUrl(kenney, '   '), 'https://kenney.nl/assets');
});
