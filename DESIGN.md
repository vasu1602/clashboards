# Clash Boards — Design System (`DESIGN.md`)

## 1. Color Palette (Strict Tokens Only)

All colors must come exclusively from these CSS custom properties in `src/index.css`. No other colors, gradients, glows, neon effects, colored shadows, or multicolored icons/cards are permitted.

| Token | Light Mode (`:root`) | Dark Mode (`[data-theme='dark']`) | Usage |
| --- | --- | --- | --- |
| `--bg-page` | `#FAFAF9` | `#111110` | Page background and subtle inset containers |
| `--bg-surface` | `#FFFFFF` | `#1C1917` | Cards, panels, modals, header bar |
| `--border` | `#E7E5E4` | `#292524` | All thin `1px` borders and dividers |
| `--text-main` | `#1C1917` | `#F5F5F4` | Primary headings, labels, values, default icons |
| `--text-secondary` | `#57534E` | `#A8A29E` | Supporting copy, subtitles, metadata |
| `--accent` | `#736F6F` | `#736F6F` | Primary buttons, text links, active states, progress fills |
| `--text-on-accent` | `#FFFFFF` | `#FFFFFF` | Text inside `--accent` buttons and active tabs |
| `--success` | `#15803D` | `#22C55E` | Success status messages and live/verified indicators |
| `--error` | `#B91C1C` | `#EF4444` | Error status messages and validation alerts |
| `--progress-fill` | `#B869B8` | `#B869B8` | In-progress bar fill (`< 100%`) |
| `--progress-maxed` | `#4FE385` | `#4FE385` | Maxed item/category bar fill (`100%` / maxed for Town Hall or game) |

Note: White (`#FFFFFF`) is used for text inside `--accent` primary buttons. No other hardcoded hex, `rgb()`, `rgba()`, or gradient values are allowed anywhere in `src/` or `index.html`.

---

## 2. Typography

- **Single Font Family:** `'IBM Plex Sans', -apple-system, BlinkMacSystemFont, sans-serif`
- **Tabular Numerals:** Apply `font-variant-numeric: tabular-nums` for `#TAG`s, IP addresses, trophies, and upgrade level ratios (`85/85`).
- **Type Scale & Weights:**
  - Page / Brand Title: `20px`, weight `700`
  - Hero / Verification Heading: `24px`, weight `700`, line-height `1.25`
  - Section Heading: `18px`, weight `600`
  - Card Title / Unit Name: `14px–16px`, weight `600`
  - Body / Input Text: `14px–16px`, weight `400–500`
  - Supporting / Meta Caption: `12px–13px`, weight `400–500`, `--text-secondary`

---

## 3. Spacing, Layout & Radius

- **8px Grid:** All padding, gaps, and margins use multiples of `8px` (`8px`, `16px`, `24px`, `32px`, `40px`, `48px`).
- **Corner Radius:** Uniform `8px` (`--radius: 8px`) across cards, modals, buttons, inputs, and thumbnails.
- **Borders & Elevation:** `1px solid var(--border)` with flat surfaces (no drop shadows or glows).
- **Responsive Targets:**
  - Desktop max container width: `1120px` centered with `24px–32px` padding.
  - Mobile (`390×844`): Header fits cleanly without bloated multi-line stacking; all interactive controls have at least `40px–44px` tap targets; verification form + primary button fit comfortably on screen; zero horizontal overflow.

---

## 4. Components & Interaction Rules

- **Buttons:** One primary filled button (`--accent` background, `#FFFFFF` text) per view. All secondary actions are outlined (`#FFFFFF` background, `1px solid var(--border)`, `--text-main` text) or plain text links (`--accent`).
- **Icons:** `lucide-react` outline icons only, rendered in `currentColor` (`--text-main`, `--text-secondary`, or semantic `--success` / `--error` for status messages), used sparingly where they clarify meaning. Real Clash of Clans unit/Town Hall artwork is kept clean inside `8px` framed thumbnails.
- **No Decoration Clutter:** No unnecessary status pills, numbered step circles, emojis, gradients, or nested decorative boxes.
- **Motion:** Subtle `150ms ease` transitions on borders, background, and opacity only.
