import React, { useState } from 'react';
import { formatCompact } from '../data/cocCatalog.js';
import { getResourceIconUrl } from '../data/cocIcons.js';
import { formatDuration } from '../data/upgradeLookup.js';

function ResourceTotalBadge({ resource, amount }) {
  const [failed, setFailed] = useState(false);
  if (!amount || amount <= 0) return null;
  const src = getResourceIconUrl(resource);

  return (
    <div className="planner-resource-item tabular">
      {src && !failed && (
        <img
          src={src}
          alt={resource}
          className="resource-icon"
          onError={() => setFailed(true)}
        />
      )}
      <div className="planner-resource-text">
        <span className="planner-resource-val">{formatCompact(amount)}</span>
        <span className="planner-resource-name">{resource}</span>
      </div>
    </div>
  );
}

export default function PendingSummaryBanner({
  player,
  pendingAnalysis,
  plannerTotals,
  maxTargetMode,
  goldPassPercent,
  onChangeGoldPass,
  builderCount,
  onChangeBuilderCount,
}) {
  const {
    pendingCount,
    maxedCount,
    totalCount,
    totalLevelsRemaining,
    overallPercent,
    categoryStats,
  } = pendingAnalysis;

  const targetLabel =
    maxTargetMode === 'th' ? `Town Hall ${player.townHallLevel}` : 'Full Game Max';

  const hasAnyResource =
    plannerTotals.Gold > 0 ||
    plannerTotals.Elixir > 0 ||
    plannerTotals['Dark Elixir'] > 0 ||
    plannerTotals['Builder Elixir'] > 0 ||
    plannerTotals['Builder Gold'] > 0 ||
    plannerTotals.shinyOre > 0 ||
    plannerTotals.glowyOre > 0 ||
    plannerTotals.starryOre > 0;

  return (
    <section className="pending-banner" aria-label="Base Upgrade Summary">
      <div className="pending-banner-head" style={{ marginBottom: 16 }}>
        <div>
          <h3 className="pending-banner-title">
            {pendingCount === 0
              ? `Everything is maxed for ${targetLabel}`
              : `${pendingCount} items still need upgrades for ${targetLabel}`}
          </h3>
          <p className="pending-banner-sub tabular">
            {totalLevelsRemaining} upgrade levels left · {maxedCount} of {totalCount}{' '}
            items maxed ({overallPercent}%)
          </p>
        </div>

        <div className="planner-controls">
          <div className="planner-control-group">
            <span className="planner-control-label">Gold Pass</span>
            <div className="segmented-control" role="group" aria-label="Gold Pass discount">
              {[0, 10, 15, 20].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  className={`segment-btn segment-btn-sm ${goldPassPercent === pct ? 'active' : ''}`}
                  onClick={() => onChangeGoldPass(pct)}
                >
                  {pct === 0 ? 'None' : `${pct}%`}
                </button>
              ))}
            </div>
          </div>

          <div className="planner-control-group">
            <span className="planner-control-label">Builders</span>
            <div className="segmented-control" role="group" aria-label="Active builders">
              {[5, 6].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  className={`segment-btn segment-btn-sm ${builderCount === cnt ? 'active' : ''}`}
                  onClick={() => onChangeBuilderCount(cnt)}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {hasAnyResource && (
        <div className="planner-strip">
          <div className="planner-block">
            <span className="hero-kpi-kicker">REMAINING RESOURCES &amp; ORES</span>
            <div className="planner-resources-row">
              <ResourceTotalBadge resource="Gold" amount={plannerTotals.Gold} />
              <ResourceTotalBadge resource="Elixir" amount={plannerTotals.Elixir} />
              <ResourceTotalBadge
                resource="Dark Elixir"
                amount={plannerTotals['Dark Elixir']}
              />
              <ResourceTotalBadge
                resource="Builder Elixir"
                amount={plannerTotals['Builder Elixir']}
              />
              <ResourceTotalBadge resource="Shiny Ore" amount={plannerTotals.shinyOre} />
              <ResourceTotalBadge resource="Glowy Ore" amount={plannerTotals.glowyOre} />
              <ResourceTotalBadge
                resource="Starry Ore"
                amount={plannerTotals.starryOre}
              />
            </div>
          </div>

          <div className="planner-block">
            <span className="hero-kpi-kicker">
              ESTIMATED TIME TO MAX ({builderCount} BUILDERS)
            </span>
            <div className="planner-times-row tabular">
              <span>
                Builders:{' '}
                <strong>{formatDuration(plannerTotals.calendarBuilderSeconds)}</strong>
              </span>
              <span>
                Lab: <strong>{formatDuration(plannerTotals.labQueueSeconds)}</strong>
              </span>
              {plannerTotals.petQueueSeconds > 0 && (
                <span>
                  Pets: <strong>{formatDuration(plannerTotals.petQueueSeconds)}</strong>
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="pending-cat-grid">
        {categoryStats
          .filter((cat) => cat.totalCount > 0)
          .map((cat) => (
            <div key={cat.key} className="pending-cat-row tabular">
              <span className="pending-cat-name">{cat.title}</span>
              <span className="pending-cat-val">
                {cat.pendingCount === 0
                  ? 'Maxed'
                  : `${cat.pendingCount} left (${cat.levelsRemaining} lvls)`}
              </span>
            </div>
          ))}
      </div>
    </section>
  );
}
