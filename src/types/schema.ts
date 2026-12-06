import { z } from 'zod';

// ============================================================================
// SECTION 9: LOCKED TYPESCRIPT DATA SCHEMA & ZOD VALIDATORS
// ============================================================================

export type LicenseTier = 'no-credit' | 'credit-req';

export type ResourceCategory =
  | 'blueprint'
  | 'theme'
  | 'fonts'
  | 'icons'
  | 'art-motion'
  | '2d-3d'
  | 'audio'
  | 'data-launch';

export type NoteScope = 'global' | 'building' | 'module' | 'bookmark';
export type NoteColorTag = 'amber' | 'sky' | 'emerald' | 'rose';
export type ArchitectureStyle =
  | 'foundation'
  | 'glass-floor'
  | 'studio-room'
  | 'data-tower'
  | 'spire'
  | 'rooftop';
export type BuildingGenre =
  | 'game'
  | 'utility'
  | 'social'
  | 'ecommerce'
  | 'creative'
  | 'custom';
export type TargetPlatform = 'web' | 'android' | 'both';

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
  scope: NoteScope;
  targetId?: string;
  title: string;
  content: string;
  colorTag: NoteColorTag;
  pinned: boolean;
  updatedAt: number;
}

export interface BuildingTask {
  id: string;
  label: string;
  done: boolean;
}

export interface BuildingModule {
  id: string;
  name: string;
  category: ResourceCategory;
  floorIndex: number;
  completed: boolean;
  architectureStyle: ArchitectureStyle;
  customModelUrl?: string;
  attachedBookmarkIds: string[];
  tasks: BuildingTask[];
}

export interface ProjectBuilding {
  id: string;
  name: string;
  concept: string;
  genre: BuildingGenre;
  platform: TargetPlatform;
  gridPosition: [number, number];
  accentColor: string;
  modules: BuildingModule[];
  createdAt: number;
  updatedAt: number;
}

// ============================================================================
// COMMERCIAL-SAFE LICENSE ENFORCEMENT GUARD (SECTION 0 & 3.1)
// ============================================================================

const PROHIBITED_LICENSE_PATTERNS: RegExp[] = [
  /\bnc\b/i,
  /\bnd\b/i,
  /non[- ]?commercial/i,
  /no[- ]?derivatives/i,
  /editorial/i,
  /personal use only/i,
  /cc-by-nc/i,
  /cc-by-nd/i,
];

export function isCommercialSafeLicense(licenseName: string): boolean {
  const normalized = licenseName.trim();
  if (!normalized) return false;
  return !PROHIBITED_LICENSE_PATTERNS.some((pattern) => pattern.test(normalized));
}

// ============================================================================
// ZOD VALIDATORS (SECTION 9)
// ============================================================================

export const LicenseTierSchema = z.enum(['no-credit', 'credit-req']);

export const ResourceCategorySchema = z.enum([
  'blueprint',
  'theme',
  'fonts',
  'icons',
  'art-motion',
  '2d-3d',
  'audio',
  'data-launch',
]);

export const NoteScopeSchema = z.enum(['global', 'building', 'module', 'bookmark']);
export const NoteColorTagSchema = z.enum(['amber', 'sky', 'emerald', 'rose']);
export const ArchitectureStyleSchema = z.enum([
  'foundation',
  'glass-floor',
  'studio-room',
  'data-tower',
  'spire',
  'rooftop',
]);
export const BuildingGenreSchema = z.enum([
  'game',
  'utility',
  'social',
  'ecommerce',
  'creative',
  'custom',
]);
export const TargetPlatformSchema = z.enum(['web', 'android', 'both']);

export const AssetChecklistSchema: z.ZodType<AssetChecklist> = z.object({
  licenseVerified: z.boolean(),
  attributionLogged: z.boolean(),
  noRawResale: z.boolean(),
  proofSaved: z.boolean(),
  formatOptimized: z.boolean(),
});

export const SavedBookmarkSchema: z.ZodType<SavedBookmark> = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(160),
  url: z.string().url(),
  source: z.string().min(1).max(100),
  category: ResourceCategorySchema,
  licenseTier: LicenseTierSchema,
  licenseName: z
    .string()
    .min(1)
    .max(100)
    .refine(isCommercialSafeLicense, {
      message: 'Non-commercial, No-Derivatives, Editorial, or Personal Use licenses are blocked.',
    }),
  licenseUrl: z.string().url().optional(),
  attributionText: z.string().max(300).optional(),
  thumbnailUrl: z.string().url().optional(),
  checklist: AssetChecklistSchema,
  savedAt: z.number().int().nonnegative(),
});

export const NoteSchema: z.ZodType<Note> = z.object({
  id: z.string().min(1),
  scope: NoteScopeSchema,
  targetId: z.string().min(1).optional(),
  title: z.string().min(1).max(120),
  content: z.string().max(5000),
  colorTag: NoteColorTagSchema,
  pinned: z.boolean(),
  updatedAt: z.number().int().nonnegative(),
});

export const BuildingTaskSchema: z.ZodType<BuildingTask> = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(120),
  done: z.boolean(),
});

export const BuildingModuleSchema: z.ZodType<BuildingModule> = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(100),
  category: ResourceCategorySchema,
  floorIndex: z.number().int().nonnegative(),
  completed: z.boolean(),
  architectureStyle: ArchitectureStyleSchema,
  customModelUrl: z.string().url().optional(),
  attachedBookmarkIds: z.array(z.string().min(1)),
  tasks: z.array(BuildingTaskSchema),
});

export const ProjectBuildingSchema: z.ZodType<ProjectBuilding> = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  concept: z.string().max(240),
  genre: BuildingGenreSchema,
  platform: TargetPlatformSchema,
  gridPosition: z.tuple([z.number().finite(), z.number().finite()]),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Accent color must be a 6-digit hex code'),
  modules: z.array(BuildingModuleSchema).min(1),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});

export const CreateBuildingInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter an app name.').max(60, 'Keep name under 60 characters.'),
  concept: z.string().trim().max(180, 'Keep concept concise (1–2 lines).'),
  genre: BuildingGenreSchema,
  platform: TargetPlatformSchema,
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

export type CreateBuildingInput = z.infer<typeof CreateBuildingInputSchema>;

// ============================================================================
// RESOURCE ATLAS & TEMPLATE TYPES
// ============================================================================

export interface AtlasResource {
  id: string;
  name: string;
  url: string;
  searchUrlTemplate?: string;
  category: ResourceCategory;
  licenseTier: LicenseTier;
  licenseName: string;
  licenseUrl: string;
  hint: string;
  tags: string[];
  mixedTierNote?: string;
}

export interface TemplateFloorSpec {
  name: string;
  category: ResourceCategory;
  architectureStyle: ArchitectureStyle;
  defaultTasks: string[];
}

export interface GenreTemplate {
  genre: BuildingGenre;
  label: string;
  shortLabel: string;
  hint: string;
  defaultAccent: string;
  floors: TemplateFloorSpec[];
}

export interface WorkspaceBackup {
  version: 1;
  exportedAt: number;
  buildings: ProjectBuilding[];
  bookmarks: SavedBookmark[];
  notes: Note[];
}

export const WorkspaceBackupSchema: z.ZodType<WorkspaceBackup> = z.object({
  version: z.literal(1),
  exportedAt: z.number().int().nonnegative(),
  buildings: z.array(ProjectBuildingSchema),
  bookmarks: z.array(SavedBookmarkSchema),
  notes: z.array(NoteSchema),
});

export function createDefaultChecklist(licenseTier: LicenseTier): AssetChecklist {
  return {
    licenseVerified: true,
    attributionLogged: licenseTier === 'no-credit',
    noRawResale: false,
    proofSaved: false,
    formatOptimized: false,
  };
}
