import React, { useState } from 'react';
import { getItemIconUrl } from '../data/cocIcons.js';

export default function ItemIcon({ name, kind, item = null, size = 44, className = '' }) {
  const [failed, setFailed] = useState(false);
  const src = getItemIconUrl(name, kind, item);

  const initials = (name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div
      className={`item-thumb ${kind || ''} ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {src && !failed ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="item-thumb-fallback">{initials}</span>
      )}
    </div>
  );
}
