# Working in herdr-multi-setups

This repo is the source of a personal Herdr setup. Herdr reads
`~/.config/herdr-app`; `install.sh` symlinks this repo's packages there, so
editing a file here changes the running app within a second.

If `.private.AGENTS.md` exists here, read it too: the owner's machines,
accounts and servers. It is gitignored; never copy its contents into a
tracked file, a commit message or anything published.

## Where things are

- `packages/<name>/` is one feature. It holds `RECIPE.md` (the brief to
  rebuild it, in Herdr's gallery format), `preview.png` when there is one,
  and the files laid out like Herdr's home: `mods/<name>/`, `layouts/<name>.json`.
- New feature: a new `packages/<name>/`, no `herdr-` prefix (the mod folder
  name is the mod's id in Herdr). Then run `./install.sh`.
- Third-party mods are linked from `README.md`, never copied here, unless we
  change their code; then the copy keeps their LICENSE and NOTICE and is
  marked as theirs.

## The Herdr API

`~/.config/herdr-app/AGENTS.md` is Herdr's own manual (layouts, mods,
commands), and `herdr.d.ts` / `gpui-kit.d.ts` there are the API truth.
Herdr rewrites those files on every start: read them, don't edit or copy them.

## Before calling a change done

- `herdr-app check ~/.config/herdr-app/mods/<name>` passes.
- `herdr-app status` shows no errors.
- Pure logic has a `*.test.mjs` next to it: `node packages/<p>/mods/<m>/<file>.test.mjs`.
- `RECIPE.md` still matches the real files.

## Commits

Author `Muhammad Ariq Basyar <ariqbasyar2@gmail.com>`, GPG-signed. No AI
attribution of any kind in commits or PRs. Ask before pushing.
