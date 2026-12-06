import { useEffect, useState } from 'react';
import { BottomActionDock } from './components/BottomActionDock';
import { BuildingInspector } from './components/BuildingInspector';
import { FloatingQuickNote } from './components/FloatingQuickNote';
import { NewBuildingModal } from './components/NewBuildingModal';
import { RadialQuickMenu } from './components/RadialQuickMenu';
import { TopGlassBar } from './components/TopGlassBar';
import { WorkspaceDrawers } from './components/WorkspaceDrawers';
import { BuildingSpaceCanvas } from './components/scene/BuildingSpaceCanvas';
import { useAppBuilderStore } from './store/useAppBuilderStore';
import type { ResourceCategory } from './types/schema';

export default function App() {
  const hydrate = useAppBuilderStore((s) => s.hydrate);
  const buildings = useAppBuilderStore((s) => s.buildings);
  const selectedBuildingId = useAppBuilderStore((s) => s.selectedBuildingId);
  const setActiveDrawer = useAppBuilderStore((s) => s.setActiveDrawer);

  const [pendingSearchCategory, setPendingSearchCategory] = useState<
    ResourceCategory | 'all'
  >('all');

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const selectedBuilding =
    buildings.find((b) => b.id === selectedBuildingId) ?? null;

  const handleSearchCategory = (category: ResourceCategory) => {
    setPendingSearchCategory(category);
    setActiveDrawer('search');
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#F4F1EA] text-[#1C1B18] dark:bg-[#161920] dark:text-[#F2F0EB]">
      <TopGlassBar />

      <BuildingSpaceCanvas />

      {selectedBuilding && (
        <BuildingInspector
          building={selectedBuilding}
          onSearchCategory={handleSearchCategory}
        />
      )}

      <FloatingQuickNote />

      <BottomActionDock />

      <NewBuildingModal />

      <RadialQuickMenu onSearchCategory={handleSearchCategory} />

      <WorkspaceDrawers
        initialSearchCategory={pendingSearchCategory}
        onClearInitialCategory={() => setPendingSearchCategory('all')}
      />
    </div>
  );
}
