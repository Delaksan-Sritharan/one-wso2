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

// The travel budget endpoints of the Engagement App Backend: wire types, the views the screens use, and one hook each.

import { authedDelete, authedPost, authedPut } from "@api/http";
import { engagementServiceUrls as urls, type EngagementQueryParams } from "@config/apiConfig";
import { isPreviewEnabled } from "@config/previewFeatures";
import { tripBudget } from "./engagementMappers";
import type { WTripBudget } from "./engagementWire";
import type { BudgetApproval, TripBudget } from "./engagementTypes";
import { useEngagementGet } from "./useEngagementApi";
import { useEngagementMutation } from "./useEngagementMutations";

const MINUTE = 60 * 1000;

export type SuggestionSource = "ENGAGEMENT" | "ALLOCATION_TYPE" | "REGION" | "TEAM" | "NONE";
export type RuleKind = "LINE" | "REGION" | "TEAM" | "ENGAGEMENT" | "NONE";

// ---------------------------------------------------------------- wire

interface WLineRef {
  lineId: number;
  code?: string;
  name: string;
}

interface WFigures {
  budgetUsd: number;
  spentUsd: number;
  committedUsd: number;
  leftUsd: number;
  usedPercent: number;
}

export interface WBudgetLine {
  id: number;
  year: number;
  code: string;
  functionName: string;
  subFunction: string;
  name?: string;
  holderEmails?: string[] | null;
  amountUsd: number;
  /** Trips on the line need one of its owners to approve. Never true without an owner. */
  approvalRequired?: boolean;
  status: string;
  sortOrder: number;
}

export interface WBudgetPreview {
  inScope: boolean;
  year?: number;
  country?: string;
  suggested?: (WLineRef & { code: string }) | null;
  source?: SuggestionSource;
  line?: (WFigures & { lineId: number; name: string; holderEmails?: string[] | null }) | null;
  alternatives?: (Partial<WFigures> & { lineId: number; code: string; name: string; leftUsd: number })[];
  typicalCost?: { usd?: number | null; basis: "country" | "global" | "none"; sampleSize: number } | null;
  warning?: boolean;
  ratesPending?: boolean;
}

export interface WBudgetSummary {
  year: number;
  startDate: string;
  endDate: string;
  asOf: string;
  /** Optional: the years that have a budget, for the year select. */
  years?: number[];
  ratesPending: boolean;
  expenseAvailable: boolean;
  lines: (WFigures & {
    lineId: number;
    code: string;
    functionName: string;
    name: string;
    holderEmails?: string[] | null;
    approvalRequired?: boolean;
    status: string;
    trips: number;
    openTripsWithoutCost: number;
  })[];
  totals: WFigures;
  unassigned: { spentUsd: number; tripsWithoutLine: number; noTripSpendUsd: number };
  needsLineCount: number;
  unconverted: { count: number; currencies: string[] };
}

interface WNeedsLineItem {
  jobNumber: string;
  travellerEmail: string;
  travellerName?: string | null;
  country?: string | null;
  startDate: string;
  endDate: string;
  status: string;
  engagementId?: string | null;
  engagementType?: string | null;
  customerName?: string | null;
  suggested?: { lineId: number; name: string } | null;
}

interface WRule {
  allocationTypeId: number;
  ruleKind: RuleKind;
  lineCode?: string | null;
}

interface WRegionRule {
  region: string;
  subRegion?: string | null;
  lineCode?: string | null;
}

// ---------------------------------------------------------------- views

export interface BudgetLine {
  readonly id: number;
  readonly year: number;
  readonly code: string;
  readonly functionName: string;
  readonly subFunction: string;
  /** "Sales: EU". */
  readonly name: string;
  /** Work emails of the owners (the API calls them holders); names and photos come from the people directory. */
  readonly holderEmails: readonly string[];
  readonly amountUsd: number;
  /** Trips on the line need one of the owners to approve. Needs at least one owner. */
  readonly approvalRequired: boolean;
  readonly status: "Active" | "Retired";
  readonly sortOrder: number;
}

export interface LineFigures {
  readonly budgetUsd: number;
  readonly spentUsd: number;
  readonly committedUsd: number;
  readonly leftUsd: number;
  readonly usedPercent: number;
}

export interface BudgetPreview {
  readonly inScope: boolean;
  readonly country?: string;
  readonly suggested?: { readonly lineId: number; readonly code: string; readonly name: string };
  readonly source: SuggestionSource;
  readonly line?: LineFigures & { readonly lineId: number; readonly name: string; readonly holderEmails: readonly string[] };
  /** Every active line, each with its figures so the card can show the meter for whichever one is picked. */
  readonly alternatives: readonly (LineFigures & { readonly lineId: number; readonly code: string; readonly name: string })[];
  readonly typicalCost?: { readonly usd?: number; readonly basis: "country" | "global" | "none"; readonly sampleSize: number };
  readonly warning: boolean;
  readonly ratesPending: boolean;
}

export interface SummaryLine extends LineFigures {
  readonly lineId: number;
  readonly functionName: string;
  /** The sub function ("EU"): the Budget Line column. */
  readonly name: string;
  readonly holderEmails: readonly string[];
  readonly approvalRequired: boolean;
  readonly status: string;
  readonly trips: number;
  readonly openTripsWithoutCost: number;
}

export interface BudgetSummary {
  readonly year: number;
  readonly years: readonly number[];
  readonly ratesPending: boolean;
  readonly expenseAvailable: boolean;
  readonly lines: readonly SummaryLine[];
  readonly totals: LineFigures;
  readonly unassigned: { readonly spentUsd: number; readonly tripsWithoutLine: number; readonly noTripSpendUsd: number };
  readonly needsLineCount: number;
  /** Rows left out because they have no exchange rate. */
  readonly unconverted: { readonly count: number; readonly currencies: readonly string[] };
}

export interface NeedsLineItem {
  readonly jobNumber: string;
  readonly travellerEmail: string;
  readonly travellerName: string;
  readonly country: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly engagementId?: string;
  readonly engagementType?: string;
  readonly customerName?: string;
  readonly suggested?: { readonly lineId: number; readonly name: string };
}

export interface AllocationTypeRule {
  readonly allocationTypeId: string;
  readonly ruleKind: RuleKind;
  readonly lineCode?: string;
}

// ---------------------------------------------------------------- mappers

const opt = (x: string | null | undefined): string | undefined => (x ? x : undefined);

const PREFIX: Readonly<Record<string, string>> = { Sales: "Sales", "Research and Development": "R&D", "General Administration": "G&A" };

/** "Sales: EU", "R&D: Choreo Cloud", and the bare sub function for COS and Marketing. */
export const budgetLineName = (l: Pick<WBudgetLine, "functionName" | "subFunction">): string =>
  PREFIX[l.functionName] ? `${PREFIX[l.functionName]}: ${l.subFunction}` : l.subFunction;

export const budgetLine = (l: WBudgetLine): BudgetLine => ({
  id: l.id,
  year: l.year,
  code: l.code,
  functionName: l.functionName,
  subFunction: l.subFunction,
  name: l.name || budgetLineName(l),
  holderEmails: l.holderEmails ?? [],
  amountUsd: l.amountUsd,
  approvalRequired: Boolean(l.approvalRequired) && (l.holderEmails ?? []).length > 0,
  status: l.status === "Retired" ? "Retired" : "Active",
  sortOrder: l.sortOrder,
});

const figures = (f: WFigures): LineFigures => ({ budgetUsd: f.budgetUsd, spentUsd: f.spentUsd, committedUsd: f.committedUsd, leftUsd: f.leftUsd, usedPercent: f.usedPercent });

export const budgetPreview = (p: WBudgetPreview): BudgetPreview => ({
  inScope: p.inScope,
  country: opt(p.country),
  suggested: p.suggested ? { lineId: p.suggested.lineId, code: p.suggested.code, name: p.suggested.name } : undefined,
  source: p.source ?? "NONE",
  line: p.line ? { ...figures(p.line), lineId: p.line.lineId, name: p.line.name, holderEmails: p.line.holderEmails ?? [] } : undefined,
  alternatives: (p.alternatives ?? []).map((a) => ({
    lineId: a.lineId,
    code: a.code,
    name: a.name,
    leftUsd: a.leftUsd,
    budgetUsd: a.budgetUsd ?? a.leftUsd,
    spentUsd: a.spentUsd ?? 0,
    committedUsd: a.committedUsd ?? 0,
    usedPercent: a.usedPercent ?? 0,
  })),
  typicalCost: p.typicalCost ? { usd: p.typicalCost.usd ?? undefined, basis: p.typicalCost.basis, sampleSize: p.typicalCost.sampleSize } : undefined,
  warning: Boolean(p.warning),
  ratesPending: Boolean(p.ratesPending),
});

export const budgetSummary = (s: WBudgetSummary): BudgetSummary => ({
  year: s.year,
  years: s.years ?? [],
  ratesPending: s.ratesPending,
  expenseAvailable: s.expenseAvailable,
  lines: s.lines.map((l) => ({ ...figures(l), lineId: l.lineId, functionName: l.functionName, name: l.name, holderEmails: l.holderEmails ?? [], approvalRequired: Boolean(l.approvalRequired), status: l.status, trips: l.trips, openTripsWithoutCost: l.openTripsWithoutCost })),
  totals: figures(s.totals),
  unassigned: s.unassigned,
  needsLineCount: s.needsLineCount,
  unconverted: { count: s.unconverted?.count ?? 0, currencies: s.unconverted?.currencies ?? [] },
});

const needsLineItem = (i: WNeedsLineItem): NeedsLineItem => ({
  jobNumber: i.jobNumber,
  travellerEmail: i.travellerEmail,
  travellerName: i.travellerName || i.travellerEmail,
  country: i.country ?? "",
  startDate: i.startDate,
  endDate: i.endDate,
  engagementId: opt(i.engagementId),
  engagementType: opt(i.engagementType),
  customerName: opt(i.customerName),
  suggested: i.suggested ?? undefined,
});

const rule = (r: WRule): AllocationTypeRule => ({ allocationTypeId: String(r.allocationTypeId), ruleKind: r.ruleKind, lineCode: opt(r.lineCode) });

// ---------------------------------------------------------------- reads

/** Every budget read asks only while the preview feature is on. */
const on = (enabled: boolean): boolean => enabled && isPreviewEnabled("travelBudgets");

export interface PreviewParams {
  readonly engagementId: string;
  readonly travellerEmail: string;
  readonly startDate: string;
  readonly endDate: string;
}

export const useBudgetPreview = (params: PreviewParams, enabled: boolean) =>
  useEngagementGet(["budgets", "preview", params], urls.budgetPreview({ ...params }), budgetPreview, { enabled: on(enabled), staleTime: MINUTE });

export const useBudgetSummary = (year?: number, enabled = true) =>
  useEngagementGet(["budgets", "summary", year], urls.budgetSummary(year), budgetSummary, { enabled: on(enabled), staleTime: MINUTE });

export const useBudgetLines = (year?: number, includeRetired = false, enabled = true) =>
  useEngagementGet(["budgets", "lines", year, includeRetired], urls.budgetLines(year, includeRetired), (w: { lines: WBudgetLine[] }) => w.lines.map(budgetLine), {
    enabled: on(enabled),
    staleTime: 5 * MINUTE,
  });

export const useAllocationTypeRules = (enabled = true) =>
  useEngagementGet(["budgets", "rules"], urls.budgetRules, (w: { rules: WRule[] }) => w.rules.map(rule), { enabled: on(enabled), staleTime: 5 * MINUTE });

/** The funding region to Sales line rules, for the customer engagement form's suggestion. */
export interface RegionRule {
  readonly region: string;
  readonly subRegion?: string;
  readonly lineCode?: string;
}

export const useRegionRules = (enabled = true) =>
  useEngagementGet(
    ["budgets", "region-rules"],
    urls.budgetRegionRules,
    (w: { rules: WRegionRule[] }): RegionRule[] => w.rules.map((r) => ({ region: r.region, subRegion: opt(r.subRegion), lineCode: opt(r.lineCode) })),
    { enabled: on(enabled), staleTime: 5 * MINUTE },
  );

export const useNeedsBudgetLine = (params: EngagementQueryParams, enabled = true) =>
  useEngagementGet(
    ["budgets", "needs-line", params],
    urls.budgetNeedsLine(params),
    (w: { items: WNeedsLineItem[]; total: number }) => ({ items: w.items.map(needsLineItem), total: w.total }),
    { enabled: on(enabled), keepPrevious: true },
  );

// ---------------------------------------------------------------- approvals

interface WApprovalItem {
  jobNumber: string;
  travellerEmail?: string | null;
  travellerName?: string | null;
  country?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  allocationType?: string | null;
  customerName?: string | null;
  line?: { lineId: number; name: string } | null;
  leftUsd?: number | null;
  typicalCostUsd?: number | null;
  allocatorEmail?: string | null;
  allocatorName?: string | null;
  approval: { status: "Pending" | "Approved" | "Rejected"; reason?: string | null; decidedBy?: string | null; decidedAt?: string | null };
  canDecide: boolean;
}

/** A trip in the Budget Approvals list. */
export interface BudgetApprovalItem {
  readonly jobNumber: string;
  readonly travellerEmail: string;
  readonly travellerName: string;
  readonly country: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly allocationType?: string;
  readonly customerName?: string;
  readonly lineName: string;
  readonly leftUsd?: number;
  readonly typicalCostUsd?: number;
  readonly allocatorEmail?: string;
  readonly allocatorName?: string;
  readonly approval: BudgetApproval;
  /** The caller owns the line and the trip is still waiting. */
  readonly canDecide: boolean;
}

const approvalItem = (i: WApprovalItem): BudgetApprovalItem => ({
  jobNumber: i.jobNumber,
  travellerEmail: i.travellerEmail ?? "",
  travellerName: i.travellerName || i.travellerEmail || "",
  country: i.country ?? "",
  startDate: i.startDate ?? "",
  endDate: i.endDate ?? "",
  allocationType: opt(i.allocationType),
  customerName: opt(i.customerName),
  lineName: i.line?.name ?? "",
  leftUsd: i.leftUsd ?? undefined,
  typicalCostUsd: i.typicalCostUsd ?? undefined,
  allocatorEmail: opt(i.allocatorEmail),
  allocatorName: opt(i.allocatorName) ?? opt(i.allocatorEmail),
  approval: { status: i.approval.status, reason: opt(i.approval.reason), decidedBy: opt(i.approval.decidedBy), decidedAt: opt(i.approval.decidedAt) },
  canDecide: i.canDecide,
});

/**
 * The trips waiting for the signed-in owner's approval (`status` "pending", the default) or decided in the last 90 days ("decided").
 * `approver` is false for a person who owns no line, so the tab stays hidden.
 */
export const useBudgetApprovals = (params: EngagementQueryParams, enabled = true) =>
  useEngagementGet(
    ["budgets", "approvals", params],
    urls.budgetApprovals(params),
    (w: { items: WApprovalItem[]; total: number; approver?: boolean }) => ({ items: w.items.map(approvalItem), total: w.total, approver: Boolean(w.approver) }),
    { enabled: on(enabled), keepPrevious: true, staleTime: MINUTE },
  );

// ---------------------------------------------------------------- writes

const BUDGETS: readonly (readonly unknown[])[] = [["budgets"]];

export interface BudgetLineInput {
  readonly year: number;
  readonly code: string;
  readonly functionName: string;
  readonly subFunction: string;
  /** The whole set of owners; leave out to keep the current ones. */
  readonly holderEmails?: readonly string[];
  readonly amountUsd: number;
  readonly sortOrder: number;
  /** Left out by an older build: the line keeps its switch. */
  readonly approvalRequired?: boolean;
  readonly status?: "Active" | "Retired";
}

/** Add a line (no `id`, with its idempotency key) or save all of an existing line's fields. */
export const useSaveBudgetLine = () =>
  useEngagementMutation(
    ({ id, body, idempotencyKey }: { id?: number; body: BudgetLineInput; idempotencyKey?: string }, token) => {
      if (id === undefined) return authedPost<unknown>(urls.budgetLines(), token, body, idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined);
      const { functionName, subFunction, holderEmails, amountUsd, sortOrder, status, approvalRequired } = body;
      return authedPut<unknown>(urls.budgetLine(id), token, {
        functionName,
        subFunction,
        holderEmails,
        amountUsd,
        sortOrder,
        status: status ?? "Active",
        approvalRequired,
      });
    },
    () => BUDGETS,
    true,
  );

export const useRetireBudgetLine = () => useEngagementMutation(({ id }: { id: number }, token) => authedDelete(urls.budgetLine(id), token), () => BUDGETS, true);

export const useSaveAllocationTypeRule = () =>
  useEngagementMutation(
    ({ allocationTypeId, ruleKind, lineCode }: { allocationTypeId: string; ruleKind: RuleKind; lineCode?: string }, token) =>
      authedPut<unknown>(urls.budgetRule(allocationTypeId), token, { ruleKind, lineCode }),
    () => BUDGETS,
    true,
  );

export const useSetTripBudgetLine = () =>
  useEngagementMutation(
    async ({ jobNumber, budgetLineId }: { jobNumber: string; budgetLineId: number | null }, token) => {
      const res = await authedPut<WTripBudget>(urls.tripBudgetLine(jobNumber), token, { budgetLineId });
      return res ? tripBudget(res) : null;
    },
    () => [...BUDGETS, ["travel-requests"]],
    true,
  );

/** An owner approves or rejects (with an optional reason) a trip waiting on a line they own. Any one owner decides, once. */
export const useDecideBudgetApproval = () =>
  useEngagementMutation(
    async ({ jobNumber, decision, reason }: { jobNumber: string; decision: "Approved" | "Rejected"; reason?: string }, token): Promise<TripBudget | null> => {
      const res = await authedPost<WTripBudget>(urls.tripBudgetApproval(jobNumber), token, { decision, reason: reason?.trim() || undefined });
      return res ? tripBudget(res) : null;
    },
    () => [...BUDGETS, ["travel-requests"]],
    true,
  );
