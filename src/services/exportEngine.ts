import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CATEGORY_META_MAP,
  GENRE_TEMPLATE_MAP,
  RESOURCE_ATLAS,
} from '../data/resourceAtlas';
import type {
  AtlasResource,
  BuildingModule,
  Note,
  ProjectBuilding,
  ResourceCategory,
  SavedBookmark,
} from '../types/schema';
import {
  calculateBuildingProgress,
  countChecklistVerified,
} from '../utils/buildingLogic';

export interface FloorResourceEntry {
  floorIndex: number;
  floorName: string;
  bookmark: SavedBookmark;
  verifiedCount: number;
  isCommercialSafe: boolean;
}

export interface CompiledBlueprintData {
  exportDate: string;
  building: ProjectBuilding;
  genreLabel: string;
  progress: ReturnType<typeof calculateBuildingProgress>;
  orderedFloors: BuildingModule[];
  floorResources: FloorResourceEntry[];
  uniqueAttachedBookmarks: SavedBookmark[];
  creditRequiredEntries: {
    title: string;
    source: string;
    licenseName: string;
    creditString: string;
    licenseUrl: string;
  }[];
  licenseGateSummary: {
    verifiedCount: number;
    totalCount: number;
    pendingCount: number;
  };
  attachedNotes: {
    note: Note;
    contextLabel: string;
  }[];
}

export interface CompiledRoadmapData {
  exportDate: string;
  building: ProjectBuilding;
  genreLabel: string;
  progress: ReturnType<typeof calculateBuildingProgress>;
  completedFloors: {
    module: BuildingModule;
    resources: {
      bookmark: SavedBookmark;
      verifiedCount: number;
      isCommercialSafe: boolean;
    }[];
    notes: Note[];
  }[];
  remainingFloors: {
    module: BuildingModule;
    uncheckedTasks: string[];
    recommendedAtlas: AtlasResource[];
    attachedResources: SavedBookmark[];
  }[];
  openNextStepNotes: {
    note: Note;
    contextLabel: string;
  }[];
}

export function slugifyFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'app-builder'
  );
}

export function formatIsoDate(timestamp = Date.now()): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

function getRecommendedAtlasForCategory(
  category: ResourceCategory,
  limit = 4,
): AtlasResource[] {
  const matches = RESOURCE_ATLAS.filter((r) => r.category === category);
  // Prioritize no-credit resources first, then credit-req
  const sorted = [
    ...matches.filter((r) => r.licenseTier === 'no-credit'),
    ...matches.filter((r) => r.licenseTier === 'credit-req'),
  ];
  return sorted.slice(0, limit);
}

function sortNotesForExport(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });
}

function escapeMdCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

/**
 * Compile Section 5.1 Complete App Blueprint data structure.
 */
export function compileBlueprintData(
  building: ProjectBuilding,
  allBookmarks: SavedBookmark[],
  allNotes: Note[],
  now = Date.now(),
): CompiledBlueprintData {
  const exportDate = formatIsoDate(now);
  const genreLabel = GENRE_TEMPLATE_MAP[building.genre]?.label ?? building.genre;
  const progress = calculateBuildingProgress(building);
  const orderedFloors = [...building.modules].sort(
    (a, b) => a.floorIndex - b.floorIndex,
  );
  const bookmarkMap = new Map(allBookmarks.map((bm) => [bm.id, bm]));

  const floorResources: FloorResourceEntry[] = [];
  const uniqueMap = new Map<string, SavedBookmark>();

  for (const mod of orderedFloors) {
    for (const bmId of mod.attachedBookmarkIds) {
      const bm = bookmarkMap.get(bmId);
      if (!bm) continue;
      const verifiedCount = countChecklistVerified(bm.checklist);
      floorResources.push({
        floorIndex: mod.floorIndex,
        floorName: mod.name,
        bookmark: bm,
        verifiedCount,
        isCommercialSafe: verifiedCount === 5,
      });
      if (!uniqueMap.has(bm.id)) {
        uniqueMap.set(bm.id, bm);
      }
    }
  }

  const uniqueAttachedBookmarks = [...uniqueMap.values()];

  const creditRequiredEntries = uniqueAttachedBookmarks
    .filter((bm) => bm.licenseTier === 'credit-req')
    .map((bm) => ({
      title: bm.title,
      source: bm.source,
      licenseName: bm.licenseName,
      creditString:
        bm.attributionText?.trim() ||
        `${bm.title} via ${bm.source} (${bm.licenseName})`,
      licenseUrl: bm.licenseUrl || bm.url,
    }));

  const verifiedCount = uniqueAttachedBookmarks.filter(
    (bm) => countChecklistVerified(bm.checklist) === 5,
  ).length;

  const moduleMap = new Map(orderedFloors.map((m) => [m.id, m]));
  const relevantNotes = sortNotesForExport(
    allNotes.filter((n) => {
      if (n.scope === 'building' && n.targetId === building.id) return true;
      if (n.scope === 'module' && n.targetId && moduleMap.has(n.targetId)) {
        return true;
      }
      if (n.scope === 'bookmark' && n.targetId && uniqueMap.has(n.targetId)) {
        return true;
      }
      return false;
    }),
  );

  const attachedNotes = relevantNotes.map((note) => {
    if (note.scope === 'building') {
      return { note, contextLabel: `Building: ${building.name}` };
    }
    if (note.scope === 'module' && note.targetId) {
      const mod = moduleMap.get(note.targetId);
      return {
        note,
        contextLabel: mod
          ? `F${mod.floorIndex + 1} ${mod.name}`
          : 'Floor Note',
      };
    }
    if (note.scope === 'bookmark' && note.targetId) {
      const bm = uniqueMap.get(note.targetId);
      return {
        note,
        contextLabel: bm ? `Resource: ${bm.title}` : 'Bookmark Note',
      };
    }
    return { note, contextLabel: 'Workspace' };
  });

  return {
    exportDate,
    building,
    genreLabel,
    progress,
    orderedFloors,
    floorResources,
    uniqueAttachedBookmarks,
    creditRequiredEntries,
    licenseGateSummary: {
      verifiedCount,
      totalCount: uniqueAttachedBookmarks.length,
      pendingCount: uniqueAttachedBookmarks.length - verifiedCount,
    },
    attachedNotes,
  };
}

/**
 * Compile Section 5.2 App Roadmap (Completed & Saved vs. Remaining To-Do) data structure.
 */
export function compileRoadmapData(
  building: ProjectBuilding,
  allBookmarks: SavedBookmark[],
  allNotes: Note[],
  now = Date.now(),
): CompiledRoadmapData {
  const exportDate = formatIsoDate(now);
  const genreLabel = GENRE_TEMPLATE_MAP[building.genre]?.label ?? building.genre;
  const progress = calculateBuildingProgress(building);
  const orderedFloors = [...building.modules].sort(
    (a, b) => a.floorIndex - b.floorIndex,
  );
  const bookmarkMap = new Map(allBookmarks.map((bm) => [bm.id, bm]));

  const completedFloors = orderedFloors
    .filter((m) => m.completed)
    .map((mod) => {
      const resources = mod.attachedBookmarkIds
        .map((id) => bookmarkMap.get(id))
        .filter((bm): bm is SavedBookmark => Boolean(bm))
        .map((bookmark) => {
          const verifiedCount = countChecklistVerified(bookmark.checklist);
          return {
            bookmark,
            verifiedCount,
            isCommercialSafe: verifiedCount === 5,
          };
        });
      const notes = sortNotesForExport(
        allNotes.filter((n) => n.scope === 'module' && n.targetId === mod.id),
      );
      return { module: mod, resources, notes };
    });

  const incompleteFloorIds = new Set<string>();
  const remainingFloors = orderedFloors
    .filter((m) => !m.completed)
    .map((mod) => {
      incompleteFloorIds.add(mod.id);
      const uncheckedTasks = mod.tasks
        .filter((t) => !t.done)
        .map((t) => t.label);
      const recommendedAtlas = getRecommendedAtlasForCategory(mod.category, 4);
      const attachedResources = mod.attachedBookmarkIds
        .map((id) => bookmarkMap.get(id))
        .filter((bm): bm is SavedBookmark => Boolean(bm));
      return {
        module: mod,
        uncheckedTasks,
        recommendedAtlas,
        attachedResources,
      };
    });

  const moduleMap = new Map(orderedFloors.map((m) => [m.id, m]));
  const nextStepNotesRaw = sortNotesForExport(
    allNotes.filter((n) => {
      if (n.scope === 'module' && n.targetId && incompleteFloorIds.has(n.targetId)) {
        return true;
      }
      if (n.scope === 'building' && n.targetId === building.id) {
        return true;
      }
      if (n.scope === 'global' && n.pinned) {
        return true;
      }
      return false;
    }),
  );

  const openNextStepNotes = nextStepNotesRaw.map((note) => {
    if (note.scope === 'module' && note.targetId) {
      const mod = moduleMap.get(note.targetId);
      return {
        note,
        contextLabel: mod
          ? `F${mod.floorIndex + 1} ${mod.name} (To-Do)`
          : 'Incomplete Floor',
      };
    }
    if (note.scope === 'building') {
      return { note, contextLabel: `Building: ${building.name}` };
    }
    return { note, contextLabel: 'Pinned Workspace Note' };
  });

  return {
    exportDate,
    building,
    genreLabel,
    progress,
    completedFloors,
    remainingFloors,
    openNextStepNotes,
  };
}

// ============================================================================
// MARKDOWN GENERATORS (.md)
// ============================================================================

export function generateBlueprintMarkdown(
  building: ProjectBuilding,
  allBookmarks: SavedBookmark[],
  allNotes: Note[],
  now = Date.now(),
): string {
  const data = compileBlueprintData(building, allBookmarks, allNotes, now);
  const lines: string[] = [];

  lines.push(`# ${data.building.name} — Complete App Blueprint`);
  lines.push('');
  lines.push(`- **Genre:** ${data.genreLabel}`);
  lines.push(`- **Target Platform:** ${data.building.platform.toUpperCase()}`);
  lines.push(`- **Core Concept:** ${data.building.concept || 'N/A'}`);
  lines.push(
    `- **Build Progress:** ${data.progress.completed} / ${data.progress.total} floors solid (${data.progress.percent}%)`,
  );
  lines.push(`- **Export Date:** ${data.exportDate}`);
  lines.push('');

  lines.push('## 1. Architecture Tree');
  lines.push('');
  for (const mod of data.orderedFloors) {
    const cat = CATEGORY_META_MAP[mod.category]?.label ?? mod.category;
    const status = mod.completed ? 'Solid (Completed)' : 'Silhouette (Planned)';
    lines.push(
      `### F${mod.floorIndex + 1}: ${mod.name} — ${status}`,
    );
    lines.push(`- **Category:** ${cat} | **Style:** \`${mod.architectureStyle}\``);
    if (mod.customModelUrl) {
      lines.push(`- **Custom 3D Model:** ${mod.customModelUrl}`);
    }
    if (mod.tasks.length > 0) {
      for (const task of mod.tasks) {
        lines.push(`- [${task.done ? 'x' : ' '}] ${task.label}`);
      }
    }
    lines.push('');
  }

  lines.push('## 2. Resource Directory');
  lines.push('');
  if (data.floorResources.length === 0) {
    lines.push('_No external resources attached to floors yet._');
  } else {
    lines.push('| Floor | Resource | Source | License | Status | Gate |');
    lines.push('| --- | --- | --- | --- | --- | --- |');
    for (const entry of data.floorResources) {
      const tierLabel =
        entry.bookmark.licenseTier === 'no-credit'
          ? 'No Credit'
          : 'Credit Req.';
      const gateLabel = entry.isCommercialSafe
        ? 'Commercial-Safe (5/5)'
        : `${entry.verifiedCount}/5 Gate`;
      lines.push(
        `| F${entry.floorIndex + 1} ${escapeMdCell(entry.floorName)} | [${escapeMdCell(entry.bookmark.title)}](${entry.bookmark.url}) | ${escapeMdCell(entry.bookmark.source)} | ${escapeMdCell(entry.bookmark.licenseName)} | ${tierLabel} | ${gateLabel} |`,
      );
    }
  }
  lines.push('');

  lines.push('## 3. _LICENSES & Credits Table');
  lines.push('');
  if (data.creditRequiredEntries.length === 0) {
    lines.push(
      '_All attached resources are No-Credit commercial-safe licenses (or none attached yet). No mandatory credits required._',
    );
  } else {
    lines.push('| Asset | Source | License | Required Credit String | License Proof |');
    lines.push('| --- | --- | --- | --- | --- |');
    for (const item of data.creditRequiredEntries) {
      lines.push(
        `| ${escapeMdCell(item.title)} | ${escapeMdCell(item.source)} | ${escapeMdCell(item.licenseName)} | ${escapeMdCell(item.creditString)} | [License](${item.licenseUrl}) |`,
      );
    }
  }
  lines.push('');

  lines.push('## 4. License Gate Summary');
  lines.push('');
  lines.push(
    `- **Commercial-Safe Verification:** Verified ${data.licenseGateSummary.verifiedCount} / ${data.licenseGateSummary.totalCount}`,
  );
  if (data.licenseGateSummary.pendingCount > 0) {
    lines.push(
      `- **Action Needed:** ${data.licenseGateSummary.pendingCount} attached resource(s) still need remaining 5-point gate checks before commercial release.`,
    );
  }
  lines.push('');

  lines.push('## 5. Attached Notes');
  lines.push('');
  if (data.attachedNotes.length === 0) {
    lines.push('_No building, floor, or resource notes attached._');
  } else {
    for (const { note, contextLabel } of data.attachedNotes) {
      const pinBadge = note.pinned ? ' [Pinned]' : '';
      lines.push(`### ${note.title}${pinBadge}`);
      lines.push(`_${contextLabel}_`);
      if (note.content) {
        lines.push('');
        lines.push(note.content);
      }
      lines.push('');
    }
  }

  return lines.join('\n').trim() + '\n';
}

export function generateRoadmapMarkdown(
  building: ProjectBuilding,
  allBookmarks: SavedBookmark[],
  allNotes: Note[],
  now = Date.now(),
): string {
  const data = compileRoadmapData(building, allBookmarks, allNotes, now);
  const lines: string[] = [];

  const filledBlocks = Math.round(data.progress.percent / 10);
  const progressBar = `[${'#'.repeat(filledBlocks)}${'-'.repeat(10 - filledBlocks)}] ${data.progress.percent}%`;

  lines.push(`# ${data.building.name} — App Roadmap & Resource Links`);
  lines.push('');
  lines.push(
    `- **Progress:** ${data.progress.completed} / ${data.progress.total} Parts Done ${progressBar}`,
  );
  lines.push(`- **Genre:** ${data.genreLabel} | **Target Platform:** ${data.building.platform.toUpperCase()}`);
  lines.push(`- **Export Date:** ${data.exportDate}`);
  lines.push('');

  lines.push('## Section A — Completed & Saved');
  lines.push('');
  if (data.completedFloors.length === 0) {
    lines.push('_No completed solid floors yet._');
    lines.push('');
  } else {
    for (const item of data.completedFloors) {
      const cat = CATEGORY_META_MAP[item.module.category]?.label ?? item.module.category;
      lines.push(`### [Solid] F${item.module.floorIndex + 1}: ${item.module.name} (${cat})`);
      if (item.resources.length > 0) {
        lines.push('**Saved Resources:**');
        for (const r of item.resources) {
          const badge = r.isCommercialSafe
            ? 'Commercial-Safe'
            : `${r.verifiedCount}/5 Gate`;
          const tier =
            r.bookmark.licenseTier === 'no-credit' ? 'No Credit' : 'Credit Req.';
          lines.push(
            `- [${r.bookmark.title}](${r.bookmark.url}) (${r.bookmark.source} · ${r.bookmark.licenseName} · ${tier} · ${badge})`,
          );
        }
      } else {
        lines.push('- _No external resources attached._');
      }
      if (item.notes.length > 0) {
        lines.push('**Completed Floor Notes:**');
        for (const n of item.notes) {
          lines.push(`- **${n.title}:** ${n.content || '(No body)'}`);
        }
      }
      lines.push('');
    }
  }

  lines.push('## Section B — Remaining To-Do');
  lines.push('');
  if (data.remainingFloors.length === 0) {
    lines.push('_Every floor in this building is complete!_');
    lines.push('');
  } else {
    for (const item of data.remainingFloors) {
      const cat = CATEGORY_META_MAP[item.module.category]?.label ?? item.module.category;
      lines.push(`### [Silhouette] F${item.module.floorIndex + 1}: ${item.module.name} (${cat})`);
      if (item.uncheckedTasks.length > 0) {
        lines.push('**Unchecked Sub-Tasks:**');
        for (const t of item.uncheckedTasks) {
          lines.push(`- [ ] ${t}`);
        }
      }
      if (item.attachedResources.length > 0) {
        lines.push('**Already Attached Resources:**');
        for (const bm of item.attachedResources) {
          lines.push(`- [${bm.title}](${bm.url}) (${bm.licenseName})`);
        }
      }
      lines.push('**Recommended Commercial-Safe Free Atlas Links:**');
      for (const atlas of item.recommendedAtlas) {
        const tier =
          atlas.licenseTier === 'no-credit' ? 'No Credit' : 'Credit Req.';
        lines.push(
          `- [${atlas.name}](${atlas.url}) — ${atlas.licenseName} (${tier}): ${atlas.hint}`,
        );
      }
      lines.push('');
    }
  }

  lines.push('## Section C — Open Next-Step Notes');
  lines.push('');
  if (data.openNextStepNotes.length === 0) {
    lines.push('_No open next-step notes._');
  } else {
    for (const { note, contextLabel } of data.openNextStepNotes) {
      const pinTag = note.pinned ? ' [Pinned]' : '';
      lines.push(`- **${note.title}${pinTag}** _(${contextLabel})_${note.content ? ` — ${note.content}` : ''}`);
    }
  }
  lines.push('');

  return lines.join('\n').trim() + '\n';
}

// ============================================================================
// 100% OFFLINE PDF GENERATORS (jsPDF + jspdf-autotable, ZERO window.print())
// ============================================================================

interface PdfWithAutoTable extends jsPDF {
  lastAutoTable?: { finalY: number };
}

function getNextY(doc: PdfWithAutoTable, fallback: number): number {
  return (doc.lastAutoTable?.finalY ?? fallback) + 8;
}

function addPageFooters(doc: jsPDF, title: string, exportDate: string): void {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setTextColor(120, 113, 108);
    doc.text(
      `App Builder · ${title} · ${exportDate}`,
      14,
      pageHeight - 8,
    );
    doc.text(
      `Page ${i} of ${totalPages}`,
      pageWidth - 14,
      pageHeight - 8,
      { align: 'right' },
    );
  }
}

export function generateBlueprintPdfBytes(
  building: ProjectBuilding,
  allBookmarks: SavedBookmark[],
  allNotes: Note[],
  now = Date.now(),
): Uint8Array {
  const data = compileBlueprintData(building, allBookmarks, allNotes, now);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' }) as PdfWithAutoTable;

  // Header Banner
  doc.setFillColor(28, 27, 24);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(244, 241, 234);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(data.building.name, 14, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(214, 211, 204);
  doc.text(
    `Complete App Blueprint · ${data.genreLabel} · Platform: ${data.building.platform.toUpperCase()} · ${data.exportDate}`,
    14,
    22,
  );
  if (data.building.concept) {
    doc.setFontSize(8.5);
    doc.text(doc.splitTextToSize(data.building.concept, 182).slice(0, 2), 14, 28);
  }

  let cursorY = 42;

  // Section 1: Architecture Tree
  doc.setTextColor(28, 27, 24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. Architecture Tree', 14, cursorY);
  cursorY += 3;

  autoTable(doc, {
    startY: cursorY,
    head: [['Floor', 'Module', 'Category', 'Status', 'Sub-Tasks']],
    body: data.orderedFloors.map((mod) => [
      `F${mod.floorIndex + 1}`,
      mod.name,
      CATEGORY_META_MAP[mod.category]?.shortLabel ?? mod.category,
      mod.completed ? 'Solid' : 'Silhouette',
      mod.tasks
        .map((t) => `${t.done ? '[x]' : '[ ]'} ${t.label}`)
        .join('\n') || '—',
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [28, 27, 24] },
    headStyles: { fillColor: [28, 27, 24], textColor: [244, 241, 234] },
    alternateRowStyles: { fillColor: [248, 246, 241] },
    columnStyles: {
      0: { cellWidth: 13 },
      1: { cellWidth: 34 },
      2: { cellWidth: 26 },
      3: { cellWidth: 22 },
      4: { cellWidth: 'auto' },
    },
  });

  cursorY = getNextY(doc, cursorY + 20);

  // Section 2: Resource Directory
  if (cursorY > 245) {
    doc.addPage();
    cursorY = 18;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(28, 27, 24);
  doc.text('2. Resource Directory', 14, cursorY);
  cursorY += 3;

  if (data.floorResources.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(120, 113, 108);
    doc.text('No external resources attached to floors yet.', 14, cursorY + 4);
    cursorY += 12;
  } else {
    autoTable(doc, {
      startY: cursorY,
      head: [['Floor', 'Resource & URL', 'License', 'Tier', 'Gate']],
      body: data.floorResources.map((entry) => [
        `F${entry.floorIndex + 1} ${entry.floorName}`,
        `${entry.bookmark.title}\n${entry.bookmark.url}`,
        entry.bookmark.licenseName,
        entry.bookmark.licenseTier === 'no-credit'
          ? 'No Credit'
          : 'Credit Req.',
        entry.isCommercialSafe
          ? 'Commercial-Safe'
          : `${entry.verifiedCount}/5 Gate`,
      ]),
      styles: { fontSize: 8, cellPadding: 2.4, textColor: [28, 27, 24] },
      headStyles: { fillColor: [59, 110, 140], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [248, 246, 241] },
      didDrawCell: (hookData) => {
        if (hookData.section === 'body' && hookData.column.index === 1) {
          const entry = data.floorResources[hookData.row.index];
          if (entry?.bookmark.url) {
            doc.link(
              hookData.cell.x,
              hookData.cell.y,
              hookData.cell.width,
              hookData.cell.height,
              { url: entry.bookmark.url },
            );
          }
        }
      },
    });
    cursorY = getNextY(doc, cursorY + 20);
  }

  // Section 3: Auto-Compiled _LICENSES & Credits Table
  if (cursorY > 240) {
    doc.addPage();
    cursorY = 18;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(28, 27, 24);
  doc.text('3. _LICENSES & Credits Table', 14, cursorY);
  cursorY += 3;

  if (data.creditRequiredEntries.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(22, 163, 74);
    doc.text(
      'All attached resources are No-Credit licenses (or none attached). No mandatory attribution strings required.',
      14,
      cursorY + 4,
    );
    cursorY += 12;
  } else {
    autoTable(doc, {
      startY: cursorY,
      head: [['Asset', 'License', 'Attribution Credit String', 'License URL']],
      body: data.creditRequiredEntries.map((item) => [
        `${item.title} (${item.source})`,
        item.licenseName,
        item.creditString,
        item.licenseUrl,
      ]),
      styles: { fontSize: 8, cellPadding: 2.4, textColor: [28, 27, 24] },
      headStyles: { fillColor: [180, 83, 9], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [255, 251, 235] },
      didDrawCell: (hookData) => {
        if (hookData.section === 'body' && hookData.column.index === 3) {
          const item = data.creditRequiredEntries[hookData.row.index];
          if (item?.licenseUrl) {
            doc.link(
              hookData.cell.x,
              hookData.cell.y,
              hookData.cell.width,
              hookData.cell.height,
              { url: item.licenseUrl },
            );
          }
        }
      },
    });
    cursorY = getNextY(doc, cursorY + 20);
  }

  // Section 4: License Gate Summary
  if (cursorY > 250) {
    doc.addPage();
    cursorY = 18;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(28, 27, 24);
  doc.text(
    `4. License Gate Summary — Verified ${data.licenseGateSummary.verifiedCount} / ${data.licenseGateSummary.totalCount} Commercial-Safe`,
    14,
    cursorY,
  );
  cursorY += 9;

  // Section 5: Attached Notes
  if (cursorY > 240) {
    doc.addPage();
    cursorY = 18;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('5. Attached Notes', 14, cursorY);
  cursorY += 3;

  if (data.attachedNotes.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(120, 113, 108);
    doc.text('No notes attached to this building or its floors.', 14, cursorY + 4);
  } else {
    autoTable(doc, {
      startY: cursorY,
      head: [['Scope / Context', 'Title', 'Details']],
      body: data.attachedNotes.map(({ note, contextLabel }) => [
        `${contextLabel}${note.pinned ? ' (Pinned)' : ''}`,
        note.title,
        note.content || '—',
      ]),
      styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [28, 27, 24] },
      headStyles: { fillColor: [28, 27, 24], textColor: [244, 241, 234] },
      alternateRowStyles: { fillColor: [248, 246, 241] },
    });
  }

  addPageFooters(doc, `${data.building.name} Blueprint`, data.exportDate);
  return new Uint8Array(doc.output('arraybuffer'));
}

export function generateRoadmapPdfBytes(
  building: ProjectBuilding,
  allBookmarks: SavedBookmark[],
  allNotes: Note[],
  now = Date.now(),
): Uint8Array {
  const data = compileRoadmapData(building, allBookmarks, allNotes, now);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' }) as PdfWithAutoTable;

  // Progress Header Banner
  doc.setFillColor(28, 27, 24);
  doc.rect(0, 0, 210, 38, 'F');
  doc.setTextColor(244, 241, 234);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(`${data.building.name} — Roadmap`, 14, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(214, 211, 204);
  doc.text(
    `${data.progress.completed} / ${data.progress.total} Parts Done (${data.progress.percent}%) · ${data.genreLabel} · ${data.building.platform.toUpperCase()} · ${data.exportDate}`,
    14,
    21,
  );

  // Visual progress bar in PDF header
  doc.setFillColor(68, 64, 60);
  doc.roundedRect(14, 26, 182, 4.5, 2, 2, 'F');
  const fillWidth = Math.max(0, Math.min(182, (182 * data.progress.percent) / 100));
  if (fillWidth > 0) {
    doc.setFillColor(217, 119, 6);
    doc.roundedRect(14, 26, fillWidth, 4.5, 2, 2, 'F');
  }

  let cursorY = 46;

  // Section A — Completed & Saved
  doc.setTextColor(22, 101, 52);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Section A — Completed & Saved', 14, cursorY);
  cursorY += 3;

  if (data.completedFloors.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(120, 113, 108);
    doc.text('No completed solid floors yet.', 14, cursorY + 4);
    cursorY += 12;
  } else {
    autoTable(doc, {
      startY: cursorY,
      head: [['Solid Floor', 'Saved Resources & License Gate', 'Notes']],
      body: data.completedFloors.map((item) => [
        `F${item.module.floorIndex + 1} ${item.module.name}`,
        item.resources
          .map(
            (r) =>
              `${r.bookmark.title} (${r.bookmark.licenseName} · ${
                r.isCommercialSafe ? 'Commercial-Safe' : `${r.verifiedCount}/5 Gate`
              })\n${r.bookmark.url}`,
          )
          .join('\n\n') || 'No attached resources',
        item.notes.map((n) => `${n.title}: ${n.content}`).join('\n') || '—',
      ]),
      styles: { fontSize: 8, cellPadding: 2.5, textColor: [28, 27, 24] },
      headStyles: { fillColor: [22, 101, 52], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [240, 253, 244] },
    });
    cursorY = getNextY(doc, cursorY + 20);
  }

  // Section B — Remaining To-Do (with clickable Atlas Links)
  if (cursorY > 235) {
    doc.addPage();
    cursorY = 18;
  }
  doc.setTextColor(180, 83, 9);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Section B — Remaining To-Do & Recommended Atlas Links', 14, cursorY);
  cursorY += 3;

  if (data.remainingFloors.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(22, 101, 52);
    doc.text('All floors are complete!', 14, cursorY + 4);
    cursorY += 12;
  } else {
    autoTable(doc, {
      startY: cursorY,
      head: [['Remaining Floor', 'Unchecked Sub-Tasks', 'Recommended Commercial-Safe Sites']],
      body: data.remainingFloors.map((item) => [
        `F${item.module.floorIndex + 1} ${item.module.name}\n(${CATEGORY_META_MAP[item.module.category]?.shortLabel ?? item.module.category})`,
        item.uncheckedTasks.map((t) => `[ ] ${t}`).join('\n') || 'Mark floor complete',
        item.recommendedAtlas
          .map(
            (a) =>
              `${a.name} (${a.licenseName})\n${a.url}`,
          )
          .join('\n\n'),
      ]),
      styles: { fontSize: 8, cellPadding: 2.5, textColor: [28, 27, 24] },
      headStyles: { fillColor: [180, 83, 9], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [255, 251, 235] },
      didDrawCell: (hookData) => {
        if (hookData.section === 'body' && hookData.column.index === 2) {
          const item = data.remainingFloors[hookData.row.index];
          const primaryUrl = item?.recommendedAtlas[0]?.url;
          if (primaryUrl) {
            doc.link(
              hookData.cell.x,
              hookData.cell.y,
              hookData.cell.width,
              hookData.cell.height,
              { url: primaryUrl },
            );
          }
        }
      },
    });
    cursorY = getNextY(doc, cursorY + 20);
  }

  // Section C — Open Next-Step Notes
  if (cursorY > 240) {
    doc.addPage();
    cursorY = 18;
  }
  doc.setTextColor(28, 27, 24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Section C — Open Next-Step Notes', 14, cursorY);
  cursorY += 3;

  if (data.openNextStepNotes.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(120, 113, 108);
    doc.text('No open next-step notes.', 14, cursorY + 4);
  } else {
    autoTable(doc, {
      startY: cursorY,
      head: [['Context', 'Note', 'Details']],
      body: data.openNextStepNotes.map(({ note, contextLabel }) => [
        `${contextLabel}${note.pinned ? ' (Pinned)' : ''}`,
        note.title,
        note.content || '—',
      ]),
      styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [28, 27, 24] },
      headStyles: { fillColor: [28, 27, 24], textColor: [244, 241, 234] },
      alternateRowStyles: { fillColor: [248, 246, 241] },
    });
  }

  addPageFooters(doc, `${data.building.name} Roadmap`, data.exportDate);
  return new Uint8Array(doc.output('arraybuffer'));
}

// ============================================================================
// OFFLINE DOWNLOAD DELIVERY (Web Blob <a download> + Capacitor Android Bridge)
// ============================================================================

export function downloadExportFile(
  content: string | Uint8Array,
  filename: string,
  mimeType: string,
): void {
  const blobPart: BlobPart =
    typeof content === 'string'
      ? content
      : new Uint8Array(content.buffer, content.byteOffset, content.byteLength)
          .slice();
  const blob = new Blob([blobPart], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
