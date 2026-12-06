import assert from 'node:assert/strict';
import test from 'node:test';
import { createStarterSeedData } from '../utils/buildingLogic';
import {
  compileBlueprintData,
  compileRoadmapData,
  generateBlueprintMarkdown,
  generateBlueprintPdfBytes,
  generateRoadmapMarkdown,
  generateRoadmapPdfBytes,
  slugifyFilename,
} from './exportEngine';

test('slugifyFilename sanitizes building names safely', () => {
  assert.equal(slugifyFilename('Skybound Tactics! (v2)'), 'skybound-tactics-v2');
  assert.equal(slugifyFilename('   '), 'app-builder');
});

test('compileBlueprintData and generateBlueprintMarkdown include architecture, resources, _LICENSES table, and License Gate summary', () => {
  const seed = createStarterSeedData();
  const building = seed.buildings[0]; // Skybound Tactics (has Game-icons CC-BY 3.0 + Kenney CC0)
  const fixedNow = Date.UTC(2026, 11, 5);

  const compiled = compileBlueprintData(
    building,
    seed.bookmarks,
    seed.notes,
    fixedNow,
  );
  assert.equal(compiled.exportDate, '2026-12-05');
  assert.equal(compiled.orderedFloors.length, building.modules.length);
  assert.ok(compiled.creditRequiredEntries.length >= 1);
  assert.equal(compiled.creditRequiredEntries[0].source, 'Game-icons.net');

  const md = generateBlueprintMarkdown(
    building,
    seed.bookmarks,
    seed.notes,
    fixedNow,
  );
  assert.match(md, /# Skybound Tactics — Complete App Blueprint/);
  assert.match(md, /## 1\. Architecture Tree/);
  assert.match(md, /## 2\. Resource Directory/);
  assert.match(md, /## 3\. _LICENSES & Credits Table/);
  assert.match(md, /Game-icons\.net/);
  assert.match(md, /CC-BY 3\.0/);
  assert.match(md, /## 4\. License Gate Summary/);
  assert.match(md, /Verified \d+ \/ \d+/);
  assert.match(md, /## 5\. Attached Notes/);
});

test('compileRoadmapData and generateRoadmapMarkdown split Completed & Saved vs Remaining To-Do with Atlas links', () => {
  const seed = createStarterSeedData();
  const building = seed.buildings[0];
  const fixedNow = Date.UTC(2026, 11, 5);

  const roadmap = compileRoadmapData(
    building,
    seed.bookmarks,
    seed.notes,
    fixedNow,
  );
  assert.ok(roadmap.completedFloors.length > 0);
  assert.ok(roadmap.remainingFloors.length > 0);
  assert.equal(
    roadmap.completedFloors.length + roadmap.remainingFloors.length,
    building.modules.length,
  );
  // Every incomplete floor gets recommended commercial-safe Atlas links
  for (const rem of roadmap.remainingFloors) {
    assert.ok(rem.recommendedAtlas.length > 0);
  }

  const md = generateRoadmapMarkdown(
    building,
    seed.bookmarks,
    seed.notes,
    fixedNow,
  );
  assert.match(md, /## Section A — Completed & Saved/);
  assert.match(md, /## Section B — Remaining To-Do/);
  assert.match(md, /Recommended Commercial-Safe Free Atlas Links/);
  assert.match(md, /## Section C — Open Next-Step Notes/);
});

test('generateBlueprintPdfBytes and generateRoadmapPdfBytes produce valid offline PDF binaries', () => {
  const seed = createStarterSeedData();
  const building = seed.buildings[0];
  const fixedNow = Date.UTC(2026, 11, 5);

  const blueprintPdf = generateBlueprintPdfBytes(
    building,
    seed.bookmarks,
    seed.notes,
    fixedNow,
  );
  const roadmapPdf = generateRoadmapPdfBytes(
    building,
    seed.bookmarks,
    seed.notes,
    fixedNow,
  );

  const bpHeader = new TextDecoder().decode(blueprintPdf.slice(0, 5));
  const rmHeader = new TextDecoder().decode(roadmapPdf.slice(0, 5));
  assert.equal(bpHeader, '%PDF-');
  assert.equal(rmHeader, '%PDF-');
  assert.ok(blueprintPdf.byteLength > 1500);
  assert.ok(roadmapPdf.byteLength > 1500);
});
