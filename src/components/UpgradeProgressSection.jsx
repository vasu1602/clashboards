import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { calcGroupProgress, formatCompact } from '../data/cocCatalog.js';
import ItemIcon from './ItemIcon.jsx';
import ItemUpgradeModal from './ItemUpgradeModal.jsx';
import StructureGroupList from './StructureGroupList.jsx';
import { VillageJsonForm } from './VillageImportModal.jsx';

function ProgressSummaryCard({ title, items }) {
  const stats = calcGroupProgress(items);
  const isMaxed = stats.totalCount > 0 && stats.percent >= 100;
  return (
    <div className="summary-card">
      <div className="summary-top">
        <span className="summary-name">{title}</span>
        <span className="summary-pct tabular">{stats.percent}%</span>
      </div>
      <div className="progress-track">
        <div
          className={`progress-fill ${isMaxed ? 'is-maxed' : ''}`}
          style={{ width: `${stats.percent}%` }}
        />
      </div>
      <div className="summary-meta tabular">
        <span>
          {stats.maxedCount} / {stats.totalCount} maxed
        </span>
        <span>
          {stats.current} / {stats.max} lvls
        </span>
      </div>
    </div>
  );
}

function UnitCard({ item, onSelect }) {
  const isMaxed = item.level >= item.maxLevel;
  const pct =
    item.maxLevel > 0
      ? Math.min(100, Math.round((item.level / item.maxLevel) * 100))
      : 100;
  const remaining = Math.max(0, (item.maxLevel || 0) - (item.level || 0));

  const tags = [];
  if (item.superTroopIsActive) tags.push('Super');
  if (item.rarity === 'Epic') tags.push('Epic');

  const label = item.displayName || item.name;

  return (
    <button
      type="button"
      className="unit-card unit-card-btn"
      onClick={() => onSelect(item)}
    >
      <div className="unit-row">
        <ItemIcon name={item.name} kind={item.itemKind} item={item} size={48} />
        <div className="unit-body">
          <div className="unit-top">
            <span className="unit-name" title={label}>
              {label}
            </span>
            <span className="level-text tabular">
              {item.level}/{item.maxLevel}
            </span>
          </div>

          <div className="progress-track">
            <div
              className={`progress-fill ${isMaxed ? 'is-maxed' : ''}`}
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="unit-sub tabular">
            <span>
              {isMaxed ? 'Max level' : `${remaining} lvls left`}
              {tags.length > 0 ? ` · ${tags.join(', ')}` : ''}
            </span>
            <span>{pct}%</span>
          </div>
        </div>
      </div>
    </button>
  );
}

function UnitSection({ title, items, onSelect }) {
  if (!items || items.length === 0) return null;

  return (
    <div className="section-block">
      <h4 className="section-heading">
        <span>{title}</span>
        <span className="section-meta tabular">
          {items.filter((i) => i.level >= i.maxLevel).length} / {items.length} maxed
        </span>
      </h4>
      <div className="units-grid">
        {items.map((item, idx) => (
          <UnitCard
            key={`${title}-${item.displayName || item.name}-${idx}`}
            item={item}
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  );
}

const STRUCTURE_PENDING_KEYS = new Set([
  'homeDefenses',
  'homeArmyRes',
  'homeTraps',
  'homeWalls',
  'bbDefenses',
  'bbArmyRes',
  'bbTraps',
  'bbWalls',
]);

function buildPendingGroup(key, title, items) {
  const pendingItems = (items || [])
    .filter((item) => (Number(item.level) || 0) < (Number(item.maxLevel) || 0))
    .map((item) => ({
      ...item,
      remainingLevels: (Number(item.maxLevel) || 0) - (Number(item.level) || 0),
    }))
    .sort((a, b) => a.remainingLevels - b.remainingLevels);

  const levelsRemaining = pendingItems.reduce(
    (sum, item) => sum + item.remainingLevels,
    0
  );

  return {
    key,
    title,
    pendingItems,
    pendingCount: pendingItems.length,
    levelsRemaining,
  };
}

export default function UpgradeProgressSection({
  categories,
  townHallLevel,
  builderHallLevel,
  maxTargetMode,
  goldPassPercent,
  isVerified,
  verifyLoading,
  verifyError,
  onVerifyWithToken,
  villageData,
  villageError,
  onImportVillage,
  onClearVillage,
  onOpenVillageModal,
}) {
  const [villageScope, setVillageScope] = useState('home');
  const [activeTab, setActiveTab] = useState('pending');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const [inlineToken, setInlineToken] = useState('');

  const activeStructures = isVerified ? villageData : null;

  const homeStructures = activeStructures
    ? {
        defenses: activeStructures.defenses || [],
        armyAndResources: activeStructures.armyAndResources || [],
        traps: activeStructures.traps || [],
        walls: activeStructures.walls || [],
      }
    : null;

  const builderStructures = activeStructures?.builderBase || null;

  const homePendingGroups = useMemo(() => {
    const groups = [
      buildPendingGroup('heroesHome', 'Home Heroes', categories.heroesHome),
      buildPendingGroup('heroEquipment', 'Hero Equipment', categories.heroEquipment),
      buildPendingGroup('elixirTroops', 'Elixir Troops', categories.elixirTroops),
      buildPendingGroup('darkTroops', 'Dark Elixir Troops', categories.darkTroops),
      buildPendingGroup('siegeMachines', 'Siege Machines', categories.siegeMachines),
      buildPendingGroup('pets', 'Hero Pets', categories.pets),
      buildPendingGroup('elixirSpells', 'Elixir Spells', categories.elixirSpells),
      buildPendingGroup('darkSpells', 'Dark Spells', categories.darkSpells),
    ];
    if (homeStructures) {
      groups.push(
        buildPendingGroup('homeDefenses', 'Defenses', homeStructures.defenses),
        buildPendingGroup(
          'homeArmyRes',
          'Army & Resource Buildings',
          homeStructures.armyAndResources
        ),
        buildPendingGroup('homeTraps', 'Traps', homeStructures.traps),
        buildPendingGroup('homeWalls', 'Walls', homeStructures.walls)
      );
    }
    return groups;
  }, [categories, homeStructures]);

  const builderPendingGroups = useMemo(() => {
    const groups = [
      buildPendingGroup(
        'builderHeroes',
        'Builder Base Heroes',
        categories.heroesBuilder
      ),
      buildPendingGroup(
        'builderTroops',
        'Builder Base Troops',
        categories.builderTroops
      ),
    ];
    if (builderStructures) {
      groups.push(
        buildPendingGroup('bbDefenses', 'Defenses', builderStructures.defenses),
        buildPendingGroup(
          'bbArmyRes',
          'Army & Resource Buildings',
          builderStructures.armyAndResources
        ),
        buildPendingGroup('bbTraps', 'Traps', builderStructures.traps),
        buildPendingGroup('bbWalls', 'Walls', builderStructures.walls)
      );
    }
    return groups;
  }, [categories, builderStructures]);

  const homePendingTotal = homePendingGroups.reduce(
    (sum, g) => sum + g.pendingCount,
    0
  );
  const builderPendingTotal = builderPendingGroups.reduce(
    (sum, g) => sum + g.pendingCount,
    0
  );

  const filterList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (list) =>
      (list || []).filter((item) => {
        const label = (item.displayName || item.name).toLowerCase();
        if (q && !label.includes(q)) return false;
        const isMaxed = item.level >= item.maxLevel;
        if (statusFilter === 'maxed') return isMaxed;
        if (statusFilter === 'needsUpgrade') return !isMaxed;
        return true;
      });
  }, [query, statusFilter]);

  const activePendingGroups =
    villageScope === 'home' ? homePendingGroups : builderPendingGroups;
  const activePendingTotal =
    villageScope === 'home' ? homePendingTotal : builderPendingTotal;

  const filteredPendingCategories = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activePendingGroups
      .map((cat) => ({
        ...cat,
        filteredPending: cat.pendingItems.filter(
          (item) => !q || (item.displayName || item.name).toLowerCase().includes(q)
        ),
      }))
      .filter((cat) => cat.filteredPending.length > 0);
  }, [activePendingGroups, query]);

  const homeAchievements = useMemo(
    () =>
      (categories.achievements || []).filter(
        (ach) => ach.village !== 'builderBase'
      ),
    [categories.achievements]
  );

  const builderAchievements = useMemo(
    () =>
      (categories.achievements || []).filter(
        (ach) => ach.village === 'builderBase'
      ),
    [categories.achievements]
  );

  const scopedAchievements =
    villageScope === 'home' ? homeAchievements : builderAchievements;

  const filteredAchievements = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedAchievements.filter((ach) => {
      if (q && !ach.name.toLowerCase().includes(q)) return false;
      const isMaxed = ach.stars >= 3;
      if (statusFilter === 'maxed') return isMaxed;
      if (statusFilter === 'needsUpgrade') return !isMaxed;
      return true;
    });
  }, [scopedAchievements, query, statusFilter]);

  const activeStructuresForScope =
    villageScope === 'home' ? homeStructures : builderStructures;

  const structureCount = activeStructuresForScope
    ? activeStructuresForScope.defenses.length +
      activeStructuresForScope.armyAndResources.length +
      activeStructuresForScope.traps.length +
      activeStructuresForScope.walls.length
    : 0;

  const tabs = useMemo(() => {
    if (villageScope === 'home') {
      return [
        { id: 'pending', label: `Pending (${homePendingTotal})` },
        { id: 'overview', label: 'Summary' },
        {
          id: 'heroes',
          label: `Heroes & Pets (${categories.heroesHome.length + categories.pets.length})`,
        },
        { id: 'equipment', label: `Equipment (${categories.heroEquipment.length})` },
        {
          id: 'troops',
          label: `Troops (${
            categories.elixirTroops.length +
            categories.darkTroops.length +
            categories.siegeMachines.length
          })`,
        },
        {
          id: 'spells',
          label: `Spells (${categories.elixirSpells.length + categories.darkSpells.length})`,
        },
        {
          id: 'buildings',
          label: activeStructuresForScope
            ? `Buildings & Walls (${structureCount})`
            : 'Buildings & Walls',
        },
        { id: 'achievements', label: `Achievements (${homeAchievements.length})` },
      ];
    }

    return [
      { id: 'pending', label: `Pending (${builderPendingTotal})` },
      { id: 'overview', label: 'Summary' },
      { id: 'heroes', label: `Heroes (${categories.heroesBuilder.length})` },
      { id: 'troops', label: `Troops (${categories.builderTroops.length})` },
      {
        id: 'buildings',
        label: activeStructuresForScope
          ? `Buildings & Walls (${structureCount})`
          : 'Buildings & Walls',
      },
      { id: 'achievements', label: `Achievements (${builderAchievements.length})` },
    ];
  }, [
    villageScope,
    homePendingTotal,
    builderPendingTotal,
    categories,
    activeStructuresForScope,
    structureCount,
    homeAchievements.length,
    builderAchievements.length,
  ]);

  function handleSelectVillageScope(nextScope) {
    setVillageScope(nextScope);
    if (
      nextScope === 'builderBase' &&
      (activeTab === 'equipment' || activeTab === 'spells')
    ) {
      setActiveTab('pending');
    }
  }

  const heroItems = filterList(categories.heroesHome);
  const petItems = filterList(categories.pets);
  const equipmentItems = filterList(categories.heroEquipment);
  const elixirTroopItems = filterList(categories.elixirTroops);
  const darkTroopItems = filterList(categories.darkTroops);
  const siegeItems = filterList(categories.siegeMachines);
  const elixirSpellItems = filterList(categories.elixirSpells);
  const darkSpellItems = filterList(categories.darkSpells);
  const builderHeroItems = filterList(categories.heroesBuilder);
  const builderTroopItems = filterList(categories.builderTroops);

  const defenseItems = filterList(activeStructuresForScope?.defenses);
  const armyResourceItems = filterList(activeStructuresForScope?.armyAndResources);
  const trapItems = filterList(activeStructuresForScope?.traps);
  const wallItems = filterList(activeStructuresForScope?.walls);

  const summaryGroups = useMemo(() => {
    if (villageScope === 'home') {
      const list = [
        { title: 'Home Heroes', items: categories.heroesHome },
        { title: 'Hero Equipment', items: categories.heroEquipment },
        { title: 'Elixir Troops', items: categories.elixirTroops },
        { title: 'Dark Elixir Troops', items: categories.darkTroops },
        { title: 'Siege Machines', items: categories.siegeMachines },
        { title: 'Hero Pets', items: categories.pets },
        {
          title: 'Elixir & Dark Spells',
          items: [...categories.elixirSpells, ...categories.darkSpells],
        },
      ];
      if (homeStructures) {
        list.push({
          title: 'Buildings, Traps & Walls',
          items: [
            ...homeStructures.defenses,
            ...homeStructures.armyAndResources,
            ...homeStructures.traps,
            ...homeStructures.walls,
          ],
        });
      }
      return list;
    }

    const bbList = [
      { title: 'Builder Base Heroes', items: categories.heroesBuilder },
      { title: 'Builder Base Troops', items: categories.builderTroops },
    ];
    if (builderStructures) {
      bbList.push({
        title: 'Builder Base Buildings, Traps & Walls',
        items: [
          ...builderStructures.defenses,
          ...builderStructures.armyAndResources,
          ...builderStructures.traps,
          ...builderStructures.walls,
        ],
      });
    }
    return bbList;
  }, [villageScope, categories, homeStructures, builderStructures]);

  const hasMatchesForCurrentTab = () => {
    if (activeTab === 'pending' || activeTab === 'overview') return true;
    if (villageScope === 'home') {
      if (activeTab === 'heroes') return heroItems.length + petItems.length > 0;
      if (activeTab === 'equipment') return equipmentItems.length > 0;
      if (activeTab === 'troops')
        return elixirTroopItems.length + darkTroopItems.length + siegeItems.length > 0;
      if (activeTab === 'spells')
        return elixirSpellItems.length + darkSpellItems.length > 0;
    } else {
      if (activeTab === 'heroes') return builderHeroItems.length > 0;
      if (activeTab === 'troops') return builderTroopItems.length > 0;
    }
    if (activeTab === 'buildings')
      return (
        !activeStructuresForScope ||
        defenseItems.length +
          armyResourceItems.length +
          trapItems.length +
          wallItems.length >
          0
      );
    if (activeTab === 'achievements') return filteredAchievements.length > 0;
    return true;
  };

  function handleInlineVerify(e) {
    e.preventDefault();
    if (!inlineToken.trim()) return;
    onVerifyWithToken(inlineToken.trim());
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h3 className="panel-title">Upgrades &amp; Army Breakdown</h3>
          <p className="panel-sub">
            {maxTargetMode === 'th'
              ? villageScope === 'home'
                ? `Town Hall ${townHallLevel} caps. Click any item to view remaining cost and time.`
                : `Builder Hall ${builderHallLevel || 1} caps. Click any item to view remaining cost and time.`
              : 'Full global max levels. Click any item to view remaining cost and time.'}
          </p>
        </div>

        {activeTab !== 'overview' &&
          (activeTab !== 'buildings' || activeStructuresForScope) && (
            <div className="controls-row">
              {activeTab !== 'pending' && (
                <div className="segmented-control" role="group" aria-label="Filter status">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'needsUpgrade', label: 'Pending' },
                    { id: 'maxed', label: 'Maxed' },
                  ].map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      className={`segment-btn ${statusFilter === pill.id ? 'active' : ''}`}
                      onClick={() => setStatusFilter(pill.id)}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              )}

              <input
                type="search"
                className="mini-search"
                placeholder="Filter by name..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          )}
      </div>

      {/* Primary Village Selector: Home Village vs Builder Base */}
      <div className="village-switcher" role="tablist" aria-label="Select Village">
        <button
          type="button"
          role="tab"
          aria-selected={villageScope === 'home'}
          className={`village-switch-btn ${villageScope === 'home' ? 'active' : ''}`}
          onClick={() => handleSelectVillageScope('home')}
        >
          <span>Home Village</span>
          <span className="village-switch-meta tabular">
            TH{townHallLevel} · {homePendingTotal} pending
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={villageScope === 'builderBase'}
          className={`village-switch-btn ${villageScope === 'builderBase' ? 'active' : ''}`}
          onClick={() => handleSelectVillageScope('builderBase')}
        >
          <span>Builder Base</span>
          <span className="village-switch-meta tabular">
            BH{builderHallLevel || 1} · {builderPendingTotal} pending
          </span>
        </button>
      </div>

      <div className="tabs-bar" role="tablist" aria-label="Village Categories">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            onClick={(e) => {
              setActiveTab(tab.id);
              e.currentTarget.scrollIntoView({
                behavior: 'smooth',
                inline: 'nearest',
                block: 'nearest',
              });
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'pending' && (
        <>
          {activePendingTotal === 0 ? (
            <div className="empty-state">
              <div
                className="status-text live"
                style={{ justifyContent: 'center', marginBottom: 8 }}
              >
                <CheckCircle2 size={20} />
                <span>
                  All tracked{' '}
                  {villageScope === 'home' ? 'Home Village' : 'Builder Base'} items are
                  maxed.
                </span>
              </div>
            </div>
          ) : filteredPendingCategories.length === 0 ? (
            <div className="empty-state">
              No pending items match &quot;{query}&quot;.
            </div>
          ) : (
            filteredPendingCategories.map((cat) => {
              if (STRUCTURE_PENDING_KEYS.has(cat.key)) {
                return (
                  <StructureGroupList
                    key={cat.key}
                    title={cat.title}
                    items={cat.filteredPending}
                    goldPassPercent={goldPassPercent}
                    metaText={`${cat.filteredPending.length} pending · ${cat.levelsRemaining} lvls left`}
                  />
                );
              }

              return (
                <div key={cat.key} className="section-block">
                  <h4 className="section-heading">
                    <span>{cat.title}</span>
                    <span className="section-meta tabular">
                      {cat.filteredPending.length} pending · {cat.levelsRemaining} lvls left
                    </span>
                  </h4>
                  <div className="units-grid">
                    {cat.filteredPending.map((item, idx) => (
                      <UnitCard
                        key={`${cat.key}-${item.displayName || item.name}-${idx}`}
                        item={item}
                        onSelect={setSelectedItem}
                      />
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </>
      )}

      {activeTab === 'overview' && (
        <>
          <div className="summary-grid">
            {summaryGroups.map((group) => (
              <ProgressSummaryCard
                key={group.title}
                title={group.title}
                items={group.items}
              />
            ))}
          </div>
          {villageScope === 'home' ? (
            <>
              <UnitSection
                title="Home Village Heroes"
                items={categories.heroesHome}
                onSelect={setSelectedItem}
              />
              <UnitSection
                title="Hero Pets"
                items={categories.pets}
                onSelect={setSelectedItem}
              />
            </>
          ) : (
            <UnitSection
              title="Builder Base Heroes"
              items={categories.heroesBuilder}
              onSelect={setSelectedItem}
            />
          )}
        </>
      )}

      {activeTab === 'heroes' &&
        (villageScope === 'home' ? (
          <>
            <UnitSection
              title="Home Village Heroes"
              items={heroItems}
              onSelect={setSelectedItem}
            />
            <UnitSection
              title="Hero Pets"
              items={petItems}
              onSelect={setSelectedItem}
            />
          </>
        ) : (
          <UnitSection
            title="Builder Base Heroes"
            items={builderHeroItems}
            onSelect={setSelectedItem}
          />
        ))}

      {activeTab === 'equipment' && villageScope === 'home' && (
        <UnitSection
          title="Hero Equipment"
          items={equipmentItems}
          onSelect={setSelectedItem}
        />
      )}

      {activeTab === 'troops' &&
        (villageScope === 'home' ? (
          <>
            <UnitSection
              title="Elixir Troops"
              items={elixirTroopItems}
              onSelect={setSelectedItem}
            />
            <UnitSection
              title="Dark Elixir Troops"
              items={darkTroopItems}
              onSelect={setSelectedItem}
            />
            <UnitSection
              title="Siege Machines"
              items={siegeItems}
              onSelect={setSelectedItem}
            />
          </>
        ) : (
          <UnitSection
            title="Builder Base Troops"
            items={builderTroopItems}
            onSelect={setSelectedItem}
          />
        ))}

      {activeTab === 'spells' && villageScope === 'home' && (
        <>
          <UnitSection
            title="Elixir Spells"
            items={elixirSpellItems}
            onSelect={setSelectedItem}
          />
          <UnitSection
            title="Dark Spells"
            items={darkSpellItems}
            onSelect={setSelectedItem}
          />
        </>
      )}

      {activeTab === 'buildings' && (
        <>
          {!isVerified ? (
            <div className="village-import-box">
              <h4 className="section-heading" style={{ marginBottom: 8 }}>
                Verify Account Ownership to Import Village JSON
              </h4>
              <p className="panel-sub" style={{ marginBottom: 16 }}>
                To protect account privacy, importing or pasting a Village JSON
                file is unlocked after verifying your Player Tag with your In-Game
                API Token from Clash of Clans Settings.
              </p>

              {verifyError && (
                <div className="status-banner error" role="alert">
                  <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>{verifyError}</div>
                </div>
              )}

              <form onSubmit={handleInlineVerify} className="village-import-form">
                <div className="input-with-icon">
                  <KeyRound size={16} className="field-icon" />
                  <input
                    type="password"
                    className="verify-input tabular"
                    placeholder="Enter In-Game API Token from CoC Settings"
                    value={inlineToken}
                    onChange={(e) => setInlineToken(e.target.value)}
                    required
                    autoComplete="off"
                  />
                </div>
                <div className="modal-actions">
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={verifyLoading || !inlineToken.trim()}
                  >
                    {verifyLoading ? (
                      <Loader2 size={16} className="spin" />
                    ) : (
                      <ShieldCheck size={16} />
                    )}
                    <span>
                      {verifyLoading ? 'Verifying...' : 'Verify & Unlock JSON Import'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          ) : !activeStructuresForScope ? (
            <div className="village-import-box">
              <h4 className="section-heading" style={{ marginBottom: 8 }}>
                Import In-Game Village Data
              </h4>
              <VillageJsonForm
                villageData={activeStructures}
                villageError={villageError}
                onImportVillage={onImportVillage}
                onClearVillage={onClearVillage}
              />
            </div>
          ) : (
            <>
              <div className="village-toolbar">
                <span className="section-meta tabular">
                  {villageScope === 'home' ? 'Home Village' : 'Builder Base'} ·{' '}
                  {structureCount} items tracked
                </span>
                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={onOpenVillageModal}
                  >
                    Update JSON
                  </button>
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={onClearVillage}
                  >
                    Clear Data
                  </button>
                </div>
              </div>
              <StructureGroupList
                title="Defenses"
                items={defenseItems}
                goldPassPercent={goldPassPercent}
              />
              <StructureGroupList
                title="Army & Resource Buildings"
                items={armyResourceItems}
                goldPassPercent={goldPassPercent}
              />
              <StructureGroupList
                title="Traps"
                items={trapItems}
                goldPassPercent={goldPassPercent}
              />
              <StructureGroupList
                title="Walls"
                items={wallItems}
                goldPassPercent={goldPassPercent}
              />
            </>
          )}
        </>
      )}

      {activeTab === 'achievements' && (
        <div className="achievements-grid">
          {filteredAchievements.map((ach) => {
            const pct =
              ach.target > 0
                ? Math.min(100, Math.round((ach.value / ach.target) * 100))
                : 100;
            return (
              <div key={ach.name} className="achievement-card">
                <div className="unit-top">
                  <span className="unit-name">{ach.name}</span>
                  <span className="tabular" style={{ display: 'inline-flex', gap: 2 }}>
                    {[1, 2, 3].map((starNum) => (
                      <Star
                        key={starNum}
                        size={14}
                        color={
                          starNum <= ach.stars ? 'var(--accent)' : 'var(--border)'
                        }
                        fill={starNum <= ach.stars ? 'var(--accent)' : 'none'}
                      />
                    ))}
                  </span>
                </div>
                <div className="achievement-info">{ach.info}</div>
                <div className="progress-track">
                  <div
                    className={`progress-fill ${ach.stars >= 3 || pct >= 100 ? 'is-maxed' : ''}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="unit-sub tabular">
                  <span>{ach.village || 'home'}</span>
                  <span>
                    {formatCompact(ach.value)} / {formatCompact(ach.target)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!hasMatchesForCurrentTab() && (
        <div className="empty-state">
          No items match your current filter or search query.
        </div>
      )}

      <ItemUpgradeModal
        item={selectedItem}
        townHallLevel={townHallLevel}
        builderHallLevel={builderHallLevel}
        maxTargetMode={maxTargetMode}
        goldPassPercent={goldPassPercent}
        onClose={() => setSelectedItem(null)}
      />
    </section>
  );
}
