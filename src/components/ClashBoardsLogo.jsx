import React from 'react';

export default function ClashBoardsLogo({ size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Castle-crowned shield outline */}
      <path
        d="M6 6H10V8.5H13.5V6H18.5V8.5H22V6H26V15.5C26 21.6 21.6 26.5 16 28.5C10.4 26.5 6 21.6 6 15.5V6Z"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Ascending board / upgrade progress bars */}
      <rect x="10.5" y="17.5" width="2.8" height="4.5" rx="1" fill="var(--accent)" />
      <rect x="14.6" y="14.5" width="2.8" height="7.5" rx="1" fill="var(--accent)" />
      <rect x="18.7" y="12" width="2.8" height="10" rx="1" fill="var(--accent)" />
    </svg>
  );
}
