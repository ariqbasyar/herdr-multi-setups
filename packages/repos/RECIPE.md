# Repos

A VS Code-style Source Control panel for a space that holds many repos. Every git repo and worktree under the space's terminal folders is one collapsible section with its branch, change count, a commit box, and its changed files with stage, unstage and discard. No `cd` into each repo.

(preview.png: not taken yet)

## What you see

- A 36 px header, "Source Control" in 13 px semibold, a muted "N hidden" toggle when repos are hidden, and a ↻ refresh button. Background `chrome`, 1 px `border` line under the header.
- One section per repo, in a scrolling list. Its 30 px head: ▾/▸, the repo name (semibold; `dim` when hidden), the branch (11 px `muted`), a change-count pill (`raised`), and × to hide (+ to show again).
- Open, a section shows a commit box (Textarea, 28 px tall, rounded 6) and a button: "Commit" when something is staged, else "Commit all". It is `solid` only when there is a message and changes.
- Then each git section ("Staged (2)", "Changes (5)", "Conflicts", ...) as an 11 px semibold `muted` title, and 24 px file rows: name, its folder (11 px `dim`, max 110 px), `+adds` in `ansi2`, `−dels` in `ansi1`, a stage (+) or unstage (−) button, discard (↺), and the status letter (M `blocked`, A/U `ansi2`, D `ansi1`, R `ansi4`).
- Empty: "Looking for repos…" while scanning, else "No git repos found under this space's terminal folders."

## How it behaves

- Repos are found from the active space's terminal folders (`panes()` cwd): each folder's own repo (`git rev-parse --show-toplevel`) plus repos up to 3 levels below it (`find`), skipping node_modules, .venv, venv, Library, vendor, target, dist, .cache and .next. A home folder is never scanned below.
- Works on remote spaces: every call runs on the space's machine (`exec(..., { on })`).
- Status refreshes on a timer and on ↻. Results are cached per set of folders and shared by every copy, so switching spaces shows the last status at once while a fresh one loads.
- Discard asks first: ↺ turns into a red "Discard?" that must be clicked.
- Clicking a file opens its diff in the `git-diff` pane beside the focused pane (or focuses the one already open), through shared `git-diff.open`.
- Hidden repos (`shared("repos.hidden")`) and folded sections (`repos.collapsed`) are kept per space (key: space id, machine, repo path), so a repo can be wanted in one space and hidden in another.

## Built from

- `mods/repos/main.js`, one `View`. `mod.json`: `{"place":"none"}`; the layout puts it in the Changes slot.
- Git runs through gitview's engine: `mods/gitview/config.json` names the binary, called as `<bin> json <op> ...` (status, stage, unstage, discard, commit). At most 2 engine calls run at a time.
- Herdr: `spaces()`, `panes()`, `focused()`, `exec`, `readTextFile`, `appHome`, `shared`/`setShared`, `run("pane.split" | "pane.focus")`, `theme()`.
- gpui-base: `v_flex`, `h_flex`, `TextareaState`, `Textarea`.

## Watch out

- Needs [gitview](https://github.com/ChmaraX/herdr-gitview) installed, and [git-diff](https://github.com/stefanoginella/herdr-powertools/tree/main/packages/git-diff) for the click-to-diff.
- A refresh started in one space must not write its results into another: results are keyed by folder set, not by "current space".
- Too many engine calls at once hit exec limits; keep the queue at 2.

## Done when

- A space whose terminals sit above several repos lists each one, with branch and count.
- Stage, unstage, discard (after confirming) and commit change the repo, and the list follows.
- × hides a repo in this space only; "N hidden" brings it back.
- Switching spaces shows the cached list at once.
- Clicking a file opens its diff beside the terminal.
