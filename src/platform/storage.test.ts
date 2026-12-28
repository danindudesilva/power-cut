import { afterEach, describe, expect, it, vi } from "vitest";
import { emptySave } from "../core/save";
import { loadSave, storeSave } from "./storage";

afterEach(() => vi.unstubAllGlobals());
const save = { ...emptySave(), best: 4 };

describe("storage", () => {
  it("saves and loads", () => {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    });
    expect(loadSave()).toEqual(emptySave());
    storeSave(save);
    expect(loadSave()).toEqual(save);
    expect(data.size).toBe(1);
  });

  it("works when reading or writing is refused", () => {
    const refuse = () => {
      throw new DOMException("no", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse });
    expect(loadSave()).toEqual(emptySave());
    expect(() => storeSave(save)).not.toThrow();
  });

  it("works when there is no storage at all", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(loadSave()).toEqual(emptySave());
    expect(() => storeSave(save)).not.toThrow();
  });
});
