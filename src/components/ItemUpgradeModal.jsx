import React, { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import ItemIcon from './ItemIcon.jsx';
import { getResourceIconUrl } from '../data/cocIcons.js';
import {
  formatDuration,
  getRemainingUpgradeDetails,
} from '../data/upgradeLookup.js';

function ResourceAmount({ amount, resource, showName = false }) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = getResourceIconUrl(resource);

  return (
    <span className="resource-amount tabular" title={resource}>
      {src && !imgFailed && (
        <img
          src={src}
          alt={resource}
          className="resource-icon"
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      )}
      <span>
        {Number(amount || 0).toLocaleString()}
        {showName ? ` ${resource}` : ''}
      </span>
    </span>
  );
}

function OreCostGroup({ shiny, glowy, starry }) {
  const ores = [
    { amount: shiny, name: 'Shiny Ore' },
    { amount: glowy, name: 'Glowy Ore' },
    { amount: starry, name: 'Starry Ore' },
  ].filter((o) => o.amount > 0);

  if (ores.length === 0) return <span>Unavailable</span>;

  return (
    <span className="ore-group">
      {ores.map((o) => (
        <ResourceAmount key={o.name} amount={o.amount} resource={o.name} />
      ))}
    </span>
  );
}

export default function ItemUpgradeModal({
  item,
  townHallLevel,
  builderHallLevel,
  maxTargetMode,
  goldPassPercent = 0,
  onClose,
}) {
  useEffect(() => {
    if (!item) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const details = getRemainingUpgradeDetails(item, goldPassPercent);
  const isBuilder = item.village === 'builderBase';
  const hallLabel = isBuilder
    ? `Builder Hall ${builderHallLevel || 1}`
    : `Town Hall ${townHallLevel}`;
  const targetLabel = maxTargetMode === 'th' ? `${hallLabel} Max` : 'Full Game Max';
  const isMaxed = item.level >= item.maxLevel;
  const titleText = item.displayName || item.name;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-card upgrade-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="upgrade-modal-title-wrap">
            <ItemIcon name={item.name} kind={item.itemKind} item={item} size={48} />
            <div>
              <h3 className="modal-title">{titleText}</h3>
              <p className="upgrade-modal-sub tabular">
                Level {item.level} / {item.maxLevel} · {targetLabel}
                {!details.isEquipment && goldPassPercent > 0
                  ? ` · ${goldPassPercent}% Gold Pass`
                  : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn-outline modal-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {isMaxed ? (
          <div className="status-banner success" style={{ marginBottom: 16 }}>
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div>
                <strong>Maxed for {targetLabel}.</strong> No upgrades remaining at your
                current hall level.
              </div>
              {maxTargetMode === 'th' && item.apiMaxLevel > item.maxLevel && (
                <div style={{ marginTop: 4, color: 'var(--text-secondary)' }}>
                  Higher Town Halls unlock up to Level {item.apiMaxLevel}.
                </div>
              )}
            </div>
          </div>
        ) : !details.hasData ? (
          <div className="empty-state">
            Upgrade cost and time data is not available for {item.name} yet.
          </div>
        ) : (
          <>
            <div className="upgrade-totals">
              <div className="kpi-cell">
                <span className="kpi-label">Levels Remaining</span>
                <span className="kpi-value tabular">{details.steps.length}</span>
              </div>

              {details.isEquipment ? (
                <>
                  <div className="kpi-cell">
                    <span className="kpi-label">Total Ores Needed</span>
                    <div className="upgrade-total-ores">
                      <OreCostGroup
                        shiny={details.totalShiny}
                        glowy={details.totalGlowy}
                        starry={details.totalStarry}
                      />
                    </div>
                  </div>
                  <div className="kpi-cell">
                    <span className="kpi-label">Upgrade Time</span>
                    <span className="kpi-value tabular">Instant</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="kpi-cell">
                    <span className="kpi-label">Total Cost ({details.resource})</span>
                    <div className="kpi-value">
                      <ResourceAmount
                        amount={details.totalCost}
                        resource={details.resource}
                      />
                    </div>
                  </div>
                  <div className="kpi-cell">
                    <span className="kpi-label">Total Time</span>
                    <span className="kpi-value tabular">
                      {formatDuration(details.totalTimeSeconds)}
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className="upgrade-table-wrap">
              <table className="upgrade-table">
                <thead>
                  <tr>
                    <th>Upgrade</th>
                    <th>Cost</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody className="tabular">
                  {details.steps.map((step) => (
                    <tr key={step.toLevel}>
                      <td>
                        Level {step.fromLevel} → {step.toLevel}
                      </td>
                      <td>
                        {details.isEquipment ? (
                          <OreCostGroup
                            shiny={step.shiny}
                            glowy={step.glowy}
                            starry={step.starry}
                          />
                        ) : step.missing ? (
                          'Unavailable'
                        ) : (
                          <ResourceAmount
                            amount={step.cost}
                            resource={details.resource}
                            showName
                          />
                        )}
                      </td>
                      <td>
                        {details.isEquipment
                          ? 'Instant'
                          : step.missing
                            ? '—'
                            : formatDuration(step.timeSeconds)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="modal-actions" style={{ marginTop: 16 }}>
          <button type="button" className="btn-outline" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
