# APP BUILDER — MASTER ENGINEERING SPECIFICATION (GOOGLE AI STUDIO BUILD MODE)

**SYSTEM DIRECTIVE:** You are building **App Builder**, a 100% free ($0 operational cost), offline-first **Web + Android (Capacitor 8)** application. It is a tactile, 3D isometric visual app-planning workbench and commercial-free resource compiler.

## 0. NON-NEGOTIABLE SYSTEM CONSTRAINTS
1. **100% CLIENT-SIDE STATIC SPA ($0 FOREVER):** Build a pure static Vite + React + TypeScript SPA. **Do NOT** create a Node.js backend server. **Do NOT** install `@google/genai`, OpenAI, or any paid API SDK. **Do NOT** reference `GEMINI_API_KEY`.
2. **NO CODE PREVIEWER / EMULATOR:** App Builder does **NOT** execute, compile, or preview user-generated app code. It visualizes app architecture as interactive 3D Buildings, aggregates commercial-free resource links via federated multi-site search, manages notes and bookmarks, enforces commercial license verification, and exports offline PDF/Markdown/JSON deliverables.
3. **OFFLINE-FIRST:** All core workflows—creating/editing 3D Buildings, toggling component completion, browsing the built-in Resource Atlas, managing notes and bookmarks, running the License Gate checklist, and exporting PDF/Markdown/JSON files—MUST work with zero internet connection. Only live federated search, external link redirects, and optional Firebase cloud sync require connectivity.
4. **CONCISE, PLAIN-ENGLISH UI COPY:** Every visible label, button, tab, and badge MUST be crisp and scannable (2–4 words max per label; 1 short sentence max for hints). Zero verbose paragraphs in the UI.
5. **COMMERCIAL-SAFE LICENSE ENFORCEMENT:** Never display or recommend Non-Commercial (`NC`), No-Derivatives (`ND`), `Editorial`, or `Personal Use Only` assets.

---

## 1. LOCKED TECH STACK & DEPENDENCY GUARDRAILS

| Layer | Exact Package / Tech | License | Critical Guardrails |
| :--- | :--- | :--- | :--- |
| **Core** | React 19 + TypeScript + Vite | MIT | Static SPA build (`vite build` → `dist/`) |
| **3D Engine** | `three`, `@react-three/fiber@^9`, `@react-three/drei@^10` | MIT | Pin R3F v9 + Drei v10 for React 19 compatibility. If bundler hits peer-dep conflict, fall back cleanly to vanilla `three` inside a `useEffect` `<canvas>` ref. |
| **Styling & Motion** | Tailwind CSS + `framer-motion` | MIT | Honor `prefers-reduced-motion`; min `44×44px` touch targets (Material Design 3 / Apple HIG). |
| **Icons** | `lucide-react` | ISC | Use `currentColor`; zero attribution required. |
| **State & Offline DB** | `zustand` + `dexie` (IndexedDB) + `zod` | MIT / Apache-2.0 | Instant offline persistence for buildings, bookmarks, notes, and cached API catalogs. |
| **Offline PDF Export** | `jspdf` + `jspdf-autotable` | MIT | **BANNED: `window.print()`** (silent no-op on Android WebView). Always generate binary PDF Blobs client-side. |
| **Optional Cloud Sync** | `firebase` (`firebase/auth`, `firebase/firestore`) | Apache-2.0 | $0 Spark Plan only. Email & Password auth ONLY (no SMS/Phone auth; no `signInWithPopup`). Graceful 100% local fallback if env keys are blank. |
| **Android (Capacitor 8)** | `@capacitor/core`, `@capacitor/android`, `@capacitor/haptics`, `@capacitor/browser`, `@capacitor/filesystem`, `@capacitor/share` | MIT | Guard all Capacitor plugin calls with `Capacitor.isNativePlatform()` so Web runs identically with zero crashes. |
| **Audio Feedback** | Web Audio API (procedural synth) | Web Std | Synthesize tactile clicks & completion chimes in code. Never use `.ogg` (breaks Safari/iOS). Unlock `AudioContext` on first user pointerdown/tap. |

---

## 2. 3D VISUAL ARCHITECTURE: "BUILDING SPACE" & 2-LEVEL LOD

### 2.1 Visual Aesthetic (Stylized Warm Isometric Diorama)
- **Look & Feel:** Warm, tactile miniature architectural diorama (Monument Valley / Kenney-style aesthetic).
- **Lighting:** Soft 3-point rig: warm directional key light with soft PCF shadows + cool sky/ground `hemisphereLight` + subtle rim light.
- **Studio Backdrop:** Matte architectural drafting table grid (`#F4F1EA` warm paper light mode / `#161920` dark drafting studio toggle).
- **Mobile & Web Performance Guardrails:**
  - `<Canvas dpr={[1, 2]} frameloop="demand" shadows>` — call `invalidate()` on camera drag, hover, selection, and animations so battery and GPU stay cool.
  - Low-FOV isometric-feel `PerspectiveCamera` (`fov: 32`) with damped `OrbitControls` (pan, rotate, pinch-zoom, constrained polar angle so camera never clips under the ground plane).

### 2.2 Strict 2-Level LOD (Zero-Clutter Rule)
All project "mess" (component lists, notes, resource links, checklists) is strictly contained *inside* each Building.

1. **Level 1 — Building Space Overview (Default Home):**
   - Displays all user app projects as miniature 3D Buildings arranged on a clean isometric campus grid (`gridPosition: [x, z]`).
   - Users freely drag/pan/orbit and pinch-zoom across their Building Space to view their growing city of apps.
   - **Touch vs. Drag Disambiguation:** Track pointerdown coordinates. Pointer movement `>= 8px` = camera drag/orbit. Pointer movement `< 8px` on pointerup = tap on Building.
   - **Strict Anti-Clutter:** Zero component lists, zero notes, and zero resource cards are visible here. Each Building shows ONLY its 3D procedural form (ghosted silhouettes vs. solid filled tiers) plus a minimal floating pill on hover/focus (`App Name` + thin completion progress bar).
   - **Action:** Tapping any Building smoothly animates the camera into **Level 2 — Expanded Building Focus**.

2. **Level 2 — Expanded Building Focus (Single Project):**
   - Smoothly zooms camera onto the selected Building, dims neighboring Buildings (`opacity: 0.18`, non-interactive), and opens the clean slide-up/side Inspector Drawer.
   - Displays an **`← Building Space`** pill in the top-left to collapse everything cleanly back into the Building and return to Level 1.
   - Includes an **`Explode Floors`** toggle that vertically separates all floors by `+0.55` units so users can tap any individual 3D module without occlusion.

### 2.3 Procedural 3D Architectural Modules & Silhouette-to-Solid Mechanic
Every `BuildingModule` renders a distinct procedural 3D architectural piece stacked vertically by `floorIndex`:
- `foundation`: Wide beveled concrete/stone plinth with recessed grid lines.
- `glass-floor`: Architectural floor slab with recessed translucent window bays and corner columns.
- `studio-room`: Warm paneled creative block with skylight frame and side awning.
- `data-tower`: Cylinder/octagonal server core with subtle horizontal ring bands.
- `spire`: Tapered communications antenna / API relay mast with glowing beacon tip.
- `rooftop`: Crowned launch pad / helipad terrace with corner beacons.

**Drop-In `.glb` Override Slot:** Every `BuildingModule` supports an optional `customModelUrl?: string`. When present, load via `useGLTF`, auto-center using `THREE.Box3`, and normalize scale to fit the floor footprint; otherwise render the procedural module.

**Two Visual States per Module:**
- **Incomplete (Silhouette):** Translucent blueprint wireframe block (`opacity: 0.22`, dashed/crisp edge lines via `<Edges />`, gentle highlight pulse when tapped).
- **Completed (Solid):** Opaque, warm stylized PBR material color-coded by category tier. Transitioning `Incomplete → Completed` triggers:
  1. Spring scale-pop & drop-in animation.
  2. 12-particle geometric spark burst around the floor.
  3. Procedural Web Audio chime + Capacitor light haptic pulse (`Haptics.impact({ style: ImpactStyle.Light })`).

**Tactile Module Interactions (Inside Expanded Building Focus):**
- **Tap (`< 8px` drift):** Opens/focuses that module in the Component Inspector Drawer.
- **Press & Hold (`500ms`):** Opens a Radial Quick-Action Menu (`Mark Done`, `Add Note`, `Find Assets`, `Duplicate`, `Delete`).
- **Drag-to-Reorder:** Users can drag floors up/down in the Inspector list to rearrange the 3D tower live.
- **3D Note Indicator:** Any floor with 1+ attached notes displays a tiny floating stylized sticky-note badge on its facade.

### 2.4 Dynamic Building Templates by App Genre
The `+ New Building` modal collects: **App Name**, **Core Concept** (1–2 lines), **Target Platform** (`Web` / `Android` / `Both`), and **App Genre**. Each genre spawns a tailored building (users can freely add, duplicate, or remove any floor):

| Genre | Starting Procedural Floors (Bottom → Top) |
| :--- | :--- |
| **2D / 3D Game** | Core Loop & Rules (`foundation`), UI & HUD (`glass-floor`), Typography (`glass-floor`), 2D/3D Art & Models (`studio-room`), PBR & Textures (`studio-room`), VFX & Motion (`studio-room`), Music & SFX (`studio-room`), Save & Backend (`data-tower`), Store Launch Kit (`rooftop`) |
| **Utility / Productivity** | Core Flow & Wireframes (`foundation`), Theme & Palette (`glass-floor`), Typography (`glass-floor`), UI Icons (`glass-floor`), Illustrations (`studio-room`), Offline/Cloud Storage (`data-tower`), Accessibility Audit (`spire`), PWA/Store Launch (`rooftop`) |
| **Social / Community** | User Flows (`foundation`), Theme & UI Kit (`glass-floor`), Typography (`glass-floor`), Icons & Avatars (`glass-floor`), Media & Stock (`studio-room`), Auth & Database (`data-tower`), Live APIs (`spire`), Launch & Legal (`rooftop`) |
| **E-Commerce / Catalog** | Wireframes & Cart Flow (`foundation`), Theme & Contrast (`glass-floor`), Typography (`glass-floor`), Product Icons (`glass-floor`), Stock Media (`studio-room`), Data & APIs (`data-tower`), Hosting & Backend (`spire`), Store Mockups (`rooftop`) |
| **Creative / Media Tool** | Canvas & Controls Flow (`foundation`), Theme & Glass UI (`glass-floor`), Typography (`glass-floor`), Tool Icons (`glass-floor`), Motion & Shaders (`studio-room`), Audio Feedback (`studio-room`), Local Storage (`data-tower`), Packaging & Launch (`rooftop`) |
| **Custom Blank** | Core Concept (`foundation`) + prominent `+ Add Floor` button. |

---

## 3. FEDERATED MULTI-SITE SEARCH ENGINE ($0, KEYLESS, LICENSE-FILTERED)

Each of the 8 digital asset categories has **ONE unified search bar** combining **3 layers** in a single view:
1. **Live Keyless API Results** (fired **ONLY on explicit Submit / Enter** — never search-as-you-type — with 30-minute in-memory/IndexedDB result caching).
2. **Instant Offline Atlas Search** (client-side fuzzy search across `src/data/resourceAtlas.ts` — works 100% offline).
3. **Pre-Filled Deep-Link Redirect Chips** (one-tap external buttons for top commercial-free sites without public CORS APIs, passing `{q}` directly into their search URLs).

### 3.1 Color-Coded License Filter Toggles (Mandatory on Every Search Bar)
Display two independent toggle pills (both ON by default):
- 🟢 **`No Credit Needed`** (`#16A34A`): `CC0`, `MIT`, `ISC`, `SIL OFL`, `Apache-2.0`, `Royalty-Free Commercial`, `Owned Tool Output`.
- 🟡 **`Credit Needed`** (`#D97706`): `CC-BY 3.0`, `CC-BY 4.0`, `Free-Tier Attribution`.
- **HARD BLOCK (Auto-Excluded):** Never return or render `CC-BY-NC`, `CC-BY-ND`, `CC-BY-NC-SA`, `Editorial`, or `Personal Use Only` results.

### 3.2 Exact Live Free API Contracts & Guardrails

| Category | Live Keyless API Contract (Online) | Deep-Link Redirect Chips (`{q}`) |
| :--- | :--- | :--- |
| **1. Blueprint & UX** | *(Offline Atlas Search)* | Penpot, Excalidraw, Mermaid Live, Component Gallery, Laws of UX, Checklist Design |
| **2. Themes & Colors** | *(Offline Atlas Search)* | tweakcn, Uiverse (`uiverse.io/elements?search={q}`), Realtime Colors, Radix Colors, Lospec, Coolors |
| **3. Fonts & Type** | **Fontsource API:** `GET https://api.fontsource.org/v1/fonts` — **Fetch ONCE**, cache full JSON array in IndexedDB (7-day TTL), filter locally by `{q}` for instant offline search. (All SIL OFL / Apache-2.0 → 🟢). | Google Fonts (`fonts.google.com/?query={q}`), Fontshare, UNCUT.wtf, Velvetyne, Font Squirrel |
| **4. Icons & Vectors** | **Iconify API:** `GET https://api.iconify.design/search?query={q}&limit=48&prefixes={whitelist}`<br>**STRICT WHITELIST:** When 🟢 ON: `lucide,ph,tabler,heroicons,iconoir,feather,ri,material-symbols`. Append `,game-icons` ONLY when 🟡 ON. | Lucide (`lucide.dev/icons/?search={q}`), Phosphor, Tabler, SVG Repo (`svgrepo.com/vectors/{q}/`), Game-icons.net |
| **5. Art, Stock & Motion** | **Openverse Images API:** `GET https://api.openverse.org/v1/images/?q={q}&license_type=commercial&page_size=20`<br>**CRITICAL:** Cap `page_size=20` (anonymous limit). Map `cc0`/`pdm` → 🟢; `by` → 🟡; drop `by-sa`/`nc`/`nd`. Show `"Powered by Openverse"` in footer + always link `license_url`. | unDraw, ManyPixels, Open Peeps, 3D Icons, Unsplash (`unsplash.com/s/photos/{q}`), LottieFiles, IconKing |
| **6. 2D, 3D & PBR** | **1) Poly Haven:** `GET https://api.polyhaven.com/assets` (cache locally, filter by `{q}`, 100% CC0 → 🟢). **NEVER set `User-Agent` in browser `fetch()`** (forbidden header); use `referrerPolicy: 'origin'` and display `"Powered by Poly Haven"` in footer.<br>**2) ambientCG v3:** `GET https://ambientcg.com/api/v3/assets?q={q}&limit=20` (100% CC0 → 🟢; silent fallback to deep-link if CORS blocks on Web).<br>**3) Icosa Gallery:** `GET https://api.icosa.gallery/v1/assets?keywords={q}` (CC-BY → 🟡).<br>**4) Sketchfab Public v3:** `GET https://api.sketchfab.com/v3/search?type=models&q={q}&downloadable=true` — filter client-side strictly on `license.slug === 'cc0'` (🟢) or `'by'` (🟡); drop all other licenses; open `viewerUrl` externally. | Kenney.nl (`kenney.nl/assets?q={q}`), KayKit, Quaternius, Poly Pizza (`poly.pizza/search/{q}`), ambientCG (`ambientcg.com/list?q={q}`), itch.io CC0 |
| **7. Music & SFX** | **Openverse Audio API:** `GET https://api.openverse.org/v1/audio/?q={q}&license_type=commercial&page_size=20`<br>**CRITICAL:** Cap `page_size=20`, explicit submit only, show `"Powered by Openverse"` in footer + link `license_url`. | Kenney Audio, Freesound CC0 (`freesound.org/search/?q={q}&f=license:%22Creative+Commons+0%22`), Pixabay SFX, FreePD, jsfxr, BeepBox |
| **8. APIs, Prep & Launch** | *(Offline Atlas Search)* | Free APIs List, Public APIs, Squoosh, SVGOMG, Cloudflare Pages, Firebase, RealFaviconGen, AppMockUp |

### 3.3 Result Card Actions
Every result card displays: Preview/Icon, Title, Source Name, **Color-Coded License Badge (🟢/🟡)**, and 3 tactile actions:
1. **`Open`** — Redirects to external download page (`window.open(url, '_blank', 'noopener')` on Web; `Browser.open({ url })` on Capacitor Android).
2. **`Bookmark`** — Saves to user's Global Bookmarks library.
3. **`Attach`** — Links directly to the active Building module + auto-populates its License Gate record and `CC-BY` attribution snippet if 🟡.

---

## 4. UBIQUITOUS POLYMORPHIC NOTE-TAKING SYSTEM

Users can drop a note anywhere, for any reason:
- **Unified `Note` Table:** `scope: 'global' | 'building' | 'module' | 'bookmark'`, `targetId?: string`, `title`, `content`, `colorTag`, `pinned`, `updatedAt`.
- **Entry Points:**
  1. Persistent floating **`+ Note`** quick-capture button accessible from any screen.
  2. Inline **Notes** tab inside every Expanded Building, every Floor/Module Inspector, and every Saved Bookmark.
  3. Global **All Notes** drawer with instant search, scope filter pills, and pin-to-top.

---

## 5. DUAL OFFLINE EXPORT ENGINE (PDF + MARKDOWN + JSON)

All exports run 100% offline using **`jsPDF` + `jspdf-autotable`** (never `window.print()`). On Web, trigger a Blob `<a download>`. On Capacitor Android, write base64 to `Directory.Cache` via `@capacitor/filesystem` and open the native share sheet via `@capacitor/share`.

### 5.1 Export 1: "Export Complete App Blueprint with Resource Links" (`.pdf` & `.md`)
- **Header:** App Name, Genre, Target Platform, Core Concept, Export Date.
- **Architecture Tree:** Complete floor-by-floor breakdown (every module, status, sub-checklist).
- **Resource Directory:** Every attached/saved resource grouped by floor with clickable URL, Source, License Name, and Color-Coded Status (`No Credit` / `Credit Req.`).
- **Auto-Compiled `_LICENSES` & Credits Table:** Lists every 🟡 `CC-BY` / attribution-required asset with its exact credit string and `licenseUrl` ready to paste into the user's app Credits screen.
- **License Gate Summary:** Shows verification pass count (`Verified X / Y`).
- **Attached Notes:** All building, module, and resource notes.

### 5.2 Export 2: "Export App Roadmap with Resource Links" (`.pdf` & `.md`)
- **Progress Header:** Completion ratio (`X / Y Parts Done`), visual percentage bar, and platform target.
- **Section A — Completed & Saved:** Every solid (finished) 3D module, all resources/links the user saved, bookmarked, or downloaded for it, license verification badges, and completed notes.
- **Section B — Remaining To-Do:** Every silhouetted (incomplete) 3D module, unchecked sub-tasks, and direct clickable links to the recommended free resource sites from the offline Atlas needed to finish each remaining part.
- **Section C — Open Next-Step Notes:** Pinned or unresolved notes tied to incomplete floors.

### 5.3 Export 3: Workspace Backup (`.json`)
One-tap **Export Backup (`.json`)** and **Import Backup (`.json`)** with Zod schema validation so users can transfer or restore all Buildings, Bookmarks, and Notes completely offline.

---

## 6. OPTIONAL USER ACCOUNT & CLOUD SYNC ($0 FIREBASE SPARK PLAN)

- **Zero Login Wall:** App launches straight into Building Space in **Local Offline Mode** (`IndexedDB`).
- **Optional Sign-In Drawer:**
  - **Email & Password Auth ONLY** (avoids SMS/Phone billing and avoids `signInWithPopup` breakage inside Capacitor Android WebView).
  - **Firestore Single-Document Packing (Saves 90%+ Spark Reads):**
    - Store each Building + its `modules[]` + its scoped `notes[]` in **1 single document**: `users/{uid}/buildings/{buildingId}` (well under 1 MiB).
    - Store all `bookmarks[]` and `globalNotes[]` in **1 single document**: `users/{uid}/workspace/library`.
  - **Modern Offline Cache Init:** Use modular `initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })` (never deprecated `enableIndexedDbPersistence()`).
  - **Zero-Config Fallback:** If `VITE_FIREBASE_API_KEY` is missing/blank, disable cloud calls silently and show a clean `"Local Only"` pill so AI Studio Preview never crashes.

---

## 7. MANDATORY COMMERCIAL-FREE LICENSE GATE CHECKLIST

Every resource attached to a Building module includes a 5-point **Pre-Implementation License Gate** (must be checked to earn the `✓ Commercial-Safe` badge):
1. **Commercial License Verified:** Confirmed `CC0`, `MIT`, `ISC`, `SIL OFL`, `Apache 2.0`, `Royalty-Free Commercial`, or `CC-BY 3.0/4.0` (zero `NC`, `ND`, `Editorial`, or `Personal Use Only`).
2. **Attribution Logged (if 🟡):** Exact author + source credit string saved into `_LICENSES` Credits table.
3. **No Standalone Pack Resale:** Asset will be embedded inside the compiled app, never resold raw.
4. **License Proof Recorded:** Source URL or license badge URL saved in `_LICENSES`.
5. **Format & Size Optimized:**
   - Icons: `.svg` (`< 10 KB`, SVGOMG, `currentColor`)
   - Fonts: `.woff2` (`< 150 KB`, self-hosted `/public/assets/fonts/`)
   - Images: `.webp` (`< 250 KB`, Squoosh, zero inline Base64)
   - Motion: `.json` (`< 100 KB`, honors `prefers-reduced-motion`)
   - 3D Models: `.glb` (`< 5 MB`, glTF Report, `Box3` auto-center)
   - Audio: `.mp3` (`< 50 KB` SFX / `< 2 MB` loop; **no `.ogg`**)

---

## 8. BUILT-IN OFFLINE RESOURCE ATLAS (`src/data/resourceAtlas.ts`)

Seed `resourceAtlas.ts` with these verified commercial-safe tools & libraries (strictly excluding Non-Commercial-only tools: `Shadertoy` default, `BBC Sound Effects`, `Open-Meteo` free tier, `Vercel Hobby`, `DaFont` Personal-Use, `FreePBR` free tier, and `Mixkit Music` for games):

- **Blueprint & UX (`blueprint`):** Penpot (🟢 MPL-2.0), Excalidraw (🟢 MIT), Google Stitch (🟢 Free specs), draw.io (🟢 Apache 2.0), tldraw (🟢 Own sketches), Mermaid Live (🟢 MIT), The Component Gallery (🟢 Patterns), Name That UI (🟢 Glossary), Laws of UX (🟢 Principles), Checklist Design (🟢 Checklists), Material Design 3 (🟢 Apache 2.0), W3C WAI-ARIA (🟢 Open Std), The A11Y Project (🟢 MIT).
- **Themes & Colors (`theme`):** tweakcn (🟢 MIT), Uiverse (🟢 MIT), Realtime Colors (🟢 Unrestricted), Radix Colors (🟢 MIT), CSS Gradient (🟢 Unrestricted), Glass UI Generator (🟢 Unrestricted), Lospec Palette List (🟢 Unrestricted), Coolors (🟢 Unrestricted), Color Hunt (🟢 Unrestricted), WebAIM Contrast Checker (🟢 Utility), Huemint (🟢 Unrestricted), Adobe Color (🟢 Unrestricted).
- **Fonts (`fonts`):** Google Fonts (🟢 OFL/Apache), Fontshare (🟢 ITF Commercial), UNCUT.wtf (🟢 OFL), Velvetyne (🟢 OFL 1.1), Font Squirrel (🟢 Commercial curated), SwapMyFont (🟢 OFL), Open Foundry (🟢 OFL/MIT), Fontjoy (🟢 OFL), Typescale (🟢 Unrestricted).
- **Icons (`icons`):** Lucide (🟢 ISC), Phosphor Icons (🟢 MIT), Tabler Icons (🟢 MIT), Material Symbols (🟢 Apache 2.0), Heroicons (🟢 MIT), Iconoir (🟢 MIT), Feather Icons (🟢 MIT), Remix Icon (🟢 Apache 2.0), css.gg (🟢 MIT), Game-icons.net (🟡 CC-BY 3.0), Iconify (🟢/🟡 Whitelisted), SVG Repo (🟢/🟡 Filter CC0/MIT).
- **Art, Stock & Motion (`art-motion`):** unDraw (🟢 Custom Commercial), ManyPixels (🟢 Custom Commercial), Open Peeps (🟢 CC0), Humaaans (🟢 CC0), Open Doodles (🟢 CC0), Lukasz Adam (🟢 MIT), 3D Icons (🟢 CC0), Shapefest (🟢 Custom Commercial), Rawpixel Public Domain (🟢 CC0 section), Unsplash & Pexels (🟢 Commercial), Storyset (🟡 Credit Req.), IconKing (🟢 Commercial Lottie), LottieFiles (🟢/🟡 Check Lottie Simple), Rive (🟢 Own / 🟡 Community CC-BY), Haikei (🟢 No Credit), Kenney Particle Pack (🟢 CC0), Animista & Easings.net (🟢 Unrestricted).
- **2D, 3D & PBR (`2d-3d`):** Kenney.nl (🟢 CC0), KayKit (🟢 CC0), Quaternius (🟢 CC0 / QAL Commercial), Poly Pizza (🟢 CC0 / 🟡 CC-BY), Sketchfab (🟢 CC0 / 🟡 CC-BY filter), Icosa Gallery (🟡 CC-BY), Smithsonian 3D (🟢 CC0), Poly Haven (🟢 CC0), ambientCG (🟢 CC0), LotPixel & Texture.ninja (🟢 CC0 / Royalty-Free), cgbookcase (🟢 CC0), Mixamo (🟢 Adobe Royalty-Free), Cinevva Auto Rigger (🟢 CC0), Blender & Blockbench (🟢 Own exports), Novaboard & Pixelorama (🟢 Own exports), Tiled & LDtk (🟢 Own maps), glTF Report (🟢 Utility).
- **Music & SFX (`audio`):** Kenney Audio (🟢 CC0), FreePD (🟢 CC0), Pixabay Music & SFX (🟢 Royalty-Free Commercial), Mixkit SFX (🟢 Commercial), Sonniss GDC Bundles (🟢 Royalty-Free Commercial), 99Sounds (🟢 Royalty-Free Commercial), Incompetech (🟡 CC-BY 4.0), Freesound CC0 (🟢 CC0 / 🟡 CC-BY), ZapSplat (🟡 Credit Req.), BeepBox & JummBox (🟢 MIT), jsfxr & ChipTone (🟢 Own SFX), Audacity & AudioMass (🟢 Editor), Openverse Audio (🟢 CC0 / 🟡 CC-BY).
- **APIs, Prep & Launch (`data-launch`):** Free APIs List (🟢/🟡 Check per API), REST Countries (🟢 MPL-2.0), DummyJSON (🟢 MIT dev), Squoosh (🟢 Apache 2.0), SVGOMG (🟢 MIT), Google Webfonts Helper (🟢 OFL), Cloudflare Pages (🟢 $0 Commercial), Firebase Spark (🟢 $0 Commercial), Supabase (🟢 $0 Commercial), RealFaviconGenerator (🟢 Own icons), Maskable.app & PWABuilder (🟢 MIT), AppMockUp Studio (🟢 No watermark), Shots.so & MockUPhone (🟢 Commercial).

---

## 9. LOCKED TYPESCRIPT DATA SCHEMA (`src/types/schema.ts`)

```ts
export type LicenseTier = 'no-credit' | 'credit-req';
export type ResourceCategory =
  | 'blueprint' | 'theme' | 'fonts' | 'icons' | 'art-motion' | '2d-3d' | 'audio' | 'data-launch';

export interface AssetChecklist {
  licenseVerified: boolean;
  attributionLogged: boolean;
  noRawResale: boolean;
  proofSaved: boolean;
  formatOptimized: boolean;
}

export interface SavedBookmark {
  id: string;
  title: string;
  url: string;
  source: string;
  category: ResourceCategory;
  licenseTier: LicenseTier;
  licenseName: string;
  licenseUrl?: string;
  attributionText?: string;
  thumbnailUrl?: string;
  checklist: AssetChecklist;
  savedAt: number;
}

export interface Note {
  id: string;
  scope: 'global' | 'building' | 'module' | 'bookmark';
  targetId?: string;
  title: string;
  content: string;
  colorTag: 'amber' | 'sky' | 'emerald' | 'rose';
  pinned: boolean;
  updatedAt: number;
}

export interface BuildingModule {
  id: string;
  name: string;
  category: ResourceCategory;
  floorIndex: number;
  completed: boolean;
  architectureStyle: 'foundation' | 'glass-floor' | 'studio-room' | 'data-tower' | 'spire' | 'rooftop';
  customModelUrl?: string;
  attachedBookmarkIds: string[];
  tasks: { id: string; label: string; done: boolean }[];
}

export interface ProjectBuilding {
  id: string;
  name: string;
  concept: string;
  genre: 'game' | 'utility' | 'social' | 'ecommerce' | 'creative' | 'custom';
  platform: 'web' | 'android' | 'both';
  gridPosition: [number, number];
  accentColor: string;
  modules: BuildingModule[];
  createdAt: number;
  updatedAt: number;
}
```

---

## 10. CAPACITOR 8 ANDROID & SAFE-AREA READINESS
- Include `capacitor.config.ts` (`appId: 'com.appbuilder.studio'`, `appName: 'App Builder'`, `webDir: 'dist'`).
- Apply Android 16 edge-to-edge safe-area padding (`pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]`) on top bars and bottom docks.