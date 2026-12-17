# herdr-multi-setups

My [Herdr](https://herdr.dev) setup for running many coding agents (Claude Code, Codex, OpenCode) on this computer and on SSH servers, across many repos at once.

## What's here

In `packages/` (mine, except the one marked fork):

| Package | What it does |
|---|---|
| [`repos`](packages/repos/RECIPE.md) | A VS Code-style Source Control panel: every git repo and worktree under the space's terminal folders, each collapsible, with stage, unstage, discard and commit. Hide repos you don't care about, per space. |
| [`pane-names`](packages/pane-names/RECIPE.md) | Keeps a pane's name and its `hc` terminal's name in step: rename a pane and agents can find it with `hc`; start `hc run --name x` and the pane shows `x`. |
| [`auto-resume`](packages/auto-resume/RECIPE.md) | After a reboot, Claude Code comes back in its panes with the same conversation (`claude --resume`), on this computer and on servers. A Claude hook plus a small mod. |
| [`file-explorer`](packages/file-explorer/RECIPE.md) (fork) | Stefano Ginella's [file-explorer](https://github.com/stefanoginella/herdr-powertools/tree/main/packages/file-explorer) (Apache-2.0, see its `LICENSE` and `NOTICE`), plus **Download…** in the right-click menu: pick a folder on this computer and the files or folders are copied there, from remote machines too. |
| [`layout`](packages/layout/RECIPE.md) | `main-copy`: Herdr's `main` layout with the panels above and the community mods below wired in. |

Not mine, installed from their authors (follow their install steps):

| Mod | From | Used for |
|---|---|---|
| gitview (and its `gitview-*` helpers) | [ChmaraX/herdr-gitview](https://github.com/ChmaraX/herdr-gitview) | The git engine `repos` runs on. Required by `repos`. |
| file-editor, editor-links | [stefanoginella/herdr-powertools](https://github.com/stefanoginella/herdr-powertools/tree/main/packages) | Open a clicked path in an editor pane. |
| git-diff | [stefanoginella/herdr-powertools](https://github.com/stefanoginella/herdr-powertools/tree/main/packages/git-diff) | The diff pane `repos` opens a file in. |
| go-to-file | [stefanoginella/herdr-powertools](https://github.com/stefanoginella/herdr-powertools/tree/main/packages/go-to-file) | `Cmd+O` fuzzy file search (needs `rg` on each machine). |
| mark-agents-unread | [stefanoginella/herdr-powertools](https://github.com/stefanoginella/herdr-powertools/tree/main/packages/mark-agents-unread) | The Agents sidebar with unread marks and pins. |

## Install

1. Install Herdr and the mods in the second table.
2. Clone this repo anywhere and run `./install.sh`. It symlinks each package's `mods/<name>/` and `layouts/<name>.json` into `~/.config/herdr-app` (or `$HERDR_APP_HOME`), so edits here apply live. It never replaces a real file: move yours away first.
3. In Herdr, Settings > Look, pick the `main-copy` layout.

## License

MIT, see [LICENSE](LICENSE), except `packages/file-explorer/`, which is Apache-2.0 (a fork; see its `LICENSE` and `NOTICE`).
