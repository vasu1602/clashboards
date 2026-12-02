import React, { useState } from 'react';
import { formatDuration } from '../data/upgradeLookup.js';

function CategoryProgressRow({ row, metricMode }) {
  const [imgFailed, setImgFailed] = useState(false);

  const isEmpty = row.maxLevels === 0;
  const useTime = metricMode === 'time' && row.supportsTime && row.totalTimeSeconds > 0;
  const pct = isEmpty ? 0 : useTime ? row.timePercent : row.levelPercent;
  const remainingSeconds = Math.max(
    0,
    (row.totalTimeSeconds || 0) - (row.completedTimeSeconds || 0)
  );
  const remainingLevels = Math.max(
    0,
    (row.maxLevels || 0) - (row.currentLevels || 0)
  );

  let subText = 'Not unlocked at this Town Hall';
  if (!isEmpty) {
    if (useTime) {
      const timeLabel =
        remainingSeconds === 0 ? 'Maxed' : `${formatDuration(remainingSeconds)} left`;
      subText =
        row.key === 'builderBase' ? `${row.subtitlePrefix} · ${timeLabel}` : timeLabel;
    } else {
      const levelsLabel =
        remainingLevels === 0
          ? 'Maxed'
          : `${remainingLevels} levels left (${row.currentLevels}/${row.maxLevels})`;
      subText =
        row.key === 'builderBase' ? `${row.subtitlePrefix} · ${levelsLabel}` : levelsLabel;
    }
  }

  return (
    <div className="th-progress-item">
      <div className="th-progress-icon-wrap" aria-hidden="true">
        {!imgFailed ? (
          <img
            src={row.iconUrl}
            alt={row.title}
            className="th-progress-icon"
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <span className="item-thumb-fallback">{row.title.slice(0, 2)}</span>
        )}
      </div>

      <div className="th-progress-body">
        <div className="th-progress-top">
          <span className="th-progress-name">{row.title}</span>
          <span className="th-progress-pct tabular">
            {isEmpty ? '—' : `${pct.toFixed(2)}%`}
          </span>
        </div>

        <div className="th-progress-sub tabular">{subText}</div>

        <div className="progress-track th-progress-track">
          <div
            className={`progress-fill ${!isEmpty && pct >= 100 ? 'is-maxed' : ''}`}
            style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export default function ProgressAtTownHall({
  townHallLevel,
  maxTargetMode,
  categoryBreakdown,
}) {
  const [metricMode, setMetricMode] = useState('time');

  return (
    <section
      className="th-progress-panel"
      aria-label={`Progress at Town Hall ${townHallLevel}`}
    >
      <div className="th-progress-header">
        <h3 className="th-progress-kicker">
          {maxTargetMode === 'th'
            ? `PROGRESS AT TOWN HALL ${townHallLevel}`
            : 'OVERALL GAME PROGRESS'}
        </h3>

        <div className="th-metric-tabs" role="tablist" aria-label="Progress mode">
          <button
            type="button"
            role="tab"
            aria-selected={metricMode === 'time'}
            className={`th-metric-tab ${metricMode === 'time' ? 'active' : ''}`}
            onClick={() => setMetricMode('time')}
          >
            BY TIME
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={metricMode === 'levels'}
            className={`th-metric-tab ${metricMode === 'levels' ? 'active' : ''}`}
            onClick={() => setMetricMode('levels')}
          >
            BY LEVELS
          </button>
        </div>
      </div>

      <div className="th-progress-grid">
        {categoryBreakdown.map((row) => (
          <CategoryProgressRow
            key={row.key}
            row={row}
            metricMode={metricMode}
          />
        ))}
      </div>
    </section>
  );
}
