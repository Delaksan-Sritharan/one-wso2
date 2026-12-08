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

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Leadership360CalendarSuggestions } from "./leadership360RequestTypes";

// Each calendar read waits until the test answers it.
const answers = new Map<string, (value: Leadership360CalendarSuggestions) => void>();
const asked: string[] = [];
vi.mock("@api/http", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@api/http")>()),
  authedGet: (url: string) =>
    new Promise((resolve) => {
      const leader = decodeURIComponent(url.split("/")[1]);
      asked.push(leader);
      answers.set(leader, resolve);
    }),
}));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "token" }));
vi.mock("@config/apiConfig", () => ({
  parBackendUrl: "https://par.example.com",
  parServiceUrls: {
    parLeadership360CalendarSuggestions: (_cycleId: number, leader: string) =>
      `calendar/${encodeURIComponent(leader)}`,
  },
}));
vi.mock("@features/my/util/digiopsHeaders", () => ({ digiopsHeaders: () => ({}) }));

const answer = (leader: string) => answers.get(leader)!({ meetingsSince: "2026-07-01", people: [] });
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

// A fresh module each test, so no reads are left waiting from the one before.
let useLeadership360CalendarSuggestions: typeof import("./useParAdmin").useLeadership360CalendarSuggestions;
beforeEach(async () => {
  answers.clear();
  asked.length = 0;
  vi.resetModules();
  ({ useLeadership360CalendarSuggestions } = await import("./useParAdmin"));
});

function renderCalendars(leaders: string[], onScreen: string) {
  const qc = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return renderHook(
    (props: { leaders: string[]; onScreen: string }) =>
      useLeadership360CalendarSuggestions(7, props.leaders, true, props.onScreen),
    { wrapper, initialProps: { leaders, onScreen } },
  );
}

const page = ["ana", "ben", "cal", "dee", "eve"];

describe("useLeadership360CalendarSuggestions", () => {
  it("reads two leaders' calendars at a time; the others show as loading with no request sent", async () => {
    const { result } = renderCalendars(page, "ana");
    await waitFor(() => expect(asked).toEqual(["ana", "ben"]));
    await settle();
    expect(asked).toEqual(["ana", "ben"]);
    expect(result.current.map((calendar) => calendar.isFetching)).toEqual([true, true, true, true, true]);

    answer("ana");
    await waitFor(() => expect(asked).toEqual(["ana", "ben", "cal"]));
    expect(result.current[0].data?.meetingsSince).toBe("2026-07-01");
    expect(result.current[3].isFetching).toBe(true);
    for (const leader of ["ben", "cal", "dee", "eve"]) {
      await waitFor(() => expect(asked).toContain(leader));
      answer(leader);
    }
    await waitFor(() => expect(result.current.every((calendar) => calendar.isSuccess)).toBe(true));
  });

  it("reads the leader on screen next", async () => {
    const { rerender } = renderCalendars(page, "ana");
    await waitFor(() => expect(asked).toEqual(["ana", "ben"]));
    rerender({ leaders: page, onScreen: "eve" });
    await settle();
    answer("ana");
    await waitFor(() => expect(asked).toEqual(["ana", "ben", "eve"]));
  });

  it("drops the leaders still waiting when the admin moves to the next ten", async () => {
    const { rerender } = renderCalendars(page, "ana");
    await waitFor(() => expect(asked).toEqual(["ana", "ben"]));
    rerender({ leaders: ["fay", "gus"], onScreen: "fay" });
    await settle();
    // The two reads already sent still hold their turns until they answer.
    expect(asked).toEqual(["ana", "ben"]);
    answer("ana");
    answer("ben");
    await waitFor(() => expect(asked).toEqual(["ana", "ben", "fay", "gus"]));
    await settle();
    expect(asked).not.toContain("cal");
  });

  it("drops the leaders still waiting when the dialog closes", async () => {
    const { unmount } = renderCalendars(page, "ana");
    await waitFor(() => expect(asked).toEqual(["ana", "ben"]));
    unmount();
    answer("ana");
    answer("ben");
    await settle();
    expect(asked).toEqual(["ana", "ben"]);
  });
});
