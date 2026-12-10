// Repos: a VS Code-style Source Control list. Every git repo and worktree
// found under the active space's terminal folders is a collapsible section
// (branch, count, commit box, changed files with stage / unstage / discard).
// A repo can be hidden (the x), and the choice is kept. Git itself is
// gitview's engine (`herdr-gitview json ...`), so gitview must be installed.

import { View, div } from "gpui-kit";
import { v_flex, h_flex, TextareaState, Textarea } from "gpui-base";
import { spaces, panes, focused, run, exec, appHome, readTextFile, home, theme, window, shared, setShared, checking, notify } from "herdr";

const SKIP = ["node_modules", ".venv", "venv", "Library", "vendor", "target", "dist", ".cache", ".next"];
const HOME_RE = /^\/(home|Users)\/[^/]+\/?$/;
const LETTER = { M: "blocked", A: "ansi2", U: "ansi2", D: "ansi1", R: "ansi4" };

let config = null;
async function engine() {
  if (!config) {
    const text = await readTextFile(`${appHome()}/mods/gitview/config.json`);
    if (!text) throw new Error("gitview isn't installed");
    config = JSON.parse(text);
  }
  return config;
}

// One `herdr-gitview json <op>` call: resolves with its object, rejects with its error.
async function gv(args) {
  const cfg = await engine();
  const r = await exec(cfg.bin, ["json", ...args]);
  let out = null;
  try { out = JSON.parse(r.stdout); } catch { /* reported below */ }
  if (r.code !== 0 || !out || out.error) throw new Error(out?.error ?? (r.stderr || r.stdout || `exit ${r.code}`).trim());
  return out;
}

const onArgs = (on) => (on ? ["--on", on] : []);
const base = (p) => p.replace(/\/+$/, "").split("/").pop();

// Shared by every copy and kept across space switches: the repo records
// (their last status shows at once while a fresh one loads) and the lists
// found per set of folders. Engine calls run MAX at a time: one status is a
// dozen git calls, and herdr-core on another machine takes 16 at once.
const store = (globalThis[Symbol.for("herdr.repos.v1")] ??= { lists: new Map(), live: new Map(), waiting: [], running: 0 });
store.lastCwd ??= new Map(); // a space's last known terminal folder (kept across copies)
const MAX = 2;
function limited(fn) {
  return new Promise((resolve, reject) => {
    const go = () => {
      store.running++;
      fn().then(resolve, reject).finally(() => {
        store.running--;
        const next = store.waiting.shift();
        if (next) next();
      });
    };
    if (store.running < MAX) go(); else store.waiting.push(go);
  });
}

export default class Repos extends View {
  init(_props, cx) {
    this.repos = [];          // {key, path, on, name, status, error, busy}
    this.inputs = new Map();  // repo key -> TextareaState
    this.confirm = null;      // "<repo key>|<path>" awaiting a second click to discard
    this.flash = null;        // {repo key, text}
    this.showHidden = false;
    this.rootsKey = "";
    this.discovering = false;
    this.lastDiscover = 0;
    this.restore(this.keyNow());
    if (checking()) return;
    // Cheap: compares the space's folders. Git work is throttled per repo in refresh().
    cx.timer.every(300, (cx) => this.tick(cx));
    this.tick(cx);
  }

  // The folder to look at: the focused terminal's in the shown space, else the
  // shown tab's focused (or first) terminal, else the last one seen for this
  // space (clicking into this panel takes the focus off the terminal). The
  // space's start folder is not used: it says where new terminals begin, not
  // where the work is.
  roots() {
    const space = spaces().find((s) => s.active);
    if (!space) { this.spaceId = null; return { on: null, roots: [] }; }
    this.spaceId = space.id;
    const f = focused();
    let cwd = f && f.space === space.id ? f.cwd : null;
    if (!cwd) {
      const tab = space.tabs.find((t) => t.active) ?? space.tabs[0];
      const here = panes().filter((p) => p.terminal && p.cwd && p.tab === tab?.id);
      cwd = (here.find((p) => p.focused) ?? here[0])?.cwd ?? null;
    }
    if (cwd) store.lastCwd.set(space.id, cwd);
    else cwd = store.lastCwd.get(space.id) ?? null;
    return { on: space.machine ?? null, roots: cwd ? [cwd] : [] };
  }

  keyNow() {
    const { on, roots } = this.roots();
    return JSON.stringify([on, roots.slice().sort()]);
  }

  // What was found for these folders last time, shown straight away.
  restore(key) {
    this.repos = store.lists.get(key) ?? [];
    for (const r of this.repos) this.ensureInput(r);
  }

  tick(cx, { force = false } = {}) {
    if (window()?.visible === false) return;
    const { on, roots } = this.roots();
    const key = JSON.stringify([on, roots.slice().sort()]);
    // The shown space changed: its cached list shows now, and it is searched
    // again as soon as no other search is running.
    if (key !== this.rootsKey) {
      this.rootsKey = key;
      this.restore(key);
      this.lastDiscover = 0;
      cx.notify();
    }
    const stale = Date.now() - this.lastDiscover > 30000;
    if (!this.discovering && (force || stale)) this.discover(cx, on, roots, key);
    this.refreshAll(cx, force);
  }

  discover(cx, on, roots, key) {
    this.discovering = true;
    cx.spawn(async (cx) => {
      const found = new Map();
      const add = (path) => { path = path.replace(/\/+$/, ""); if (path) found.set(`${on ?? ""}|${path}`, path); };
      const prune = SKIP.flatMap((n, i) => (i ? ["-o"] : []).concat(["-name", n]));
      for (const root of roots) {
        try {
          // The repo this folder is in (up) ...
          const up = await exec("git", ["rev-parse", "--show-toplevel"], { cwd: root, on, timeout: 10000 });
          if (up.code === 0) add(up.stdout.trim());
        } catch { /* not a repo, or unreachable */ }
        // ... and the repos and worktrees under it (down, 3 levels), but never a whole home folder.
        if (HOME_RE.test(root) || root === home()) continue;
        try {
          const r = await exec("find", [root, "-maxdepth", "3", "(", ...prune, ")", "-prune", "-o", "-name", ".git", "-prune", "-print"], { on, timeout: 20000 });
          for (const line of r.stdout.split("\n")) if (line.endsWith("/.git")) add(line.slice(0, -5));
        } catch { /* keep what we have */ }
      }
      const list = [...found.entries()]
        .map(([k, path]) => {
          let rec = store.live.get(k);
          if (!rec) { rec = { key: k, path, on, name: base(path), status: null, error: null, busy: false, at: 0 }; store.live.set(k, rec); }
          return rec;
        })
        .sort((a, b) => a.path.localeCompare(b.path));
      // A name that two repos share shows its parent too (a worktree: "be (feature)").
      for (const r of list) {
        const same = list.filter((o) => o.name === base(r.path));
        r.name = same.length > 1 ? r.path.split("/").slice(-2).join("/") : base(r.path);
      }
      store.lists.set(key, list); // right for those folders, whatever is shown now
      this.discovering = false;
      // Only the space shown now takes the result: a search for the one left
      // behind must not land in this one, nor hold up this one's own search.
      if (this.rootsKey === key) {
        this.repos = list;
        for (const r of this.repos) this.ensureInput(r);
        this.lastDiscover = Date.now();
        this.refreshAll(cx);
      }
      cx.notify();
    });
  }

  refreshAll(cx, force = false) {
    const hidden = this.hidden();
    for (const r of this.repos) if (this.showHidden || !hidden.includes(this.hk(r))) this.refresh(cx, r, force);
  }

  // A repo on another machine is looked at every 15s, a local one every 5s.
  refresh(cx, r, force = false) {
    if (r.busy) return;
    if (!force && Date.now() - (r.at ?? 0) < (r.on ? 15000 : 5000)) return;
    r.busy = true;
    cx.spawn(async (cx) => {
      try {
        const s = await limited(() => gv(["status", "--repo", r.path, "--scope", "worktree", ...onArgs(r.on)]));
        r.status = s;
        r.error = null;
        r.path = s.root ?? r.path;
        r.at = Date.now();
      } catch (e) {
        const m = String(e?.message ?? e);
        const transient = /unavailable|execs are running|try again/.test(m);
        // The machine is busy: keep what is shown and try again next tick.
        if (transient) { r.at = 0; if (!r.status) r.error = "busy, trying again…"; }
        else { r.at = Date.now(); r.error = m.split("\n")[0].slice(0, 160); }
      }
      r.busy = false;
      cx.notify();
    });
  }

  // Hidden and folded are remembered per space: the same repo can be wanted in one and not in another.
  hk(r) {
    return `${this.spaceId ?? ""}|${r.on ?? ""}|${r.path}`;
  }

  hidden() {
    const h = shared("repos.hidden");
    return Array.isArray(h) ? h : [];
  }

  hide(r, hide) {
    const h = this.hidden().filter((k) => k !== this.hk(r));
    setShared("repos.hidden", hide ? [...h, this.hk(r)] : h);
  }

  collapsed(r) {
    return Boolean((shared("repos.collapsed") ?? {})[this.hk(r)]);
  }

  toggle(r) {
    setShared("repos.collapsed", { ...(shared("repos.collapsed") ?? {}), [this.hk(r)]: !this.collapsed(r) });
  }

  // The commit box of a repo: made here (never in render: the runtime refuses),
  // when the repo is found; render only looks it up.
  ensureInput(r) {
    let i = this.inputs.get(r.key);
    if (!i) {
      i = TextareaState.new({ placeholder: "Commit message", rows: 1 });
      i.set_auto_grow(1, 6);
      i.on("change", (_e, cx) => cx.notify());
      i.on("submit", (_e, cx) => this.commit(cx, r));
      this.inputs.set(r.key, i);
    }
    return i;
  }

  say(r, text) {
    this.flash = { key: r.key, text };
  }

  // Shows a file's diff in the shown tab's git-diff pane (the git-diff package):
  // it is asked through shared "git-diff.open", then its pane is focused, or split in
  // beside a terminal. The same hand-off the Git panel package makes.
  openDiff(r, sec, f) {
    const space = spaces().find((x) => x.active);
    const fo = focused();
    const tab = (fo && fo.space === space?.id ? fo.tab : null) ?? (space?.tabs.find((t) => t.active) ?? space?.tabs[0])?.id;
    if (!tab) return;
    const here = panes().filter((p) => p.tab === tab);
    const there = here.find((p) => p.mod === "git-diff");
    const beside = here.find((p) => p.pane === fo?.pane) ?? here.find((p) => p.terminal) ?? here[0];
    if (!there && !beside) return;
    setShared("git-diff.open", { tab, root: r.path, on: r.on ?? null, source: { kind: "work" }, path: f.path, group: sec.id === "staged" ? "staged" : "unstaged", at: Date.now() });
    if (there) run("pane.focus", { pane: there.pane });
    else run("pane.split", { pane: beside.pane, direction: "right", mod: "git-diff", props: { tab } });
  }

  // stage | unstage | discard one path (a file) of a repo.
  act(cx, r, op, path, section) {
    const sec = op === "discard" ? [] : ["--section", section];
    cx.spawn(async (cx) => {
      try {
        await gv([op, "--repo", r.path, "--root", ...sec, ...onArgs(r.on), "--", path]);
        this.say(r, null);
      } catch (e) {
        this.say(r, String(e?.message ?? e).split("\n")[0]);
      }
      r.busy = false;
      this.refresh(cx, r, true);
      cx.notify();
    });
  }

  commit(cx, r) {
    const input = this.ensureInput(r);
    const message = input.value().trim();
    if (!message || r.busy) return;
    r.busy = true;
    cx.spawn(async (cx) => {
      try {
        const out = await gv(["commit", "--repo", r.path, "--root", ...onArgs(r.on), "--", message]);
        input.set_value("");
        this.say(r, `Committed ${out.summary ?? ""}`.trim());
      } catch (e) {
        this.say(r, String(e?.message ?? e).split("\n")[0]);
      }
      r.busy = false;
      this.refresh(cx, r, true);
      cx.notify();
    });
  }

  render(cx) {
    const t = theme();
    const hidden = this.hidden();
    const shown = this.repos.filter((r) => this.showHidden || !hidden.includes(this.hk(r)));
    const nHidden = this.repos.filter((r) => hidden.includes(this.hk(r))).length;
    const icon = (id, label, color, onClick) =>
      div().id(id).flex_none().w(20).h(20).flex().items_center().justify_center().rounded(4).text_color(color).cursor_pointer()
        .hover((s) => s.bg(t.hover)).on_click(onClick).child(label);

    const header = h_flex().h(36).px(12).flex_none().items_center().gap(8).border_b(1).border_color(t.border)
      .child(div().flex_1().font_semibold().text_size(13).text_color(t.foreground).child("Source Control"))
      .when(nHidden > 0, (e) => e.child(
        div().id("repos-showhidden").text_size(11).text_color(t.muted).cursor_pointer()
          .on_click((_e, cx) => { this.showHidden = !this.showHidden; cx.notify(); })
          .child(this.showHidden ? "hide hidden" : `${nHidden} hidden`)))
      .child(icon("repos-refresh", "↻", t.muted, (_e, cx) => this.tick(cx, { force: true })));

    const body = v_flex().id("repos-scroll").flex_1().min_h(0).overflow_y_scrollbar().pb(8);
    if (!shown.length) {
      body.child(div().p(14).text_size(12).text_color(t.muted).child(
        this.discovering ? "Looking for repos…" : "No git repos found under this space's terminal folders."));
    }
    for (const r of shown) body.child(this.section(r, t, icon, hidden.includes(this.hk(r))));
    return v_flex().id("repos-root").size_full().bg(t.chrome).text_size(12).child(header).child(body);
  }

  section(r, t, icon, isHidden) {
    const s = r.status;
    const files = (s?.sections ?? []).flatMap((sec) => sec.files.map((f) => ({ ...f, sec })));
    const open = !this.collapsed(r);
    const input = this.inputs.get(r.key);
    const staged = (s?.sections ?? []).some((x) => x.id === "staged" && x.files.length);
    const ready = Boolean(input.value().trim()) && !r.busy && files.length > 0;
    const flash = this.flash?.key === r.key ? this.flash.text : null;

    const head = h_flex().id(`repo-${r.key}`).h(30).px(8).flex_none().items_center().gap(6).cursor_pointer()
      .hover((e) => e.bg(t.hover)).on_click((_e, cx) => { this.toggle(r); cx.notify(); })
      .child(div().w(12).text_color(t.muted).child(open ? "▾" : "▸"))
      .child(div().font_semibold().text_color(isHidden ? t.dim : t.foreground).truncate().child(r.name))
      .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.muted).child(s?.branch ?? ""))
      .when(files.length > 0, (e) => e.child(
        div().flex_none().px(6).rounded(8).bg(t.raised).text_size(11).text_color(t.foreground).child(String(files.length))))
      .child(icon(`repo-x-${r.key}`, isHidden ? "+" : "×", t.muted, (_e, cx) => { this.hide(r, !isHidden); cx.stop_propagation(); cx.notify(); }));

    const out = v_flex().flex_none().child(head);
    if (!open) return out;
    if (r.error && !s) return out.child(div().px(14).py(4).text_size(11).text_color(t.ansi1).child(r.error));

    out.child(
      h_flex().px(12).py(4).gap(8).items_center()
        .child(
          div().id(`msg-${r.key}`).flex_1().min_w(0).min_h(28).px(8).py(5).flex().items_center().rounded(6).border_1()
            .border_color(t.border).cursor_text().on_mouse_down("left", (_e, cx) => cx.stop_propagation())
            .child(Textarea.new(input).w_full().text_size(12).text_color(t.foreground)))
        .child(
          div().id(`commit-${r.key}`).flex_none().h(28).px(10).flex().items_center().rounded(6)
            .bg(ready ? t.solid : t.raised).text_color(ready ? t.solid_foreground : t.dim)
            .when(ready, (e) => e.cursor_pointer())
            .on_click((_e, cx) => this.commit(cx, r))
            .child(staged ? "Commit" : "Commit all")));
    if (flash) out.child(div().px(14).pb(4).text_size(11).text_color(t.muted).child(flash));
    if (s && !files.length) out.child(div().px(14).pb(6).text_size(11).text_color(t.dim).child("No changes"));

    for (const sec of s?.sections ?? []) {
      out.child(div().px(14).pt(6).pb(2).text_size(11).font_semibold().text_color(t.muted).child(`${sec.title[0].toUpperCase()}${sec.title.slice(1)} (${sec.files.length})`));
      for (const f of sec.files) out.child(this.row(r, sec, f, t, icon));
    }
    return out;
  }

  row(r, sec, f, t, icon) {
    const id = `${r.key}|${sec.id}|${f.path}`;
    const asking = this.confirm === id;
    const name = base(f.path);
    const dir = f.path.slice(0, f.path.length - name.length);
    const staged = sec.id === "staged";
    const color = t[LETTER[f.letter] ?? "muted"] ?? t.muted;
    return h_flex().id(`row-${id}`).h(24).pl(24).pr(8).items_center().gap(6).hover((e) => e.bg(t.hover))
      .child(h_flex().id(`open-${id}`).flex_1().min_w(0).gap(6).items_center().overflow_hidden().cursor_pointer()
        .on_click(() => this.openDiff(r, sec, f))
        .child(div().min_w(0).truncate().text_color(t.foreground).child(name))
        .child(div().flex_none().max_w(110).truncate().text_size(11).text_color(t.dim).child(dir)))
      .when(f.add > 0, (e) => e.child(div().text_size(11).text_color(t.ansi2).child(`+${f.add}`)))
      .when(f.del > 0, (e) => e.child(div().text_size(11).text_color(t.ansi1).child(`−${f.del}`)))
      .when(asking, (e) => e.child(
        div().id(`yes-${id}`).px(6).rounded(4).bg(t.ansi1).text_size(11).text_color(t.background).cursor_pointer()
          .on_click((_e, cx) => { this.confirm = null; this.act(cx, r, "discard", f.path, sec.id); cx.notify(); }).child("Discard?")))
      .when(!asking && sec.id !== "conflicts", (e) => e.child(
        icon(`st-${id}`, staged ? "−" : "+", t.muted, (_e, cx) => this.act(cx, r, staged ? "unstage" : "stage", f.path, sec.id))))
      .when(!asking, (e) => e.child(
        icon(`dc-${id}`, "↺", t.muted, (_e, cx) => { this.confirm = id; cx.notify(); })))
      .child(div().w(14).flex_none().text_color(color).child(f.letter ?? ""));
  }
}
