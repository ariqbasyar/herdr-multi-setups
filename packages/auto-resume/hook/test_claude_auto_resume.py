"""Run: python3 packages/auto-resume/hook/test_claude_auto_resume.py"""
import importlib.util
import os

spec = importlib.util.spec_from_file_location("hook", os.path.join(os.path.dirname(__file__), "claude-auto-resume.py"))
hook = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hook)

env = {"HC_TERMINAL_ID": "t7", "HC_TERMINAL_SOCKET": "/run/user/1000/herdr-core/ariq.sock", "CLAUDE_CONFIG_DIR": "/srv/a"}
start = {"hook_event_name": "SessionStart", "session_id": "s1", "cwd": "/p", "source": "startup"}

kind, path, rec = hook.handle(start, env, now=5, pids=[40, 30])
assert kind == "write" and path.endswith("herdr-auto-resume/ariq/t7.json"), path
assert rec == {"terminal": "t7", "session_id": "s1", "cwd": "/p", "config_dir": "/srv/a", "ancestors": [40, 30], "at": 5}, rec

for reason in ("prompt_input_exit", "logout", "clear"):
    assert hook.handle({"hook_event_name": "SessionEnd", "session_id": "s1", "reason": reason}, env)[0] == "delete"
assert hook.handle({"hook_event_name": "SessionEnd", "session_id": "s1", "reason": "other"}, env) is None  # a signal: keep
assert hook.handle(start, {}) is None  # outside herdr
assert hook.handle({**start, "session_id": None}, env) is None
assert all(p > 1 for p in hook.ancestors())
print("ok")
