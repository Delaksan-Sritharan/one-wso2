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

import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// The requests waiting on Sophie, as the backend answers them now.
let waiting: { employeeEmail: string }[] = [];
const authedGet = vi.fn(async () => waiting);
vi.mock("@api/http", () => ({
  authedGet: () => authedGet(),
  authedPost: vi.fn(),
  authedPatch: vi.fn(),
  defaultQueryRetry: false,
  HttpError: class extends Error {},
}));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "token" }));
vi.mock("@config/apiConfig", () => ({
  parBackendUrl: "https://par.example.com",
  parServiceUrls: { par360ReviewRequests: () => "/review-requests" },
}));
vi.mock("@features/my/util/digiopsHeaders", () => ({ digiopsHeaders: () => ({}) }));

const { useReviewRequests } = await import("./usePar360");
const { refresh360Requests } = await import("./refreshParViews");

// The app's own query client: it never refetches on mount unless a query asks to.
const appQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { refetchOnMount: false, refetchOnWindowFocus: false, retry: false } } });

function giveFeedback(qc: QueryClient) {
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  return renderHook(() => useReviewRequests(7, "sophie@example.com"), { wrapper });
}

afterEach(() => {
  vi.useRealTimers();
  authedGet.mockClear();
  waiting = [];
});

describe("a PAR screen's copy, with the app's query client", () => {
  it("is read again when the screen comes back after a change marked it stale", async () => {
    const qc = appQueryClient();
    const first = giveFeedback(qc);
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    first.unmount();

    // Back within the copy's minute, nothing changed: the copy is used, nothing is read.
    const again = giveFeedback(qc);
    expect(again.result.current.data).toEqual([]);
    again.unmount();
    expect(authedGet).toHaveBeenCalledTimes(1);

    // A PAR admin asks Sophie about Hannah while Give feedback is off screen.
    waiting = [{ employeeEmail: "hannah@example.com" }];
    await refresh360Requests(qc, 7);
    const back = giveFeedback(qc);
    await waitFor(() => expect(back.result.current.data).toEqual(waiting));
    expect(authedGet).toHaveBeenCalledTimes(2);
  });

  it("is read again when the screen comes back after the copy's staleTime, however it changed", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const qc = appQueryClient();
    const first = giveFeedback(qc);
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    first.unmount();

    // Someone else asked Sophie, and her list is a minute old.
    waiting = [{ employeeEmail: "hannah@example.com" }];
    vi.setSystemTime(Date.now() + 61 * 1000);
    const back = giveFeedback(qc);
    await waitFor(() => expect(back.result.current.data).toEqual(waiting));
    expect(authedGet).toHaveBeenCalledTimes(2);
  });
});

// Every PAR query asks to be refetched when stale, so no screen keeps a copy until the page reloads. The lead's AI
// summary suggestion is the one exception: it never goes stale, and asking again is another AI call.
describe("every PAR query", () => {
  const sources = import.meta.glob(["./*.ts", "!./*.test.ts"], { query: "?raw", import: "default", eager: true }) as Record<
    string,
    string
  >;
  const definitions = Object.entries(sources).flatMap(([file, source]) =>
    source
      .split("\n")
      .map((line, i, lines) => ({ file, line, next: lines[i + 1] ?? "", at: i + 1 }))
      .filter(({ line }) => /^\s*queryKey: (\[.*\]|key),\s*$/.test(line)),
  );

  it("is found", () => {
    expect(definitions.length).toBeGreaterThan(40);
  });

  it.each(definitions.map((d) => [`${d.file}:${d.at}`, d] as const))("%s refetches when stale", (_where, d) => {
    if (d.line.includes('"par-lead-360-suggestion"')) {
      expect(d.next).not.toContain("REFETCH_WHEN_STALE");
    } else {
      expect(d.next).toContain("...REFETCH_WHEN_STALE,");
    }
  });
});
