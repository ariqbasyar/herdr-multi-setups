# main-copy

Herdr's default `main` layout (0.1.21), cloned, with a multi-repo Source Control panel, a Files panel with an editor, an Agents list with unread marks, and pane names that agents can find.

(preview.png: not taken yet)

## What you see

The same sheet look as Herdr's `main`: a 268 px sidebar (Spaces, then Agents, then the machine footer), the tab bar, and the active tab's panes with a 32 px header. The right panel (368 px, hidden until opened) switches between Files and Changes. A blank 8 px strip runs under the panes.

## How it behaves

- Files: [file-explorer](../file-explorer/RECIPE.md) (our fork, with Download…), bare. Cmd-clicking a path in a terminal opens it via `editor-links`.
- Changes: [`repos`](../repos/RECIPE.md).
- Agents: [mark-agents-unread](https://github.com/stefanoginella/herdr-powertools/tree/main/packages/mark-agents-unread) in place of the shipped list.
- The bottom strip hosts [`pane-names`](../pane-names/RECIPE.md) and [`auto-resume`](../auto-resume/RECIPE.md), side by side, drawing nothing.

## Built from

From Herdr's `main` (`herdr-app do layout.clone '{"name":"main","as":"main-copy"}'`), change only these blocks:

- `agents`: `{"mod":"mark-agents-unread"}`.
- `files`: `{"mod":"file-explorer","props":{"bare":true}}`.
- `changes`: `{"mod":"repos", ...}` (it keeps a `was` prop pointing at the gitview block it replaced).
- `work-bottom`: the empty 8 px row gets two blocks, `{"mod":"pane-names"}` and `{"mod":"auto-resume"}` (`resizable: false`).
- Root: `"link_handlers": ["editor-links"]`.

Shipped mods it keeps: `sheet-side` (top, spaces, foot), `sheet-tabs`, `sheet-pane`.

## Watch out

- Needs these installed: repos, pane-names, auto-resume, file-explorer (this repo); gitview, editor-links, file-editor, git-diff, mark-agents-unread (their authors' repos).
- Installed as a symlink: a Herdr action that rewrites the layout file (`layout.set`) may replace the link with a plain file. Re-run `install.sh` after moving it back.

## Done when

- Settings > Look shows `main-copy`, and switching to it shows the sidebar, tabs and panes as in `main`.
- Files and Changes open in the right panel; Changes lists every repo in the space.
- The Agents list shows unread marks; renaming a pane is visible to `hc`.
