import { afterEach, expect, test, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function desktop(platform: string) {
  const invoke = vi.fn().mockResolvedValue(null);
  vi.stubGlobal("navigator", { platform });
  vi.stubGlobal("window", { __TAURI__: { core: { invoke } } });
  return { host: await import("../js/editor/host.js"), invoke };
}

test("Linux web saves send raw chunks in order and propagate picker cancellation", async () => {
  const { host, invoke } = await desktop("Linux x86_64");
  expect(host.isLinuxDesktop).toBe(true);
  const bytes = new Uint8Array(4 * 1024 * 1024 + 1);
  bytes[bytes.length - 1] = 255;
  expect(await host.saveWebGame(bytes, "Game-web.zip")).toBeNull();
  expect(invoke.mock.calls.map(([cmd]) => cmd)).toEqual([
    "game_export_data", "game_export_data", "game_export_data", "web_game_save",
  ]);
  expect(invoke.mock.calls[0][1]).toHaveLength(0);
  expect(invoke.mock.calls[1][1]).toHaveLength(bytes.length - 1);
  expect(invoke.mock.calls[2][1]).toEqual(new Uint8Array([255]));
  expect(invoke.mock.calls[3][1]).toEqual({ name: "Game-web.zip" });
});

test("Windows still finishes exports with the executable writer", async () => {
  const { host, invoke } = await desktop("Win32");
  expect(host.isLinuxDesktop).toBe(false);
  await host.gameExportWrite(new Uint8Array([1]));
  expect(invoke).toHaveBeenLastCalledWith("game_export_write", undefined);
});
