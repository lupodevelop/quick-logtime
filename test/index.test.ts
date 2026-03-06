import { describe, it, beforeEach, afterEach, expect, vi } from "vitest";
import { patchConsole } from "../src/index";

describe("patchConsole", () => {
  let original: Record<string, unknown>;

  beforeEach(() => {
    // preserve the originals so we can restore
    original = {};
    ["log", "info", "warn", "error", "debug"].forEach((m) => {
      // @ts-expect-error
      original[m] = console[m];
      // reset any patch flag
      delete (globalThis as any)[Symbol.for("quick-logtime-patched")];
    });
  });

  afterEach(() => {
    // restore console
    ["log", "info", "warn", "error", "debug"].forEach((m) => {
      // @ts-expect-error
      console[m] = original[m];
    });
  });

  it("adds a simple timestamp to log", () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    patchConsole();
    console.log("hello");
    expect(spy).toHaveBeenCalled();
    const call = spy.mock.calls[0][0] as string;
    expect(call).toMatch(/^\[\d{2}:\d{2}:\d{2}\]$/);
    spy.mockRestore();
  });

  it("supports iso format", () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    patchConsole({ format: "iso" });
    console.warn("yo");
    const call = spy.mock.calls[0][0] as string;
    expect(call).toMatch(/^\[\d{4}-\d{2}-\d{2}T/);
    spy.mockRestore();
  });

  it("does not double-patch on multiple calls", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    patchConsole();
    patchConsole();
    console.error("fail");
    const calls = spy.mock.calls.length;
    expect(calls).toBe(1);
    spy.mockRestore();
  });

  it("can color the timestamp", () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    patchConsole({ color: true });
    console.log("foo");
    const call0 = spy.mock.calls[0][0] as string;
    expect(call0).toMatch(/^\x1b\[\d+m\[/); // color code before [
    spy.mockRestore();
  });

  it("supports prefix option", () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    patchConsole({ prefix: "api" });
    console.info("hi");
    const call0 = spy.mock.calls[0][0] as string;
    expect(call0).toMatch(/\[.* api\]/);
    spy.mockRestore();
  });

  it("records delta between calls", () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    patchConsole({ delta: true });
    console.warn("first");
    console.warn("second");
    const call1 = spy.mock.calls[1][0] as string;
    expect(call1).toMatch(/\+\d+ms/);
    spy.mockRestore();
  });

  it("omits delta on first call and shows on subsequent", () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    patchConsole({ delta: true });
    console.warn("one");
    const first = spy.mock.calls[0][0] as string;
    expect(first).not.toMatch(/\+\d+ms/);
    console.warn("two");
    const second = spy.mock.calls[1][0] as string;
    expect(second).toMatch(/\+\d+ms/);
    spy.mockRestore();
  });

  it("allows custom formatter function", () => {
    const spy = vi.spyOn(console, "debug").mockImplementation(() => {});
    patchConsole({ format: (d) => `X${d.getTime()}` });
    console.debug("bar");
    const call0 = spy.mock.calls[0][0] as string;
    expect(call0).toMatch(/^\[X\d+\]/);
    spy.mockRestore();
  });

  it("wraps timestamp with color and resets after it", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    patchConsole({ color: true });
    console.error("boom");
    const call0 = spy.mock.calls[0][0] as string;
    // expect an opening ANSI color code, timestamp in brackets, then a reset code
    expect(call0).toMatch(/^\x1b\[\d+m\[[^\]]+\]\x1b\[0m/);
    spy.mockRestore();
  });
});