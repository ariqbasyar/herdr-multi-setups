// Pure helpers, testable with `node mods/pane-names/names.test.mjs`.

export const SHELLS = new Set(["sh", "bash", "zsh", "fish", "nu", "dash", "ksh"]);

// hc names: 1-32 of a-z 0-9 - _
export function slug(name) {
  return name.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/-+/g, "-").replace(/^[-_]+|[-_]+$/g, "").slice(0, 32);
}

// A pane's terminal address as hc writes it: remote ones carry "machine/".
export function address(p) {
  if (!p.terminal || p.terminal.includes("/")) return p.terminal;
  const machine = p.pane.includes("/") ? p.pane.split("/")[0] : null;
  return machine ? `${machine}/${p.terminal}` : p.terminal;
}

// The terminal a shell is showing when its foreground program is
// `hc attach <t>`: <t> is an address (t7, data/t7) or a name. Else null.
export function attached(argv, machine, live) {
  if (!argv || !/(^|\/)hc$/.test(argv[0] ?? "") || argv[1] !== "attach") return null;
  const ref = argv.slice(2).filter((a, i, rest) => !a.startsWith("-") && rest[i - 1] !== "--history").pop();
  if (!ref) return null;
  const pre = machine ? `${machine}/` : "";
  const full = ref.includes("/") ? ref : `${pre}${ref}`;
  return live.find((t) => t.address === full) ?? live.find((t) => t.name === ref && t.address.startsWith(pre) && (pre || !t.address.includes("/"))) ?? null;
}
