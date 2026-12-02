import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Clock } from 'lucide-react';
import ItemIcon from './ItemIcon.jsx';
import { getResourceIconUrl } from '../data/cocIcons.js';
import { formatDuration, groupStructuresByName } from '../data/upgradeLookup.js';

function ResourceBadge({ amount, resource }) {
  const [failed, setFailed] = useState(false);
  const src = getResourceIconUrl(resource);

  return (
    <span className="structure-metric tabular" title={resource}>
      {src && !failed && (
        <img
          src={src}
          alt={resource}
          className="structure-res-icon"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      )}
      <span>{Number(amount || 0).toLocaleString()}</span>
    </span>
  );
}

function TimeBadge({ seconds }) {
  if (!seconds || seconds <= 0) return null;
  return (
    <span className="structure-metric structure-time tabular">
      <Clock size={13} aria-hidden="true" />
      <span>{formatDuration(seconds)}</span>
    </span>
  );
}

function StructureGroupCard({ group, defaultExpanded }) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <article className={`structure-card ${expanded ? 'is-expanded' : ''}`}>
      <button
        type="button"
        className="structure-card-header"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
      >
        <div className="structure-header-top">
          <div className="structure-header-left">
            <ItemIcon
              name={group.name}
              kind={group.itemKind}
              item={group.repItem}
              size={44}
            />
            <div className="structure-title-block">
              <div className="structure-title-row">
                <span className="structure-name">{group.name}</span>
                <div className="structure-chips" aria-label="Copy levels">
                  {group.levelChips.map((chip) => (
                    <span
                      key={chip.key}
                      className={`structure-level-chip tabular ${
                        chip.isMaxed ? 'is-maxed' : ''
                      }`}
                    >
                      {chip.text}
                    </span>
                  ))}
                </div>
              </div>
              <div className="structure-subtitle tabular">
                {group.totalCopies}× max {group.maxLevel}
              </div>
            </div>
          </div>

          <div className="structure-header-right">
            {!group.isMaxed ? (
              <div className="structure-totals-inline">
                {group.totalCost > 0 && (
                  <ResourceBadge amount={group.totalCost} resource={group.resource} />
                )}
                <TimeBadge seconds={group.totalTimeSeconds} />
              </div>
            ) : (
              <span className="structure-maxed-label">Maxed</span>
            )}
            <span
              className={`structure-pct tabular ${group.isMaxed ? 'is-maxed' : ''}`}
            >
              {group.percentLabel}
            </span>
            <span className="structure-chevron" aria-hidden="true">
              {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </span>
          </div>
        </div>

        <div className="progress-track structure-progress-track">
          <div
            className={`progress-fill ${group.isMaxed ? 'is-maxed' : ''}`}
            style={{ width: `${group.percent}%` }}
          />
        </div>
      </button>

      {expanded && (
        <div className="structure-rows">
          {group.levelRows.map((row) => {
            const copiesLabel =
              row.copies === 1 ? '1 copy' : `${row.copies} copies`;

            return (
              <div key={row.level} className="structure-level-row">
                <div className="structure-row-left">
                  <ItemIcon
                    name={group.name}
                    kind={group.itemKind}
                    item={row.sampleItem}
                    size={40}
                  />
                  <div className="structure-row-meta">
                    <span className="structure-row-level tabular">
                      Level {row.level}
                    </span>
                    <span className="structure-row-copies tabular">
                      {copiesLabel}
                    </span>
                  </div>
                </div>

                <div className="structure-row-right">
                  {row.isMaxed ? (
                    <div className="structure-row-status-maxed">Max level</div>
                  ) : (
                    <div className="structure-step-stack">
                      {row.steps.map((step, idx) => (
                        <div key={step.toLevel} className="structure-step-row">
                          <span
                            className={`structure-step-arrow tabular ${
                              idx === 0 ? 'is-next' : ''
                            }`}
                          >
                            {idx === 0
                              ? `NEXT → ${step.toLevel}`
                              : `${step.fromLevel} → ${step.toLevel}`}
                          </span>
                          <div className="structure-step-metrics">
                            {step.cost > 0 && (
                              <ResourceBadge
                                amount={step.cost}
                                resource={row.resource}
                              />
                            )}
                            <TimeBadge seconds={step.timeSeconds} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}

export default function StructureGroupList({
  title,
  items,
  goldPassPercent = 0,
  metaText = null,
}) {
  const groups = useMemo(
    () => groupStructuresByName(items, goldPassPercent),
    [items, goldPassPercent]
  );

  if (groups.length === 0) return null;

  let totalUnits = 0;
  let maxedUnits = 0;
  for (const item of items) {
    const cnt = Math.max(1, Number(item.count) || 1);
    totalUnits += cnt;
    if ((Number(item.level) || 0) >= (Number(item.maxLevel) || 0)) {
      maxedUnits += cnt;
    }
  }

  return (
    <div className="section-block">
      <h4 className="section-heading">
        <span>{title}</span>
        <span className="section-meta tabular">
          {metaText || `${maxedUnits} / ${totalUnits} maxed`}
        </span>
      </h4>
      <div className="structure-groups">
        {groups.map((group) => (
          <StructureGroupCard
            key={group.key}
            group={group}
            defaultExpanded={false}
          />
        ))}
      </div>
    </div>
  );
}
