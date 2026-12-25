import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  createPrereqsRoutes,
  unsupportedPlatformReason,
} from "../src/index.js";

/**
 * BOFF-33914: on Windows the zellij prerequisites answered `satisfied: true`
 * and the plugin loaded, although its web terminal (ttyd) does not work there.
 * The plugin must say so, and the package must declare the platforms it runs
 * on so the agent refuses to load it elsewhere.
 */
describe("BOFF-33914: session-zellij platform support", () => {
  it("declares the platforms it runs on in package.json", () => {
    const pkg = JSON.parse(
      readFileSync(join(import.meta.dir, "..", "package.json"), "utf8"),
    ) as { os?: string[] };
    expect(pkg.os).toEqual(["linux", "darwin"]);
  });

  it("names the Windows limitation and the next step", () => {
    expect(unsupportedPlatformReason("linux")).toBeNull();
    expect(unsupportedPlatformReason("darwin")).toBeNull();
    const reason = unsupportedPlatformReason("win32");
    expect(reason).toContain("not supported on Windows");
    expect(reason).toContain("vibe-plugin-session-wezterm");
    expect(reason).toContain(
      "vibe plugin remove @vibecontrols/vibe-plugin-session-zellij",
    );
  });

  it("reports Windows prerequisites as unsupported instead of satisfied", async () => {
    const app = createPrereqsRoutes("win32");
    const status = (await (
      await app.handle(new Request("http://agent.local/prereqs/status"))
    ).json()) as {
      satisfied: boolean;
      unsupportedPlatform?: boolean;
      missing: Array<{ name: string; reason?: string }>;
    };
    expect(status.satisfied).toBe(false);
    expect(status.unsupportedPlatform).toBe(true);
    expect(status.missing[0]?.name).toBe("zellij");
    expect(status.missing[0]?.reason).toContain("not supported on Windows");

    const install = (await (
      await app.handle(
        new Request("http://agent.local/prereqs/install", { method: "POST" }),
      )
    ).json()) as {
      ok: boolean;
      unsupportedPlatform?: boolean;
      pendingSudo: unknown[];
      installed: unknown[];
      errors: Array<{ name: string; message: string }>;
    };
    expect(install.ok).toBe(false);
    expect(install.unsupportedPlatform).toBe(true);
    expect(install.pendingSudo).toEqual([]);
    expect(install.installed).toEqual([]);
    expect(install.errors[0]?.message).toContain("not supported on Windows");
  });
});
