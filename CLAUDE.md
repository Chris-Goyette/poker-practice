# Pot Drill — project rules

**Purpose** — The durable facts about this project: what it is, the rules that
must keep holding, and decisions already made. Read by every Claude Code session
started in this folder.

**When to reference** — Before changing anything in `docs/`, `tests/` or
`tools/`, and before publishing.

**Ownership** — Invariants, architecture and settled decisions only. What's in
progress or next goes in `TASK.md`. How to use and run the app goes in
`README.md`. Cross-project rules live in the dev CLAUDE.md (`~/dev/CLAUDE.md`).

## What it is

A practice app for live-poker table math: counting the pot from chips, amount to
call, bet sizing, pot odds, outs and chip stacks. Vanilla HTML, CSS and JS
modules in `docs/`, no build step, no dependencies. Installed on the owner's
iPhone home screen from GitHub Pages and used offline (casinos often have no
signal).

**Design principle:** calm, low-pressure practice first, speed second. The timer
is a tool the user controls, never a punishment. Feedback copy stays
matter-of-fact and encouraging. Weigh every change against this.

## Invariants

1. **Chips drawn must add up to the answer.** In Pot questions, bets in front of
   seats plus the pot in the middle equal the answer. In Call questions, the
   villain's chips minus yours equal the answer. `tests/drill.test.mjs` checks
   this on thousands of random questions; run `node --test` after any change to
   `generators.js` or `chips.js`.
2. **With Amounts off, Pot narration never states a dollar figure** (the stakes
   line aside). The user counts from the chips. Each narration line carries a
   plain version `t` and an amounts version `ta`.
3. **Every change to a file in `docs/` bumps `VERSION`** in both `docs/sw.js`
   and `docs/js/app.js`, or phones keep serving the old copy. A new file in
   `docs/` must also be added to `FILES` in `sw.js`. The tests check all three.
4. **All paths are relative** (`js/app.js`, not `/js/app.js`): the site is
   served from `/poker-practice/`, not the domain root.
5. **Nothing loads from the internet at runtime.** Fonts are self-hosted in
   `docs/fonts/`. No CDNs, no analytics.
6. **Stats and settings stay in localStorage on the device.** Keys:
   `potdrill-best`, `potdrill-timer`, `potdrill-amounts`, `potdrill-stats`.
   Every access is wrapped so blocked storage never breaks the app.
7. **No personal notes in the repo.** It is public. `handoff/` stays in
   `.gitignore`.
8. **No chip pile on the table touches another pile, a seat, the dealer button
   or the edge.** `layoutTable()` in `table.js` places bets next to their seat,
   slides the pot to free space, and steps the chip size down (from
   `CHIP_SIZES[0]`) only for a table that would not otherwise fit. A test checks
   this; `node tests/layout-check.mjs` prints how often smaller chips are used
   (about 2% at size 18).

## Decisions (settled 2026-12-04, don't relitigate)

- **Hosting:** public repo `Chris-Goyette/poker-practice` on the owner's
  *personal* GitHub account, published with GitHub Pages from `main` / `docs/`.
  This is the one exception to the dev CLAUDE.md rule that `~/dev` projects use
  the work GitHub account and private repos: it is a personal project, and free
  Pages needs a public repo. Remote URL embeds the username:
  `https://Chris-Goyette@github.com/Chris-Goyette/poker-practice.git`.
- **Commit email** for this repo only is the personal account's GitHub noreply
  address (set with `git config` locally), so the work email address is not
  published in public commit history.
- **6-max only** (UTG, HJ, CO, BTN, SB, BB). Full ring is a possible later addition.
- **Casino-standard chip colours:** $1 white, $5 red, $25 green, $100 black.
- **Stats persist on the device** (per-drill answered / correct / time on correct answers).
- **Which drills use the table:** Pot and Call. Bet size and Pot odds state the
  pot in text, because they drill the math, not the counting. Chips keeps its
  own large side stacks.
- **Chip breakdown** (`chips.js`): greens only from $50, blacks only from $200,
  so small bets stay in reds and whites.
- **Table chips are stacked in 5s** (`TABLE_STACK`) and drawn thick
  (`LOOK_TABLE`), after the owner found the v2.0 chips too small to count on an
  iPhone 14 Pro Max (2026-12-04). Count = full stacks × 5 + the short one.
  Tapping a pile opens a zoomed view of the same stacks. The Chips drill keeps
  stacks up to 20 with a gap every 5.
- **Table layout:** the Pot drill always draws BTN at the bottom (a fixed layout
  helps learn positions); Call draws you at the bottom.
- **Compact keypad** (2026-12-04, 2.2.0): digits in two rows of five, then
  delete / typed answer / Check. The owner asked for more room for the table.
- **Full-screen height** comes from `setAppHeight()` in `app.js` (CSS var
  `--app-h`). On the home screen iPhone reports a viewport shorter than the
  screen, which left an empty band under the keypad in 2.0 and 2.1. Do not go
  back to `height: 100%` with safe-area padding on `:root`.
- **Service worker:** off on localhost unless the URL contains `?sw` (otherwise
  its saved copies hide edits during development). Cache-first with versioned
  cache names.

## Architecture

`generators.js` returns plain question objects (see the comment at its top) and
touches no page elements, so the tests import it under Node. `table.js` and
`chips.js` turn data into SVG text. `app.js` owns all state and the page.

## Known open items

See `TASK.md`.
