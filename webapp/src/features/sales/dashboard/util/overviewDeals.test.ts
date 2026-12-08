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

import { describe, expect, it } from "vitest";
import type { DealFlag, DealSummary } from "../../meddpicc/types";
import {
  closingSoonDeals,
  dealsByOwner,
  dealsByRegion,
  dealsNeedingAttention,
  isoDate,
  isoDateAfter,
  mostCommonRegion,
  summariseDeals,
} from "./overviewDeals";

const NOW = new Date(2026, 11, 7, 10, 0);
const flag = (code: DealFlag["code"]): DealFlag => ({ code, title: code, detail: "", nextStep: "" });

const deal = (name: string, extra: Partial<DealSummary> = {}): DealSummary =>
  ({
    opportunityId: name,
    name,
    accountId: "a",
    accountName: "Acme",
    stage: "Qualify",
    recordType: "New",
    amount: null,
    currencyIsoCode: null,
    closeDate: null,
    ownerName: null,
    ownerEmail: null,
    isClosed: false,
    lastCallAt: null,
    callCount: 0,
    pendingCount: 0,
    dealState: {},
    ...extra,
  }) as DealSummary;

describe("isoDate", () => {
  it("writes a local date as YYYY-MM-DD", () => {
    expect(isoDate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
  it("counts days across a month and a year", () => {
    expect(isoDateAfter(new Date(2026, 11, 7), 30)).toBe("2027-01-06");
  });
});

describe("closingSoonDeals", () => {
  it("keeps open deals closing from today to 30 days ahead, soonest first", () => {
    const deals = [
      deal("late", { closeDate: "2027-01-06" }),
      deal("today", { closeDate: "2026-12-07" }),
      deal("past", { closeDate: "2026-12-06" }),
      deal("far", { closeDate: "2027-01-07" }),
      deal("none"),
      deal("closed", { closeDate: "2026-12-10", isClosed: true }),
      deal("mid", { closeDate: "2026-12-20T00:00:00.000Z" }),
    ];
    expect(closingSoonDeals(deals, NOW).map((d) => d.name)).toEqual(["today", "mid", "late"]);
  });
});

describe("dealsNeedingAttention", () => {
  it("orders by number of flags, then close date with undated deals last", () => {
    const deals = [
      deal("one-late", { flags: [flag("GONE_QUIET")], closeDate: "2027-02-01" }),
      deal("two", { flags: [flag("GONE_QUIET"), flag("STUCK_IN_STAGE")], closeDate: "2027-03-01" }),
      deal("one-undated", { flags: [flag("GONE_QUIET")] }),
      deal("one-early", { flags: [flag("STUCK_IN_STAGE")], closeDate: "2026-12-20" }),
      deal("clean", { flags: [] }),
      deal("older-backend"),
      deal("closed", { flags: [flag("GONE_QUIET")], isClosed: true }),
    ];
    expect(dealsNeedingAttention(deals).map((d) => d.name)).toEqual(["two", "one-early", "one-late", "one-undated"]);
  });
});

describe("summariseDeals", () => {
  it("counts open deals, flagged deals, deals with proposals and deals closing soon", () => {
    const deals = [
      deal("a", { flags: [flag("GONE_QUIET")], pendingCount: 2, closeDate: "2026-12-15" }),
      deal("b", { pendingCount: 1 }),
      deal("c", { closeDate: "2026-12-08" }),
      deal("closed", { isClosed: true, pendingCount: 3, flags: [flag("GONE_QUIET")] }),
    ];
    expect(summariseDeals(deals, NOW)).toEqual({ open: 3, needingAttention: 1, withProposals: 2, closingSoon: 2 });
  });
  it("is all zeros for no deals", () => {
    expect(summariseDeals([], NOW)).toEqual({ open: 0, needingAttention: 0, withProposals: 0, closingSoon: 0 });
  });
});

describe("mostCommonRegion", () => {
  it("is the region of most open deals, ignoring closed deals and breaking ties alphabetically", () => {
    const deals = [
      deal("a", { salesRegion: "NA" }),
      deal("b", { salesRegion: "EU" }),
      deal("c", { salesRegion: "NA", isClosed: true }),
      deal("d", { salesRegion: "NA", isClosed: true }),
      deal("e"),
    ];
    expect(mostCommonRegion(deals)).toBe("EU");
    expect(mostCommonRegion([deal("x", { salesRegion: "APAC" }), deal("y", { salesRegion: "APAC" }), ...deals])).toBe("APAC");
  });
  it("is null when no open deal has a region", () => {
    expect(mostCommonRegion([deal("a"), deal("b", { salesRegion: "EU", isClosed: true })])).toBeNull();
    expect(mostCommonRegion([])).toBeNull();
  });
});

describe("dealsByOwner", () => {
  it("counts each owner's open deals, flags, proposals, close dates, value per currency and latest call", () => {
    const deals = [
      deal("a", { ownerEmail: "Ann@x.com", ownerName: "Ann", amount: 100, currencyIsoCode: "USD", flags: [flag("GONE_QUIET")], pendingCount: 1, closeDate: "2026-12-15", lastCallAt: "2026-12-01T10:00:00Z" }),
      deal("b", { ownerEmail: "ann@x.com", ownerName: "Ann", amount: 50, currencyIsoCode: "EUR", lastCallAt: "2026-12-05T10:00:00Z" }),
      deal("c", { ownerEmail: "bob@x.com", ownerName: "Bob", amount: 25, currencyIsoCode: "USD" }),
      deal("d", { ownerEmail: "bob@x.com", ownerName: "Bob", amount: 25, currencyIsoCode: "USD" }),
      deal("e", { ownerEmail: "bob@x.com", ownerName: "Bob", isClosed: true }),
      deal("f"),
    ];
    const rows = dealsByOwner(deals, NOW);
    expect(rows.map((r) => [r.label, r.open])).toEqual([["Ann", 2], ["Bob", 2], ["No owner", 1]]);
    expect(rows[0]).toMatchObject({ flagged: 1, withProposals: 1, closingSoon: 1, value: { USD: 100, EUR: 50 }, lastCallAt: "2026-12-05T10:00:00Z" });
    expect(rows[1].value).toEqual({ USD: 50 });
  });
});

describe("dealsByOwner without emails", () => {
  it("keeps differently named owners with no email in separate rows", () => {
    const rows = dealsByOwner(
      [deal("a", { ownerName: "Cy", ownerEmail: null, amount: 10, currencyIsoCode: "USD" }), deal("b", { ownerName: "Di", ownerEmail: null, amount: 20, currencyIsoCode: "USD" })],
      NOW,
    );
    expect(rows.map((r) => [r.label, r.open, r.value.USD]).sort()).toEqual([["Cy", 1, 10], ["Di", 1, 20]]);
  });
});

describe("dealsByRegion", () => {
  it("groups open deals by region with the deals that have none last by count", () => {
    const deals = [
      deal("a", { salesRegion: "EU" }),
      deal("b", { salesRegion: "APAC" }),
      deal("c", { salesRegion: "APAC" }),
      deal("d"),
      deal("e", { salesRegion: "EU", isClosed: true }),
    ];
    expect(dealsByRegion(deals, NOW).map((r) => [r.label, r.open])).toEqual([["APAC", 2], ["EU", 1], ["No region", 1]]);
  });
});
