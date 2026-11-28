# Boundary — Bold Red Cricket

An original demo rebuild of a bold red cricket website, brand **"Boundary"**.

## Honest source note

This site is a **faithful interpretation, not a frame-by-frame copy**. Its source is
Facebook reel 24, **"YES, EVEN A CRICKET WEBSITE CAN LOOK LIKE THIS"** (42k views),
from the page **"Umair Web app developer"**. Only the reel's **cover frame** was visible —
a red cricket site with a ball, a pitch and the score **"138"** — because Facebook's
login wall blocked watching the video itself. The layout, colours, teams, players and
all content here are original work written for this project; no one else's code or
assets were copied. All data on the site is clearly labelled **demo data**.

## Features

- **Live scoreboard (demo match)** — starts at **138/4 after 15.2 overs**, exactly
  like the cover frame. Score, wickets, overs, run rate, both batsmen (runs/balls,
  4s/6s), bowler figures (overs, runs, wickets, maidens, economy) and the current
  partnership.
- **Simulate ball** — advances the match ball by ball with realistic outcomes
  (dot, 1, 2, 4, 6, wicket) and appends a commentary line for every ball
  ("FOUR! Driven through cover…"). **Simulate over** bowls six balls at once.
- **Ball-by-ball display** — the current over as dots/numbers/W, plus a history of
  completed overs.
- **Innings switch** — when 10 wickets fall or 20 overs are completed, the second
  innings starts with a target to chase (first-innings total + 1). When the chase
  ends, a result banner shows the winner (by runs or by wickets) or a tie.
- **Reset match** — restores the opening 138/4 state.
- **Match center** — teams, venue, toss info, status and current partnership.
- **Players** — stats (matches, runs, average, strike rate), sortable by column.
- **Points table** — league standings (played, won, lost, points, NRR), sortable.
- **Fixtures** — upcoming demo matches with dates and venues, filterable by team.
- **News** — four demo articles with headlines and excerpts.
- **Bilingual EN/AR** — language toggle in the nav, `dir="rtl"` in Arabic, preference
  saved in `localStorage`.
- **Persistence** — match state is saved in `localStorage`, so a refresh keeps the score.
- **Visuals** — CSS/SVG only; no external photos or images.

## Stack

React 19 + TypeScript + Vite + Tailwind CSS v4, `@phosphor-icons/react`.

## Run

```bash
npm run build   # tsc + vite
npm run dev     # local dev server
```

`node_modules` is a symlink to the shared template modules (no `npm install` needed).
