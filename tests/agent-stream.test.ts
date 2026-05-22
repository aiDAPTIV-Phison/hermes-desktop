import { describe, it, expect } from "vitest";
import { hybridTierLabel } from "../src/shared/agent-stream";

describe("hybridTierLabel", () => {
  it("maps classifying and compressing tiers", () => {
    expect(hybridTierLabel("classifying")).toBe("routing");
    expect(hybridTierLabel("compressing")).toBe("compression");
  });

  it("shows escalation suffix", () => {
    expect(hybridTierLabel("edge", true)).toBe("edge↑");
    expect(hybridTierLabel("classifier")).toBe("cls");
  });

  it("returns null for empty tier", () => {
    expect(hybridTierLabel("")).toBeNull();
  });
});
