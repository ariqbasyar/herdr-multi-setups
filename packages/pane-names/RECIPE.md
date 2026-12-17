# Pane names

Makes a pane's name and its herdr-core terminal's name mean the same thing. Rename a pane from the right-click menu and agents can find that terminal by name with `hc`. Start a terminal with `hc run --name api-1` and attach to it, and the pane shows "api-1". It draws nothing.

## What you see

Nothing of its own. The effect shows in the pane header (the shipped `sheet-pane` prints `panes()[i].name` when set) and in `hc`.

## How it behaves

- Every 4 s it reads `hc ls --json` and compares each pane with the terminal it stands for.
- The terminal a pane stands for: its own terminal, unless that is a shell whose foreground program is `hc attach <t>`; then it is `<t>` (by address or name). Detached, it is the shell again.
- Pane renamed (its name changed since last seen): the terminal gets the label `name=<slug>`. The slug is lowercase a-z 0-9 - _, at most 32 characters ("Perf Review" → `perf-review`). If that name is taken, it tries `-2` to `-5`.
- Terminal has a real name (`hc run --name`) that changed since last seen and the pane's name differs: the pane is renamed to it.
- Only changes are synced, so clearing a pane's name doesn't bring an old one back.

## Built from

- `mods/pane-names/main.js` (the view and the sync), `names.js` (pure helpers: `slug`, `address`, `attached`), `names.test.mjs` (`node names.test.mjs` prints ok).
- `mod.json`: `{"place":"none"}`. Mount it in any always-present block; `main-copy` uses the 8 px bottom margin (`work-bottom`), so it costs no space.
- Herdr: `panes()`, `run("pane.rename")`, `hc(["ls"|"get"|"label", ...])`, `checking()`.

## Watch out

- hc can't rename a terminal after start (no `hc rename`). A pane rename only sets a `name` label: find it with `hc ls --label name=x` or `hc get`; plain `hc ls`, `hc attach x` and the NAME column still show the start name.
- `hc ls --json` doesn't include labels other than `where`, so the label direction is write-only.
- Remote panes carry a `machine/` prefix on pane ids; terminal addresses need the same prefix for `hc`.
- It reads every pane, including colleagues' on a shared server session: their `--name` terminals name their panes too.
- `hc get` runs for shell panes only when a named terminal exists or the pane was renamed.

## Done when

- Rename a pane "Perf Review": within 5 s `hc ls --label name=perf-review` lists its terminal.
- In a pane's shell, `hc run --bg --keep --name api-1 -- claude && hc attach api-1`: the header shows "api-1".
- Detach (Ctrl+\) and rename the pane: the label lands on the shell, not on api-1.
- `node mods/pane-names/names.test.mjs` prints ok; `herdr-app check` passes.
