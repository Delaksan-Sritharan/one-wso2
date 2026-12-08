// Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
//
// WSO2 LLC. licenses this file to you under the Apache License,
// Version 2.0 (the "License"); you may not use this file except
// in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.

// The open submission is cached for good (staleTime Infinity), so what the cache holds
// after overlapping saves is what a reopened screen starts from.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { Payload, SubmissionFull } from "../events/eventsTypes";

const authedPut = vi.fn();
vi.mock("@api/http", async () => {
  const actual = await vi.importActual<typeof import("@api/http")>("@api/http");
  return { ...actual, authedPut: (...args: unknown[]) => authedPut(...args) };
});
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "access-token" }));
vi.mock("@hooks/useAsgardeoSub", () => ({ useAsgardeoSub: () => ({ state: { status: "ready", sub: "u1" } }) }));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));

const { useSaveSubmission, resetSaveTracking, savesSettled, unsavedSave } = await import("./useEvents");

// The key useSubmission caches a submission under, signed-in user included.
const KEY = ["marketing-ops", "events", "submission", "s1", "u1"];
const rows = (name: string) => ({ tabs: { Booth: [{ name }] } }) as unknown as Payload;

/** A request the test answers when it chooses. */
function pending() {
  let resolve!: (v: unknown) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

let client: QueryClient;
function setup() {
  client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  client.setQueryData(KEY, { id: "s1", payload: rows("A") } as unknown as SubmissionFull);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useSaveSubmission(), { wrapper }).result;
}
const cached = () => (client.getQueryData<SubmissionFull>(KEY)?.payload as unknown as ReturnType<typeof rows>).tabs.Booth[0];
const save = (hook: ReturnType<typeof setup>, name: string) =>
  hook.current.mutateAsync({ id: "s1", payload: rows(name), rowCount: 1 }).catch(() => undefined);

beforeEach(() => {
  resetSaveTracking();
  authedPut.mockReset();
});

describe("useSaveSubmission and the cached rows", () => {
  it("keeps the newest save's rows when an older one answers last", async () => {
    const first = pending();
    const second = pending();
    authedPut.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const hook = setup();
    let a!: Promise<unknown>, b!: Promise<unknown>;
    await act(async () => {
      a = save(hook, "B1");
      b = save(hook, "B2");
    });
    await act(async () => {
      second.resolve({ id: "s1" });
      await b;
      first.resolve({ id: "s1" });
      await a;
    });
    expect(cached()).toEqual({ name: "B2" });
  });

  it("goes back to what the server holds when the save fails", async () => {
    authedPut.mockRejectedValueOnce(new Error("offline"));
    const hook = setup();
    await act(async () => {
      await save(hook, "B");
    });
    expect(cached()).toEqual({ name: "A" });
  });

  it("takes an older save's rows once the newer one has failed", async () => {
    const first = pending();
    authedPut.mockReturnValueOnce(first.promise).mockRejectedValueOnce(new Error("offline"));
    const hook = setup();
    let a!: Promise<unknown>;
    await act(async () => {
      a = save(hook, "B1");
      await save(hook, "B2");
    });
    expect(cached()).toEqual({ name: "A" });
    await act(async () => {
      first.resolve({ id: "s1" });
      await a;
    });
    expect(cached()).toEqual({ name: "B1" });
  });
});

describe("savesSettled", () => {
  it("waits for every save still in flight, whether it succeeds or fails", async () => {
    const first = pending();
    const second = pending();
    authedPut.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const hook = setup();
    await act(async () => {
      void save(hook, "B1");
      void save(hook, "B2");
    });
    let settled = false;
    const waiting = savesSettled("s1").then(() => {
      settled = true;
    });
    await act(async () => {
      first.resolve({ id: "s1" });
      await Promise.resolve();
    });
    expect(settled).toBe(false);
    await act(async () => {
      second.reject(new Error("offline"));
      await waiting;
    });
    expect(settled).toBe(true);
  });

  it("returns only once a failed save can be read back from unsavedSave", async () => {
    const request = pending();
    authedPut.mockReturnValueOnce(request.promise);
    const hook = setup();
    await act(async () => {
      void save(hook, "B");
    });
    let seen: unknown = "not yet";
    const waiting = savesSettled("s1").then(() => {
      seen = unsavedSave("s1")?.payload;
    });
    await act(async () => {
      request.reject(new Error("offline"));
      await waiting;
    });
    expect(seen).toEqual(rows("B"));
  });

  it("waits for a save held back while the browser is offline", async () => {
    authedPut.mockResolvedValueOnce({ id: "s1" });
    const hook = setup();
    onlineManager.setOnline(false);
    try {
      let a!: Promise<unknown>;
      await act(async () => {
        a = save(hook, "B");
      });
      expect(authedPut).not.toHaveBeenCalled();
      let settled = false;
      const waiting = savesSettled("s1").then(() => {
        settled = true;
      });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 10));
      });
      expect(settled).toBe(false);
      await act(async () => {
        onlineManager.setOnline(true);
        await a;
        await waiting;
      });
      expect(authedPut).toHaveBeenCalledTimes(1);
      expect(settled).toBe(true);
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it("answers at once when nothing is in flight", async () => {
    await expect(savesSettled("s1")).resolves.toBeUndefined();
  });
});

describe("unsavedSave", () => {
  it("keeps the newest save when it fails, until a later save goes through", async () => {
    authedPut.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ id: "s1" });
    const hook = setup();
    await act(async () => {
      await save(hook, "B");
    });
    expect(unsavedSave("s1")?.payload).toEqual(rows("B"));
    await act(async () => {
      await hook.current.mutateAsync(unsavedSave("s1")!);
    });
    expect(unsavedSave("s1")).toBeUndefined();
  });

  it("keeps a failed save while a later one is still being sent", async () => {
    const later = pending();
    authedPut.mockRejectedValueOnce(new Error("offline")).mockReturnValueOnce(later.promise);
    const hook = setup();
    await act(async () => {
      await save(hook, "B1");
    });
    let b!: Promise<unknown>;
    await act(async () => {
      b = save(hook, "B2");
    });
    expect(unsavedSave("s1")?.payload).toEqual(rows("B1"));
    await act(async () => {
      later.reject(new Error("offline"));
      await b;
    });
    expect(unsavedSave("s1")?.payload).toEqual(rows("B2"));
  });

  it("doesn't keep an older save that fails after a newer one was sent", async () => {
    const first = pending();
    authedPut.mockReturnValueOnce(first.promise).mockResolvedValueOnce({ id: "s1" });
    const hook = setup();
    let a!: Promise<unknown>;
    await act(async () => {
      a = save(hook, "B1");
      await save(hook, "B2");
    });
    await act(async () => {
      first.reject(new Error("offline"));
      await a;
    });
    expect(unsavedSave("s1")).toBeUndefined();
  });
});

