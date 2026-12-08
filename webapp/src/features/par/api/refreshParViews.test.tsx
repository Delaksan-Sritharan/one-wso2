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
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider, type QueryKey } from "@tanstack/react-query";

// Every write succeeds; what's checked is which screens' copies each change marks stale.
vi.mock("@api/http", () => ({
  authedGet: vi.fn(),
  authedPost: vi.fn(async () => ({ results: [] })),
  authedPatch: vi.fn(async () => null),
  authedPut: vi.fn(async () => null),
  authedDelete: vi.fn(async () => null),
  defaultQueryRetry: false,
  HttpError: class extends Error {},
}));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "token" }));
vi.mock("@config/apiConfig", () => ({
  parBackendUrl: "https://par.example.com",
  parServiceUrls: new Proxy({}, { get: (_target, name) => (...args: unknown[]) => `/${String(name)}/${args.join("/")}` }),
}));
vi.mock("@features/my/util/digiopsHeaders", () => ({ digiopsHeaders: () => ({}) }));

const views = await import("./refreshParViews");
const { useRequestReviewers, useOfferToReview, useSubmitReview } = await import("./usePar360");
const {
  useSaveParRating,
  useCreateParCycle,
  useUpdateParCycle,
  usePostAdminQuotaGroups,
  useRestoreRejectedReview,
  useSendLeadership360Requests,
  useSyncEmployee,
} = await import("./useParMutations");
const { useLeadRatingUpdate, useRefreshAfterRatingUpdates } = await import("./useLeadRatingUpdate");
const { useSubmitReviewForm } = await import("./useReview360");
const { useShareSelfReview } = await import("./useSelfReview");

const CYCLE = 7;
const OTHER_CYCLE = 8;
const ANA = "ana@example.com";

const cycleScoped = [
  ...views.VIEWS_OF_360_REQUESTS,
  ...views.VIEWS_OF_PARS,
  ...views.VIEWS_OF_PARTICIPANTS,
  ...views.VIEWS_OF_QUOTAS,
  "par-rating",
  "par-360-review",
  "par-review-form",
  "par-self-review",
  "par-admin-rejected-reviews",
];
// Copies no change here may refresh: the global settings, and the lead's AI summary suggestion (an AI call each time).
const untouched: QueryKey[] = [["par-admin-global-config"], ["par-lead-360-suggestion", CYCLE, ANA]];

let qc: QueryClient;
const key = (view: string, cycle: number, who = ANA): QueryKey => [view, cycle, who];
const stale = (k: QueryKey) => qc.getQueryState(k)?.isInvalidated ?? false;
const staleViews = (cycle: number) => cycleScoped.filter((view) => stale(key(view, cycle)));
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
const hook = <T,>(use: () => T) => renderHook(use, { wrapper }).result.current;

beforeEach(() => {
  qc = new QueryClient();
  for (const view of cycleScoped) {
    qc.setQueryData(key(view, CYCLE), {});
    qc.setQueryData(key(view, OTHER_CYCLE), {});
  }
  for (const view of views.VIEWS_OF_CYCLES) qc.setQueryData([view, "any"], {});
  qc.setQueryData(["leadership360-my-feedback", 3], {});
  for (const k of untouched) qc.setQueryData(k, {});
});

const sorted = (list: readonly string[]) => [...new Set(list)].sort();

function expectOnlyThisCycle(expected: readonly string[]) {
  expect(sorted(staleViews(CYCLE))).toEqual(sorted(expected));
  expect(staleViews(OTHER_CYCLE)).toEqual([]);
  for (const k of untouched) expect(stale(k)).toBe(false);
}

describe("a change to 360° requests refreshes every screen's copy of the cycle's requests", () => {
  const requestViews = views.VIEWS_OF_360_REQUESTS;

  it("after a lead or employee asks reviewers", async () => {
    await hook(() => useRequestReviewers(CYCLE, ANA)).mutateAsync({ reviewerEmails: ["ben@example.com"] } as never);
    expectOnlyThisCycle(requestViews);
  });

  it("after a reviewer offers feedback", async () => {
    await hook(() => useOfferToReview(CYCLE, "ben@example.com")).mutateAsync({ employeeEmail: ANA });
    expectOnlyThisCycle(requestViews);
  });

  it("after a PAR admin restores a declined request", async () => {
    await hook(() => useRestoreRejectedReview(CYCLE)).mutateAsync({ employeeEmail: ANA, reviewerEmail: "ben@example.com" });
    expectOnlyThisCycle([...requestViews, "par-admin-rejected-reviews"]);
  });

  it("after a PAR admin sends Leadership 360° requests", async () => {
    await hook(() => useSendLeadership360Requests(CYCLE)).mutateAsync([{ leaderEmail: ANA, reviewerEmails: [] }]);
    expectOnlyThisCycle(requestViews);
  });

  it("after a reviewer submits or declines a review, with their Leadership 360° drafts", async () => {
    await hook(() => useSubmitReview(CYCLE)).mutateAsync({
      employeeWorkEmail: ANA,
      payload: {} as never,
    });
    expect(sorted(staleViews(CYCLE))).toEqual(sorted([...requestViews, "par-360-review"]));
    // A reviewer's request lists in every cycle, as before: the side menu keeps its copy under cycle 0 while the 360°
    // window is closed, and the reviewer's email isn't among this change's details.
    expect(staleViews(OTHER_CYCLE)).toEqual(["par-360-review-requests"]);
    expect(stale(["leadership360-my-feedback", 3])).toBe(true);
    for (const k of untouched) expect(stale(k)).toBe(false);
  });

  it("after a reviewer submits a PAR 2.0 360° form", async () => {
    await hook(() => useSubmitReviewForm(CYCLE, ANA)).mutateAsync({});
    expectOnlyThisCycle([...requestViews, "par-review-form"]);
  });
});

describe("a change to PARs refreshes the employee's PAR and every screen's copy of the cycle's PARs", () => {
  const parViews = [...views.VIEWS_OF_PARS, "par-rating"];

  it("after a lead or PAR admin updates a PAR", async () => {
    await hook(() => useLeadRatingUpdate(CYCLE)).mutateAsync({ employeeEmail: ANA, parRatingId: 1, payload: {} });
    expectOnlyThisCycle(parViews);
  });

  it("not yet when a bulk update asks to refresh once at the end, then for everyone it updated", async () => {
    await hook(() => useLeadRatingUpdate(CYCLE)).mutateAsync({
      employeeEmail: ANA,
      parRatingId: 1,
      payload: {},
      refreshLater: true,
    });
    expectOnlyThisCycle([]);
    await hook(() => useRefreshAfterRatingUpdates(CYCLE))([ANA, "ben@example.com"]);
    expectOnlyThisCycle(parViews);
    expect(stale(key("par-rating", CYCLE, "ben@example.com"))).toBe(false); // not cached, so nothing to mark
  });

  it("after a save on a PAR, such as a lead's F2F status", async () => {
    await hook(() => useSaveParRating(CYCLE, ANA)).mutateAsync({ parRatingId: 1 });
    expectOnlyThisCycle(parViews);
  });

  it("after an employee shares their self-review", async () => {
    await hook(() => useShareSelfReview(CYCLE, ANA)).mutateAsync();
    expectOnlyThisCycle([...parViews, "par-self-review"]);
  });
});

describe("other changes", () => {
  it("a synced employee refreshes the cycle's PARs, their own, and who is in the cycle", async () => {
    await hook(() => useSyncEmployee(CYCLE)).mutateAsync(ANA);
    expectOnlyThisCycle([...views.VIEWS_OF_PARS, ...views.VIEWS_OF_PARTICIPANTS, "par-rating"]);
  });

  it("new quota groups refresh the groups, each lead's quotas and the slots left", async () => {
    await hook(() => usePostAdminQuotaGroups(CYCLE)).mutateAsync({ parSpecialRatingGroups: [], specialRatingQuotas: [] });
    expectOnlyThisCycle(views.VIEWS_OF_QUOTAS);
  });

  it.each([
    ["created", () => hook(() => useCreateParCycle()).mutateAsync({} as never)],
    ["changed", () => hook(() => useUpdateParCycle(CYCLE)).mutateAsync({} as never)],
  ])("a cycle %s refreshes the cycles and, in every cycle, the PARs and who is in it", async (_what, change) => {
    await change();
    for (const view of views.VIEWS_OF_CYCLES) expect(stale([view, "any"])).toBe(true);
    const everyCycle = sorted([...views.VIEWS_OF_PARS, ...views.VIEWS_OF_PARTICIPANTS, "par-rating"]);
    expect(sorted(staleViews(CYCLE))).toEqual(everyCycle);
    expect(sorted(staleViews(OTHER_CYCLE))).toEqual(everyCycle);
    for (const k of untouched) expect(stale(k)).toBe(false);
  });
});
