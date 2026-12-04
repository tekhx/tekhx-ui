/* Terminal output: short, coloured when the terminal can show it (never when
   NO_COLOR is set — https://no-color.org), and a y/N prompt over readline. */
import { createInterface } from "node:readline";

export function makeColors(enabled) {
  const wrap = (open, close) => (s) => (enabled ? `\x1b[${open}m${s}\x1b[${close}m` : String(s));
  return {
    bold: wrap(1, 22),
    dim: wrap(2, 22),
    red: wrap(31, 39),
    green: wrap(32, 39),
    yellow: wrap(33, 39),
    cyan: wrap(36, 39),
    teal: (s) => (enabled ? `\x1b[38;2;80;160;176m${s}\x1b[39m` : String(s)),
  };
}

/** Whether to colour: off for NO_COLOR (any value), off for pipes, FORCE_COLOR forces on. */
export function colorEnabled(env, stream) {
  if (env.NO_COLOR !== undefined && env.NO_COLOR !== "") return false;
  if (env.FORCE_COLOR !== undefined && env.FORCE_COLOR !== "0") return true;
  return Boolean(stream?.isTTY);
}

/** The I/O a command uses. Tests pass their own; the bin uses the process's. */
export function processIo() {
  const color = colorEnabled(process.env, process.stdout);
  return {
    cwd: process.cwd(),
    env: process.env,
    interactive: Boolean(process.stdin.isTTY && process.stdout.isTTY),
    color,
    out: (s) => process.stdout.write(s + "\n"),
    err: (s) => process.stderr.write(s + "\n"),
    ask: (question) =>
      new Promise((resolve) => {
        const rl = createInterface({ input: process.stdin, output: process.stdout });
        rl.question(question, (answer) => {
          rl.close();
          resolve(answer);
        });
      }),
  };
}

export function makeUi(io) {
  const c = makeColors(io.color);
  return {
    c,
    info: (s) => io.out(s),
    step: (s) => io.out(`${c.teal("›")} ${s}`),
    ok: (s) => io.out(`${c.green("✓")} ${s}`),
    warn: (s) => io.err(`${c.yellow("!")} ${s}`),
    fail: (s) => io.err(`${c.red("✗")} ${s}`),
    /** y/N. Non-interactive answers the default without asking. */
    async confirm(question, fallback = false) {
      if (!io.interactive) return fallback;
      const a = (await io.ask(`${c.yellow("?")} ${question} ${c.dim(fallback ? "(Y/n)" : "(y/N)")} `)).trim().toLowerCase();
      if (!a) return fallback;
      return a === "y" || a === "yes";
    },
    async input(question, fallback) {
      if (!io.interactive) return fallback;
      const a = (await io.ask(`${c.yellow("?")} ${question} ${c.dim(`(${fallback})`)} `)).trim();
      return a || fallback;
    },
  };
}
