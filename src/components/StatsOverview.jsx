import React from 'react';
import { formatCompact, formatNumber } from '../data/cocCatalog.js';

export default function StatsOverview({ player }) {
  const donationRatio =
    player.donationsReceived > 0
      ? `${(player.donations / player.donationsReceived).toFixed(2)}x ratio`
      : 'This season';

  const activeSuper = (player.troops || [])
    .filter((t) => t.superTroopIsActive)
    .map((t) => t.name);

  const cards = [
    {
      label: 'All-Time Best Trophies',
      value: formatNumber(player.bestTrophies),
      sub:
        Number(player.trophies) > 0
          ? `Current: ${formatNumber(player.trophies)}`
          : 'Home Village record',
    },
    {
      label: 'Season Attacks Won',
      value: formatNumber(player.attackWins),
      sub: `Defenses won: ${formatNumber(player.defenseWins)}`,
    },
    {
      label: 'Season Donations',
      value: formatNumber(player.donations),
      sub: `Received: ${formatNumber(player.donationsReceived)} (${donationRatio})`,
    },
    {
      label: 'Builder Base Trophies',
      value: formatNumber(player.builderBaseTrophies),
      sub: `Best: ${formatNumber(player.bestBuilderBaseTrophies)} · ${player.builderBaseLeague?.name || 'Unranked'}`,
    },
    {
      label: 'Clan Capital Gold',
      value: formatCompact(player.clanCapitalContributions),
      sub: 'Total contributed to clan',
    },
    {
      label: 'Active Super Troops',
      value: String(activeSuper.length),
      sub: activeSuper.length > 0 ? activeSuper.join(', ') : 'None boosted right now',
    },
  ];

  return (
    <section className="stats-grid" aria-label="Additional Player Stats">
      {cards.map((card) => (
        <div key={card.label} className="stat-card">
          <div className="stat-label">{card.label}</div>
          <div className="stat-value tabular">{card.value}</div>
          <div className="stat-sub">{card.sub}</div>
        </div>
      ))}
    </section>
  );
}
