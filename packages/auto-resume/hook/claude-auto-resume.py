#!/usr/bin/env python3
"""Claude Code hook for auto-resume (herdr-multi-setups).

SessionStart: remember which Claude session runs in which herdr terminal.
SessionEnd:   forget it when the person ended the session on purpose.

Records: ~/.local/state/herdr-auto-resume/<hc session>/<terminal id>.json
The `auto-resume` mod reads them after a reboot and types the resume command
into terminals that came back as a plain shell.

Silent and always exits 0: a hook must never get in Claude's way.
"""
import json
import os
import subprocess
import sys
import time

# SessionEnd reasons that mean the person closed it themselves. Anything else
# (a signal: shutdown, reboot, a killed terminal) keeps the record.
DELIBERATE = {"prompt_input_exit", "logout", "clear"}


def record_path(env):
    terminal = env.get("HC_TERMINAL_ID")
    socket = env.get("HC_TERMINAL_SOCKET")
    if not terminal or not socket:
        return None  # not inside a herdr terminal
    session = os.path.basename(socket)
    session = session[: -len(".sock")] if session.endswith(".sock") else session
    root = os.path.join(os.path.expanduser("~"), ".local", "state", "herdr-auto-resume", session)
    return root, os.path.join(root, f"{terminal}.json")


def ancestors(pid=None, limit=12):
    """This process's ancestors' pids (not 1). The terminal's shell is one of
    them; after a reboot that shell is a new process, which is how the mod
    tells a reboot from Claude merely dying in a live shell."""
    out, pid = [], pid or os.getpid()
    for _ in range(limit):
        try:
            pid = int(subprocess.run(["ps", "-o", "ppid=", "-p", str(pid)], capture_output=True, text=True, timeout=2).stdout.strip() or 0)
        except Exception:
            break
        if pid <= 1:
            break
        out.append(pid)
    return out


def handle(event, env, now=None, pids=None):
    """Returns ("write", path, record), ("delete", path, None) or None."""
    where = record_path(env)
    if not where or not event.get("session_id"):
        return None
    root, path = where
    name = event.get("hook_event_name")
    if name == "SessionStart":
        return ("write", path, {
            "terminal": env["HC_TERMINAL_ID"],
            "session_id": event["session_id"],
            "cwd": event.get("cwd") or os.getcwd(),
            "config_dir": env.get("CLAUDE_CONFIG_DIR") or None,
            "ancestors": pids if pids is not None else ancestors(),
            "at": int(now if now is not None else time.time()),
        })
    if name == "SessionEnd" and event.get("reason") in DELIBERATE:
        return ("delete", path, None)
    return None


def main():
    try:
        event = json.load(sys.stdin)
        if os.environ.get("AUTO_RESUME_DEBUG"):
            with open(os.path.expanduser(os.environ["AUTO_RESUME_DEBUG"]), "a") as f:
                f.write(json.dumps({"event": event, "terminal": os.environ.get("HC_TERMINAL_ID")}) + "\n")
        act = handle(event, os.environ)
        if not act:
            return
        kind, path, rec = act
        if kind == "write":
            os.makedirs(os.path.dirname(path), exist_ok=True)
            tmp = path + ".tmp"
            with open(tmp, "w") as f:
                json.dump(rec, f)
            os.replace(tmp, path)
        elif os.path.exists(path):
            # Only forget it if it is still this session's record.
            with open(path) as f:
                if json.load(f).get("session_id") == event.get("session_id"):
                    os.remove(path)
    except Exception:
        pass


if __name__ == "__main__":
    main()
