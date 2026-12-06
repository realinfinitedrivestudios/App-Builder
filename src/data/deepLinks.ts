import type { LicenseTier, ResourceCategory } from '../types/schema';

export interface DeepLinkChip {
  id: string;
  label: string;
  baseUrl: string;
  /** Optional template containing `{q}` replaced with encodeURIComponent(query) */
  searchTemplate?: string;
  licenseTier: LicenseTier;
}

/**
 * Section 3.2 — Pre-filled Deep-Link Redirect Chips for all 8 categories.
 * Every target is verified commercial-free (zero NC / ND / Editorial).
 */
export const CATEGORY_DEEP_LINKS: Record<ResourceCategory, DeepLinkChip[]> = {
  blueprint: [
    {
      id: 'dl-penpot',
      label: 'Penpot',
      baseUrl: 'https://penpot.app/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-excalidraw',
      label: 'Excalidraw',
      baseUrl: 'https://excalidraw.com/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-mermaid',
      label: 'Mermaid Live',
      baseUrl: 'https://mermaid.live/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-component-gallery',
      label: 'Component Gallery',
      baseUrl: 'https://component.gallery/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-laws-of-ux',
      label: 'Laws of UX',
      baseUrl: 'https://lawsofux.com/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-checklist-design',
      label: 'Checklist Design',
      baseUrl: 'https://www.checklist.design/',
      licenseTier: 'no-credit',
    },
  ],

  theme: [
    {
      id: 'dl-tweakcn',
      label: 'tweakcn',
      baseUrl: 'https://tweakcn.com/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-uiverse',
      label: 'Uiverse',
      baseUrl: 'https://uiverse.io/elements',
      searchTemplate: 'https://uiverse.io/elements?search={q}',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-realtime-colors',
      label: 'Realtime Colors',
      baseUrl: 'https://www.realtimecolors.com/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-radix-colors',
      label: 'Radix Colors',
      baseUrl: 'https://www.radix-ui.com/colors',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-lospec',
      label: 'Lospec',
      baseUrl: 'https://lospec.com/palette-list',
      searchTemplate: 'https://lospec.com/palette-list/tag/{q}',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-coolors',
      label: 'Coolors',
      baseUrl: 'https://coolors.co/palettes/trending',
      searchTemplate: 'https://coolors.co/palettes/trending/{q}',
      licenseTier: 'no-credit',
    },
  ],

  fonts: [
    {
      id: 'dl-google-fonts',
      label: 'Google Fonts',
      baseUrl: 'https://fonts.google.com/',
      searchTemplate: 'https://fonts.google.com/?query={q}',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-fontshare',
      label: 'Fontshare',
      baseUrl: 'https://www.fontshare.com/',
      searchTemplate: 'https://www.fontshare.com/?q={q}',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-uncut',
      label: 'UNCUT.wtf',
      baseUrl: 'https://uncut.wtf/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-velvetyne',
      label: 'Velvetyne',
      baseUrl: 'https://velvetyne.fr/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-font-squirrel',
      label: 'Font Squirrel',
      baseUrl: 'https://www.fontsquirrel.com/',
      searchTemplate: 'https://www.fontsquirrel.com/fonts/list/find_fonts?q%5Bterm%5D={q}',
      licenseTier: 'no-credit',
    },
  ],

  icons: [
    {
      id: 'dl-lucide',
      label: 'Lucide',
      baseUrl: 'https://lucide.dev/icons/',
      searchTemplate: 'https://lucide.dev/icons/?search={q}',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-phosphor',
      label: 'Phosphor',
      baseUrl: 'https://phosphoricons.com/',
      searchTemplate: 'https://phosphoricons.com/?q={q}',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-tabler',
      label: 'Tabler',
      baseUrl: 'https://tabler.io/icons',
      searchTemplate: 'https://tabler.io/icons?search={q}',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-svgrepo',
      label: 'SVG Repo',
      baseUrl: 'https://www.svgrepo.com/',
      searchTemplate: 'https://www.svgrepo.com/vectors/{q}/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-game-icons',
      label: 'Game-icons.net',
      baseUrl: 'https://game-icons.net/',
      searchTemplate: 'https://game-icons.net/tags.html?q={q}',
      licenseTier: 'credit-req',
    },
  ],

  'art-motion': [
    {
      id: 'dl-undraw',
      label: 'unDraw',
      baseUrl: 'https://undraw.co/illustrations',
      searchTemplate: 'https://undraw.co/search?q={q}',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-manypixels',
      label: 'ManyPixels',
      baseUrl: 'https://www.manypixels.co/gallery',
      searchTemplate: 'https://www.manypixels.co/gallery?q={q}',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-open-peeps',
      label: 'Open Peeps',
      baseUrl: 'https://www.openpeeps.com/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-3dicons',
      label: '3D Icons',
      baseUrl: 'https://3dicons.co/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-unsplash',
      label: 'Unsplash',
      baseUrl: 'https://unsplash.com/',
      searchTemplate: 'https://unsplash.com/s/photos/{q}',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-lottiefiles',
      label: 'LottieFiles',
      baseUrl: 'https://lottiefiles.com/free-animations',
      searchTemplate: 'https://lottiefiles.com/free-animations/{q}',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-iconking',
      label: 'IconKing',
      baseUrl: 'https://iconking.io/',
      licenseTier: 'no-credit',
    },
  ],

  '2d-3d': [
    {
      id: 'dl-kenney',
      label: 'Kenney.nl',
      baseUrl: 'https://kenney.nl/assets',
      searchTemplate: 'https://kenney.nl/assets?q={q}',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-kaykit',
      label: 'KayKit',
      baseUrl: 'https://kaylousberg.itch.io/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-quaternius',
      label: 'Quaternius',
      baseUrl: 'https://quaternius.com/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-polypizza',
      label: 'Poly Pizza',
      baseUrl: 'https://poly.pizza/',
      searchTemplate: 'https://poly.pizza/search/{q}',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-ambientcg',
      label: 'ambientCG',
      baseUrl: 'https://ambientcg.com/list',
      searchTemplate: 'https://ambientcg.com/list?q={q}',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-itch-cc0',
      label: 'itch.io CC0',
      baseUrl: 'https://itch.io/game-assets/free/tag-cc0',
      searchTemplate: 'https://itch.io/game-assets/free/tag-cc0?q={q}',
      licenseTier: 'no-credit',
    },
  ],

  audio: [
    {
      id: 'dl-kenney-audio',
      label: 'Kenney Audio',
      baseUrl: 'https://kenney.nl/assets/category:Audio',
      searchTemplate: 'https://kenney.nl/assets/category:Audio?q={q}',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-freesound-cc0',
      label: 'Freesound CC0',
      baseUrl:
        'https://freesound.org/search/?f=license:%22Creative+Commons+0%22',
      searchTemplate:
        'https://freesound.org/search/?q={q}&f=license:%22Creative+Commons+0%22',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-pixabay-sfx',
      label: 'Pixabay SFX',
      baseUrl: 'https://pixabay.com/sound-effects/',
      searchTemplate: 'https://pixabay.com/sound-effects/search/{q}/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-freepd',
      label: 'FreePD',
      baseUrl: 'https://freepd.com/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-jsfxr',
      label: 'jsfxr',
      baseUrl: 'https://sfxr.me/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-beepbox',
      label: 'BeepBox',
      baseUrl: 'https://www.beepbox.co/',
      licenseTier: 'no-credit',
    },
  ],

  'data-launch': [
    {
      id: 'dl-free-apis',
      label: 'Free APIs List',
      baseUrl: 'https://free-apis.github.io/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-public-apis',
      label: 'Public APIs',
      baseUrl: 'https://github.com/public-apis/public-apis',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-squoosh',
      label: 'Squoosh',
      baseUrl: 'https://squoosh.app/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-svgomg',
      label: 'SVGOMG',
      baseUrl: 'https://svgomg.net/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-cf-pages',
      label: 'Cloudflare Pages',
      baseUrl: 'https://pages.cloudflare.com/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-firebase',
      label: 'Firebase',
      baseUrl: 'https://firebase.google.com/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-realfavicongen',
      label: 'RealFaviconGen',
      baseUrl: 'https://realfavicongenerator.net/',
      licenseTier: 'no-credit',
    },
    {
      id: 'dl-appmockup',
      label: 'AppMockUp',
      baseUrl: 'https://app-mockup.com/',
      licenseTier: 'no-credit',
    },
  ],
};

/**
 * Resolves a deep-link chip's destination URL, safely injecting `{q}` when a query is present.
 */
export function buildDeepLinkUrl(chip: DeepLinkChip, query: string): string {
  const trimmed = query.trim();
  if (!trimmed || !chip.searchTemplate) {
    return chip.baseUrl;
  }
  return chip.searchTemplate.replace('{q}', encodeURIComponent(trimmed));
}

/**
 * Category-specific Format & Size Optimization guidance for Section 7 License Gate Item 5.
 */
export const FORMAT_OPTIMIZATION_HINTS: Record<ResourceCategory, string> = {
  blueprint: 'Export lightweight .svg or .json wireframes',
  theme: 'Use CSS custom properties & WCAG AA contrast',
  fonts: '.woff2 (< 150 KB, self-hosted /public/assets/fonts/)',
  icons: '.svg (< 10 KB, SVGOMG, currentColor)',
  'art-motion': '.webp (< 250 KB, Squoosh) or Lottie .json (< 100 KB)',
  '2d-3d': '.glb (< 5 MB, glTF Report, Box3 auto-center)',
  audio: '.mp3 (< 50 KB SFX / < 2 MB loop; no .ogg)',
  'data-launch': 'Minify bundle, optimize icons & store screenshots',
};
