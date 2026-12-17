# Auto-resume

After a reboot (or any lost terminal), herdr-core brings each pane back as a shell in its last folder, but Claude Code doesn't come back with it: unlike Codex, it doesn't tell herdr-core how to resume. Auto-resume fills that gap: the pane comes back and, within 20 seconds, `claude --resume <id>` reopens the same conversation in it. Nothing to see otherwise.

## What you see

Nothing of its own, except a toast "Resumed Claude · <terminal> · <folder>" when it restarts one.

## How it behaves

- A Claude Code hook (`hook/claude-auto-resume.py`) runs on SessionStart and SessionEnd.
  - SessionStart, inside a herdr terminal (`HC_TERMINAL_ID`, `HC_TERMINAL_SOCKET` set): writes `~/.local/state/herdr-auto-resume/<hc session>/<terminal>.json` with the session id, folder, `CLAUDE_CONFIG_DIR` and the pids of its ancestors (the terminal's shell among them).
  - SessionEnd with reason `prompt_input_exit`, `logout` or `clear` (the person closed it): deletes the record. Reason `other` (a signal: shutdown, reboot, kill) keeps it.
- The `auto-resume` mod, every 20 s, reads the records on this computer and on every connected machine (each in its own hc session folder) and looks at each record's terminal with `hc get`:
  - the terminal is a shell whose pid is **not** among the record's ancestors: it's a new shell, so the old one is gone (a reboot or lost terminal). It drops the record and types `cd '<folder>' && [env CLAUDE_CONFIG_DIR='<dir>'] claude --resume '<id>'` (`hc send`). The resumed Claude writes a fresh record.
  - the shell is the same one Claude ran in: Claude died some other way while you kept the shell; the record is dropped and nothing is typed.
  - Claude (or anything but a shell) is running there, or the terminal isn't back yet: wait. A record whose terminal stays gone for a week is dropped.
- Each record is acted on once: it is deleted before anything is typed.

## Built from

- `hook/claude-auto-resume.py` (Python 3, standard library only), `hook/test_claude_auto_resume.py`.
- `mods/auto-resume/main.js` (the sweep), `plan.js` (pure decisions: `decide`, `command`, `folder`), `plan.test.mjs`. `mod.json` `{"place":"none"}`; `main-copy` mounts it in the 8 px bottom strip next to `pane-names`.
- Herdr: `exec(..., { on })`, `hc(["machine","ls"|"get"|"send", ...])`, `notify`, `checking()`.
- Install the hook in each Claude account's `settings.json` (for `claude-<name>` wrappers, the one in their `CLAUDE_CONFIG_DIR`):

```json
{ "hooks": {
  "SessionStart": [{ "hooks": [{ "type": "command", "command": "python3 \"/path/to/claude-auto-resume.py\"", "timeout": 10 }] }],
  "SessionEnd":   [{ "hooks": [{ "type": "command", "command": "python3 \"/path/to/claude-auto-resume.py\"", "timeout": 10 }] }]
} }
```

## Watch out

- Only sessions started after the hook is installed have a record. Restart running ones once.
- It resumes when Herdr is open: after a server reboot with the app closed, it happens when you next open Herdr.
- A session with no messages yet can't be resumed (`claude --resume` finds nothing and exits); harmless.
- Trust: in a folder Claude trusts for one session only (your home folder), the resumed Claude asks again.
- Codex resumes on its own through herdr-core (OSC 7577); this leaves it alone.
- Two Claude sessions in one terminal (one after another) keep only the latest record: that's the one resumed.

## Done when

- `python3 hook/test_claude_auto_resume.py` and `node mods/auto-resume/plan.test.mjs` print ok; `herdr-app check` passes.
- Start Claude in a kept terminal, send one message, then `kill -9` its shell and Claude: within ~20 s the terminal shows the same conversation again.
- Exit Claude normally: its record is gone and nothing restarts.
