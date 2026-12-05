# Pot Drill

**What it is:** a phone app for drilling live-poker table math (counting the pot from the chips, amount to call, bet sizing, pot odds, outs, chip stacks) until it's automatic. It installs on an iPhone home screen and works offline.
**Use it:** open https://chris-goyette.github.io/poker-practice/ in Safari, then Share → Add to Home Screen.
**Run it on this computer:** `python -m http.server 8765 --directory docs`, then open http://localhost:8765.
**Change it:** edit the files in `docs/`, run `node --test`, bump `VERSION` in both `docs/sw.js` and `docs/js/app.js`, commit, push. GitHub Pages republishes in a minute or two.

---

## What's in here

```
poker-practice/
├── docs/                  the app; GitHub Pages publishes exactly this folder
│   ├── index.html         page layout and the Shortcuts / Stats sheets
│   ├── styles.css         all styling, light and dark mode
│   ├── js/
│   │   ├── app.js         the screen: keypad, timer, pause, menus, stats sheet
│   │   ├── generators.js  makes every question (and the table scene for Pot / Call)
│   │   ├── table.js       draws the overhead table, seats and bets
│   │   ├── chips.js       turns amounts into chips and draws the stacks
│   │   ├── stats.js       per-drill stats saved on the phone
│   │   └── util.js        small shared helpers
│   ├── sw.js              service worker: saves the app on the phone for offline use
│   ├── manifest.webmanifest  home-screen name, icon and colours
│   ├── fonts/             self-hosted fonts and their licences
│   └── icons/             home-screen icons (made by tools/make_icons.py)
├── tests/drill.test.mjs   automated checks; run with `node --test`
├── tests/layout-check.mjs prints how the table layout copes across many random tables
├── tools/make_icons.py    redraws the icons (needs Pillow)
├── .claude/launch.json    lets a Claude Code session start the local server
├── CLAUDE.md              durable facts and rules for working on this
└── TASK.md                what's in progress and what's next
```

`handoff/` (the original chat handoff and the v1 single-file app) is kept on this
computer only. It is in `.gitignore` because it holds personal notes and this
repository is public.

## Drills

| Drill | What it asks | Counts as right |
|---|---|---|
| Pot | Overhead table after preflop (or after a flop bet). Count the chips: what's the pot? Chips are stacked in 5s; tap any pile to zoom in. | exact |
| Call | You're facing a raise; your chips and theirs are on the table. How much more to call? | exact |
| Bet size | Pot of $20–$300; bet ½, ⅓, ⅔, ¾ or pot | within $2 or 5% |
| Pot odds | Equity needed to call a bet of ⅓ to 2× pot | within 3 points |
| Outs | Rule of 2 and 4 for common draws | within 4 points |
| Chips | 2–3 stacks of $1/$5/$25/$100 chips. Count the total. | exact |
| Mix | Weighted random across all of them | |

**Amounts** (top bar) labels the chips with dollar amounts and puts them in the
narration, for when you want the counting done for you. Off by default.

**Timer** opens a menu: 5, 10, 15, 20, 30 seconds or off. Pot questions get 5
extra seconds. **Pause** (top right of the table) freezes the countdown; the app
also pauses itself when you switch apps or open a sheet.

**Stats** shows per-drill answered, accuracy and average time (correct answers
only, paused time excluded). Saved on the phone only; Reset needs two taps.

## Updating the app on your phone

The phone keeps a saved copy so it works without signal. After a new version is
pushed, open the app once while online and it fetches the update in the
background; the next time you open it, you're on the new version.
