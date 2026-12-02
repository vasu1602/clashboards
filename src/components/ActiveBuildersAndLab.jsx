import React, { useEffect, useState } from 'react';
import { Clock, FlaskConical, Hammer, Upload } from 'lucide-react';
import ItemIcon from './ItemIcon.jsx';

function formatLiveRemaining(seconds) {
  const s = Math.max(0, Math.round(seconds));
  if (s <= 0) return 'Completed';
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;

  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  if (mins > 0) return `${mins}m ${secs}s left`;
  return `${secs}s left`;
}

function formatDoneAt(timestampMs) {
  try {
    const dt = new Date(timestampMs);
    const now = new Date();
    const sameDay =
      dt.getFullYear() === now.getFullYear() &&
      dt.getMonth() === now.getMonth() &&
      dt.getDate() === now.getDate();

    const timeStr = dt.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
    if (sameDay) return `Done today at ${timeStr}`;

    const dayStr = dt.toLocaleDateString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    return `Done ${dayStr}, ${timeStr}`;
  } catch {
    return '';
  }
}

function formatSyncedAgo(timestampMs, nowMs) {
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return 'Synced just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `Synced ${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Synced ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `Synced ${days}d ago`;
}

function ActiveUpgradeCard({ item, slotLabel, nowMs }) {
  const remainingSeconds = Math.max(
    0,
    Math.round((item.completesAt - nowMs) / 1000)
  );
  const isDone = remainingSeconds === 0;
  const total = item.totalDurationSeconds || item.timerSeconds || 1;
  const elapsed = Math.max(0, total - remainingSeconds);
  const pct = isDone
    ? 100
    : Math.min(99.5, Math.max(2, Math.round((elapsed / total) * 100)));

  return (
    <div className="active-work-card">
      <div className="active-work-row">
        <ItemIcon
          name={item.name}
          kind={item.itemKind}
          item={item}
          size={44}
        />
        <div className="active-work-body">
          <div className="active-work-top">
            <div className="active-work-title-wrap">
              <span className="active-work-name">{item.name}</span>
              <span className="active-work-level tabular">
                {item.fromLevel > 0
                  ? `Lv ${item.fromLevel} → ${item.toLevel}`
                  : `New Lv ${item.toLevel}`}
              </span>
            </div>
            <span className="active-work-slot tabular">{slotLabel}</span>
          </div>

          <div className="active-work-meta tabular">
            <span className="active-work-category">{item.categoryLabel}</span>
            <span
              className={`active-work-countdown ${isDone ? 'is-done' : ''}`}
            >
              <Clock size={12} aria-hidden="true" />
              <span>{formatLiveRemaining(remainingSeconds)}</span>
            </span>
          </div>

          <div className="progress-track active-work-track">
            <div
              className={`progress-fill ${isDone ? 'is-maxed' : ''}`}
              style={{ width: `${pct}%` }}
            />
          </div>

          {!isDone && (
            <div className="active-work-done-at tabular">
              {formatDoneAt(item.completesAt)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ActiveBuildersAndLab({
  villageData,
  onOpenVillageModal,
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  const active = villageData?.activeUpgrades || {
    homeBuilders: [],
    homeLab: [],
    homePets: [],
    builderBuilders: [],
    builderLab: [],
    totalHomeBuilders: null,
  };

  const hasLiveTimers =
    active.homeBuilders.length > 0 ||
    active.homeLab.length > 0 ||
    active.homePets.length > 0 ||
    active.builderBuilders.length > 0 ||
    active.builderLab.length > 0;

  useEffect(() => {
    setNowMs(Date.now());
    if (!hasLiveTimers) return undefined;
    const timerId = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timerId);
  }, [hasLiveTimers, villageData?.timestamp]);

  if (!villageData) return null;

  const busyHomeBuilders = active.homeBuilders.filter(
    (item) => item.completesAt > nowMs
  ).length;
  const builderStatusBadge = active.totalHomeBuilders
    ? `${busyHomeBuilders} / ${active.totalHomeBuilders} busy`
    : `${active.homeBuilders.length} active`;

  const labItems = [
    ...active.homeLab.map((item, idx) => ({
      item,
      key: `lab-${item.id}-${idx}`,
      slotLabel: 'Laboratory',
    })),
    ...active.homePets.map((item, idx) => ({
      item,
      key: `pet-${item.id}-${idx}`,
      slotLabel: 'Pet House',
    })),
    ...active.builderLab.map((item, idx) => ({
      item,
      key: `bb-lab-${item.id}-${idx}`,
      slotLabel: 'Star Lab',
    })),
  ];

  const busyLabCount = active.homeLab.filter(
    (item) => item.completesAt > nowMs
  ).length;

  return (
    <section
      className="th-progress-panel active-work-panel"
      aria-label="Active Builders and Laboratory Research"
    >
      <div className="th-progress-header active-work-header">
        <div className="active-work-title-group">
          <h3 className="th-progress-kicker">
            ACTIVE BUILDERS &amp; LABORATORY
          </h3>
          <span className="active-work-synced tabular">
            {formatSyncedAgo(villageData.timestamp, nowMs)}
          </span>
        </div>

        <button
          type="button"
          className="btn-outline active-work-update-btn"
          onClick={onOpenVillageModal}
        >
          <Upload size={14} />
          <span>Update JSON</span>
        </button>
      </div>

      <div className="active-work-columns">
        {/* Builders Column */}
        <div className="active-work-col">
          <div className="active-work-col-head">
            <span className="active-work-col-title">
              <Hammer size={15} aria-hidden="true" />
              <span>Working Builders</span>
            </span>
            <span className="active-work-badge tabular">{builderStatusBadge}</span>
          </div>

          {active.homeBuilders.length === 0 && active.builderBuilders.length === 0 ? (
            <div className="active-work-empty">
              All builders are idle (no active construction timers in this JSON).
            </div>
          ) : (
            <div className="active-work-list">
              {active.homeBuilders.map((item, idx) => (
                <ActiveUpgradeCard
                  key={`hb-${item.id}-${item.fromLevel}-${idx}`}
                  item={item}
                  slotLabel={`Builder #${idx + 1}`}
                  nowMs={nowMs}
                />
              ))}
              {active.builderBuilders.map((item, idx) => (
                <ActiveUpgradeCard
                  key={`bb-${item.id}-${item.fromLevel}-${idx}`}
                  item={item}
                  slotLabel={`B.B. Builder #${idx + 1}`}
                  nowMs={nowMs}
                />
              ))}
            </div>
          )}
        </div>

        {/* Laboratory & Research Column */}
        <div className="active-work-col">
          <div className="active-work-col-head">
            <span className="active-work-col-title">
              <FlaskConical size={15} aria-hidden="true" />
              <span>Laboratory &amp; Research</span>
            </span>
            <span className="active-work-badge tabular">
              {busyLabCount > 0 ? 'Researching' : 'Lab Idle'}
            </span>
          </div>

          {labItems.length === 0 ? (
            <div className="active-work-empty">
              Laboratory is idle (no active troop or spell research in this JSON).
            </div>
          ) : (
            <div className="active-work-list">
              {labItems.map(({ item, key, slotLabel }) => (
                <ActiveUpgradeCard
                  key={key}
                  item={item}
                  slotLabel={slotLabel}
                  nowMs={nowMs}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
