import { afterEach, describe, expect, it, vi } from "vitest";

import { requestPersistentLocalStorage } from "./localStoragePersistence";

describe("requestPersistentLocalStorage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not request persistence again when already granted", async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal("navigator", {
      storage: {
        persisted: async () => true,
        persist
      }
    });

    await expect(requestPersistentLocalStorage()).resolves.toBe(true);
    expect(persist).not.toHaveBeenCalled();
  });

  it("requests persistence and reports when the browser denies it", async () => {
    const persist = vi.fn(async () => false);
    vi.stubGlobal("navigator", {
      storage: {
        persisted: async () => false,
        persist
      }
    });

    await expect(requestPersistentLocalStorage()).resolves.toBe(false);
    expect(persist).toHaveBeenCalledOnce();
  });

  it("gracefully reports unsupported or failed persistence requests", async () => {
    vi.stubGlobal("navigator", { storage: {} });
    await expect(requestPersistentLocalStorage()).resolves.toBe(false);

    vi.stubGlobal("navigator", {
      storage: {
        persisted: async () => false,
        persist: async () => {
          throw new Error("storage manager unavailable");
        }
      }
    });
    await expect(requestPersistentLocalStorage()).resolves.toBe(false);
  });
});
