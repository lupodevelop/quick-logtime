export type Options = {
  /**
   * "time" produces `HH:mm:ss` output (default).
   * "iso" produces a full `Date.toISOString()` string.
   * a custom formatter may be provided.
   */
  format?: "time" | "iso" | ((date: Date) => string);
  /**
   * apply ANSI colors based on the console method.
   */
  color?: boolean;
  /**
   * include the delta since the previous call in milliseconds.
   */
  delta?: boolean;
  /**
   * optional prefix (e.g. process name) added inside the brackets.
   */
  prefix?: string;
};

const METHODS = [
  "log",
  "info",
  "warn",
  "error",
  "debug",
] as const;

const PATCH_FLAG = Symbol.for("quick-logtime-patched");

// simple ANSI color codes by method
const LEVEL_COLORS: Record<string, string> = {
  log: "\u001b[37m", // white
  info: "\u001b[36m", // cyan
  warn: "\u001b[33m", // yellow
  error: "\u001b[31m", // red
  debug: "\u001b[35m", // magenta
};
const RESET_COLOR = "\u001b[0m";

function pad(num: number): string {
  return num.toString().padStart(2, "0");
}

function formatTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
    date.getSeconds()
  )}`;
}

function getTimestamp(format: "time" | "iso" | ((d: Date) => string)): string {
  const now = new Date();
  if (typeof format === "function") {
    return format(now);
  }
  if (format === "iso") {
    return now.toISOString();
  }
  // default to time
  return formatTime(now);
}

// eslint-disable-next-line @typescript-eslint/ban-types
function patchConsole(options: Options = {}): void {
  const {
    format = "time",
    color = false,
    delta = false,
    prefix,
  } = options;
  const globalAny = globalThis as any;

  // mark as patched so we don't double-wrap
  if (globalAny[PATCH_FLAG]) {
    return;
  }
  globalAny[PATCH_FLAG] = true;

  let lastTime: number | null = null;

  METHODS.forEach((method) => {
    const original = (console as any)[method] as Function;
    if (typeof original !== "function") return;

    (console as any)[method] = (...args: unknown[]) => {
      const now = Date.now();

      // build timestamp string
      let tsStr: string;
      if (typeof format === "function") {
        tsStr = format(new Date(now));
      } else {
        tsStr = getTimestamp(format);
      }

      const pieces: string[] = [`[${tsStr}`];
      if (delta) {
        if (lastTime != null) {
          const diff = now - lastTime;
          pieces.push(`+${diff}ms`);
        }
      }
      if (prefix) {
        pieces.push(prefix);
      }
      const header = pieces.join(" ") + "]";

      lastTime = now;

      if (color) {
        const code = LEVEL_COLORS[method] || "";
        original.call(console, code + header + RESET_COLOR, ...args);
      } else {
        original.call(console, header, ...args);
      }
    };
  });
}

export { patchConsole };