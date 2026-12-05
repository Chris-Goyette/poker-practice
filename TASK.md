# Pot Drill — current task

**Purpose** — What's in progress, what's left to check, and what might come
next. Transient: rewrite freely as work moves on.

**When to reference** — At the start of a session on this project, to pick up
where the last one stopped.

**Ownership** — Work status only. Rules and settled decisions go in
`CLAUDE.md`; usage goes in `README.md`.

## Done: v2.0.0 (2026-12-04)

Split the single-file v1 into `docs/`; added the overhead table with chips for
Pot and Call, the Amounts toggle, the timer menu, pause, per-drill stats, and
home-screen / offline support. Tested in a desktop browser at iPhone sizes
(375×812 and 375×667), light and dark, and offline with the server stopped.

## Done: v2.1.0 (2026-12-04)

Owner installed 2.0.0 on an iPhone 14 Pro Max: works, but table chips too small
to count. 2.1.0 makes table chips about 30% wider and twice as thick, stacks
them in 5s, places each bet beside its seat, and adds tap-to-zoom on any pile.

## Done: v2.2.0 (2026-12-04)

Owner: 2.1 chips better but still crowded. 2.2.0 shrinks the keypad to three
rows (answer shown in the bottom row) and fixes the empty band below the keypad
on the home screen, so the table now fills the felt's full width (about 1.8×
the 2.1 size on a Pro Max).

## Waiting on the owner: check 2.2.0 on the iPhone

- [ ] No empty band below the keypad when opened from the home screen
- [ ] Keypad keys still easy to hit; table chips easy to count
- [ ] Tapping a pile zooms in; tapping again goes back

## Earlier checklist (2.0.0)

Owner confirmed it installs and works. Remaining items, if not yet checked. In Safari, open
https://chris-goyette.github.io/poker-practice/ and check:

- [ ] Add to Home Screen shows the red chip icon and the name "Pot Drill"
- [ ] Opened from the home screen it runs full screen, green strip behind the clock
- [ ] Airplane mode on, open from the home screen: it still works
- [ ] Keypad keys are easy to hit; nothing hides under the notch or home bar
- [ ] Chips on the table are big enough to count comfortably
- [ ] Dark mode (Settings → Display) looks right

## Ideas, not requested yet

From the handoff: speed history over time; difficulty levels (bigger multiway
pots, odd bet sizes, 4-bet pots); a chip-cutting drill (cut a target bet from a
stack); a position quiz (UTG, hijack, cutoff, 3-bet / 4-bet terms). Possibly
full-ring tables.
