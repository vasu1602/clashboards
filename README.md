# Clash Boards — Clash of Clans Player Tracker

A full-stack **React + Vite + Node/Express** web app for tracking Clash of Clans player profiles, Town Hall details, trophies, donations, and unit/hero/equipment upgrade progress.

## Features

- **Player Tag + In-Game API Token Verification**: Players enter their unique `#TAG` and their personal in-game API token (`Settings → More Settings → API Token`), verified via Supercell's `POST /players/{tag}/verifytoken` endpoint (or Demo credentials when running without `COC_API_TOKEN`).
- **Automatic Base Detection & Pending-to-Max Scan**: Automatically detects Town Hall level, total items still pending to max, total upgrade levels remaining, and per-category pending counts across **Heroes**, **Hero Equipment**, **Troops**, **Siege Machines**, **Pets**, **Spells**, and **Builder Base**.
- **Built-in Demo Mode**: Includes 4 sample profiles with demo verification keys (`#2PP` / `CLASH2PP`, `#9Q8V2L0P` / `SHADOW9Q`, `#Y8L0G2CR` / `PEKKA13`, `#P0LY9V8Q` / `GOBLIN11`).

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run in development mode (Express API on `:3001` + Vite frontend on `:5173`):
   ```bash
   npm run dev
   ```

3. *(Optional)* Enable Live Clash of Clans API lookups:
   - Create an API key at [developer.clashofclans.com](https://developer.clashofclans.com/) for your current public IPv4 address.
   - Copy `.env.example` to `.env` and set:
     ```env
     COC_API_TOKEN=your_supercell_api_token_here
     ```
   - Restart `npm run dev`.

4. Production build & run:
   ```bash
   npm run build
   npm start
   ```
