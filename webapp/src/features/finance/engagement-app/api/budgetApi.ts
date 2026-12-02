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
import type { AllocationTypeDef, EngagementTypeId } from "./engagementTypes";
import { useEngagementGet, useReferenceData } from "./useEngagementApi";
import { useEngagementAccess } from "./useEngagementUserInfo";
import { ALLOCATION_AFFECTS, useEngagementMutation } from "./useEngagementMutations";

const MINUTE = 60 * 1000;

export type RuleKind = "LINE" | "NONE";

// ---------------------------------------------------------------- wire

interface WFigures {
  budgetUsd: number;
  spentUsd: number;
  /** Approved trips that are not fully processed. */
  upcomingUsd: number;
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
  /** The allocation type's line needs its owners' approval before the travel request exists. */
  approvalRequired?: boolean;
  /** The allocation type has no line yet. */
  noLine?: boolean;
  /** Budgets are on in the app but the entity does not apply them. */
  notActive?: boolean;
  effectiveFrom?: string | null;
  enforcing?: boolean;
  line?: (WFigures & { lineId: number; name: string; holderEmails?: string[] }) | null;
  /** The line has nothing left, so a special approval is needed after the owners'. */
  needsSpecialApproval?: boolean;
  typicalCost?: { usd?: number | null; basis: "country" | "global" | "none"; sampleSize: number } | null;
  warning?: boolean;
  ratesPending?: boolean;
}

interface WAwaiting {
  /** Allocations waiting for an approval, at their typical cost. Shown beside the figures, not subtracted from Left. */
  awaitingApprovalUsd?: number;
  awaitingApprovalCount?: number;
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
  effectiveFrom?: string | null;
  enforcing?: boolean;
  /** The cost ledger or the awaiting list hit its limit: the figures are incomplete. */
  truncated?: boolean;
  lines: (WAwaiting & WFigures & {
    lineId: number;
    code: string;
    functionName: string;
    name: string;
    holderEmails?: string[] | null;
    approvalRequired?: boolean;
    status: string;
    trips: number;
    openTripsWithoutCost: number;
    unconvertedCount?: number;
    ratesPending?: boolean;
  })[];
  totals: WAwaiting & WFigures;
  unassigned: { spentUsd: number; tripsWithoutLine: number; noTripSpendUsd: number };
  unconverted: { count: number; currencies: string[] };
}

interface WRule {
  allocationTypeId: number;
  ruleKind: RuleKind;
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
  /** Upcoming trips: approved trips that are not fully processed. */
  readonly committedUsd: number;
  readonly leftUsd: number;
  readonly usedPercent: number;
}

/** When budget approval starts (RFC 3339) and whether it has. Before it, travel requests are created as usual. */
export interface GoLive {
  readonly effectiveFrom?: string;
  readonly enforcing: boolean;
}

export interface BudgetPreview {
  readonly inScope: boolean;
  readonly country?: string;
  readonly line?: LineFigures & { readonly lineId: number; readonly name: string; readonly holderEmails: readonly string[] };
  /** The line has nothing left, so a special approval is needed after the owners' approval. The server decides this. */
  readonly needsSpecialApproval: boolean;
  /** The travel request is created only after the line's owners approve. */
  readonly approvalRequired: boolean;
  /** The allocation type has no line yet, so the allocation waits for one. */
  readonly noLine: boolean;
  /** Budgets are not being applied right now. */
  readonly notActive: boolean;
  readonly goLive: GoLive;
  readonly typicalCost?: { readonly usd?: number; readonly basis: "country" | "global" | "none"; readonly sampleSize: number };
  readonly warning: boolean;
  readonly ratesPending: boolean;
}

/** Allocations waiting for an approval: a count and their typical cost. Not subtracted from Left. */
export interface AwaitingFigures {
  readonly awaitingApprovalUsd: number;
  readonly awaitingApprovalCount: number;
}

export interface SummaryLine extends LineFigures, AwaitingFigures {
  readonly lineId: number;
  readonly functionName: string;
  /** The sub function ("EU"): the Budget Line column. */
  readonly name: string;
  readonly holderEmails: readonly string[];
  readonly approvalRequired: boolean;
  readonly status: string;
  readonly trips: number;
  readonly openTripsWithoutCost: number;
  /** Costs left out of this line for want of an exchange rate. */
  readonly unconvertedCount: number;
  /** Rates for this line were still loading. */
  readonly ratesPending: boolean;
}

export interface BudgetSummary {
  readonly year: number;
  readonly years: readonly number[];
  readonly ratesPending: boolean;
  readonly expenseAvailable: boolean;
  readonly goLive: GoLive;
  readonly truncated: boolean;
  readonly lines: readonly SummaryLine[];
  readonly totals: LineFigures & AwaitingFigures;
  readonly unassigned: { readonly spentUsd: number; readonly tripsWithoutLine: number; readonly noTripSpendUsd: number };
  /** Rows left out because they have no exchange rate. */
  readonly unconverted: { readonly count: number; readonly currencies: readonly string[] };
}

export interface AllocationTypeRule {
  readonly allocationTypeId: string;
  readonly ruleKind: RuleKind;
  readonly lineCode?: string;
}

// ---------------------------------------------------------------- mappers

const opt = (x: string | null | undefined): string | undefined => (x ? x : undefined);

const goLive = (w: { effectiveFrom?: string | null; enforcing?: boolean }): GoLive => ({ effectiveFrom: opt(w.effectiveFrom), enforcing: Boolean(w.enforcing) });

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
  approvalRequired: Boolean(l.approvalRequired),
  status: l.status === "Retired" ? "Retired" : "Active",
  sortOrder: l.sortOrder,
});

const figures = (f: WFigures): LineFigures => ({ budgetUsd: f.budgetUsd, spentUsd: f.spentUsd, committedUsd: f.upcomingUsd, leftUsd: f.leftUsd, usedPercent: f.usedPercent });
const awaiting = (f: WAwaiting): AwaitingFigures => ({ awaitingApprovalUsd: f.awaitingApprovalUsd ?? 0, awaitingApprovalCount: f.awaitingApprovalCount ?? 0 });

export const budgetPreview = (p: WBudgetPreview): BudgetPreview => ({
  inScope: p.inScope,
  country: opt(p.country),
  approvalRequired: Boolean(p.approvalRequired),
  noLine: Boolean(p.noLine),
  notActive: Boolean(p.notActive),
  goLive: goLive(p),
  line: p.line ? { ...figures(p.line), lineId: p.line.lineId, name: p.line.name, holderEmails: p.line.holderEmails ?? [] } : undefined,
  needsSpecialApproval: Boolean(p.needsSpecialApproval),
  typicalCost: p.typicalCost ? { usd: p.typicalCost.usd ?? undefined, basis: p.typicalCost.basis, sampleSize: p.typicalCost.sampleSize } : undefined,
  warning: Boolean(p.warning),
  ratesPending: Boolean(p.ratesPending),
});

export const budgetSummary = (s: WBudgetSummary): BudgetSummary => ({
  year: s.year,
  years: s.years ?? [],
  ratesPending: s.ratesPending,
  expenseAvailable: s.expenseAvailable,
  goLive: goLive(s),
  truncated: Boolean(s.truncated),
  lines: s.lines.map((l) => ({ ...figures(l), ...awaiting(l), lineId: l.lineId, functionName: l.functionName, name: l.name, holderEmails: l.holderEmails ?? [], approvalRequired: Boolean(l.approvalRequired), status: l.status, trips: l.trips, openTripsWithoutCost: l.openTripsWithoutCost, unconvertedCount: l.unconvertedCount ?? 0, ratesPending: Boolean(l.ratesPending) })),
  totals: { ...figures(s.totals), ...awaiting(s.totals) },
  unassigned: s.unassigned,
  unconverted: { count: s.unconverted?.count ?? 0, currencies: s.unconverted?.currencies ?? [] },
});

const rule = (r: WRule): AllocationTypeRule => ({ allocationTypeId: String(r.allocationTypeId), ruleKind: r.ruleKind, lineCode: opt(r.lineCode) });

// ---------------------------------------------------------------- reads

/**
 * Whether a budget read may ask: only for what the server says is on. `"on"` reads (summary, lines, rules, leadership, readiness) work from the
 * preview stage, `"enforcing"` reads (preview, approvals) only from go-live. With no `budgets` from the server nothing asks.
 */
const useGate = (level: "on" | "enforcing", enabled: boolean): boolean => {
  const a = useEngagementAccess();
  return enabled && (level === "enforcing" ? a.budgetsEnforcing : a.budgetsOn);
};

export interface PreviewParams {
  readonly engagementId: string;
  readonly travellerEmail: string;
  readonly startDate: string;
  readonly endDate: string;
}

export const useBudgetPreview = (params: PreviewParams, enabled: boolean) =>
  useEngagementGet(["budgets", "preview", params], urls.budgetPreview({ ...params }), budgetPreview, { enabled: useGate("enforcing", enabled), staleTime: MINUTE });

export const useBudgetSummary = (year?: number, enabled = true) =>
  useEngagementGet(["budgets", "summary", year], urls.budgetSummary(year), budgetSummary, { enabled: useGate("on", enabled), staleTime: MINUTE });

/** The years that have budget lines (the backend sends each as an object with its dates), and the years a budget admin may start now. */
export const useBudgetYears = (enabled = true) =>
  useEngagementGet(
    ["budgets", "years"],
    urls.budgetYears,
    (w: { years?: (number | { year: number })[] | null; startable?: number[] | null }) => ({
      years: (w.years ?? []).map((y) => (typeof y === "number" ? y : y.year)),
      startable: w.startable ?? [],
    }),
    { enabled: useGate("on", enabled), staleTime: MINUTE },
  );

export const useBudgetLines = (year?: number, includeRetired = false, enabled = true) =>
  useEngagementGet(["budgets", "lines", year, includeRetired], urls.budgetLines(year, includeRetired), (w: { lines: WBudgetLine[] }) => w.lines.map(budgetLine), {
    enabled: useGate("on", enabled),
    staleTime: 5 * MINUTE,
  });

export const useAllocationTypeRules = (enabled = true) =>
  useEngagementGet(["budgets", "rules"], urls.budgetRules, (w: { rules: WRule[] }) => w.rules.map(rule), { enabled: useGate("on", enabled), staleTime: 5 * MINUTE });

// ---------------------------------------------------------------- approvals

/** What the approver sees and the server recorded with the decision. Over budget means nothing was left before this trip. */
export interface Breakdown {
  readonly lineBudgetUsd: number;
  readonly spentUsd: number;
  readonly upcomingUsd: number;
  readonly awaitingApprovalUsd: number;
  readonly leftUsd: number;
  /** This trip's typical cost: shown, never counted. */
  readonly typicalCostUsd?: number;
  readonly overBudget: boolean;
  /** Some costs could not be converted, so the line is treated as over budget. */
  readonly incompleteFigures: boolean;
  readonly note?: string;
}

export type ApprovalStage = "OWNER" | "LEADERSHIP";
export type ApprovalState = "Pending" | "PendingLeadership" | "Approved" | "Rejected" | "Withdrawn";

interface WBreakdown {
  lineBudgetUsd: number;
  spentUsd: number;
  upcomingUsd: number;
  awaitingApprovalUsd: number;
  leftUsd: number;
  typicalCostUsd?: number | null;
  overBudget: boolean;
  incompleteFigures?: boolean;
  note?: string | null;
}

interface WApprovalItem {
  allocationId?: string | null;
  stage?: ApprovalStage | null;
  jobNumber?: string | null;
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
  breakdown?: WBreakdown | null;
  approval: { status: ApprovalState; reason?: string | null; decidedBy?: string | null; decidedAt?: string | null };
  canDecide: boolean;
  stateKey?: string | null;
}

/** An allocation in the Travel Budgets approvals. Its job number is absent until the trip exists. */
export interface BudgetApprovalItem {
  readonly allocationId: string;
  readonly stage: ApprovalStage;
  readonly jobNumber?: string;
  readonly travellerEmail: string;
  readonly travellerName: string;
  readonly country: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly allocationType?: string;
  readonly customerName?: string;
  readonly lineName: string;
  readonly lineId?: number;
  readonly leftUsd?: number;
  readonly typicalCostUsd?: number;
  readonly allocatorName?: string;
  readonly breakdown?: Breakdown;
  readonly approval: { readonly status: ApprovalState; readonly reason?: string; readonly decidedBy?: string; readonly decidedAt?: string };
  /** The caller may decide this stage now. */
  readonly canDecide: boolean;
  /** The state of the row as shown. Sent back with the decision, so it applies only to what the approver saw. */
  readonly stateKey?: string;
}

const breakdown = (b: WBreakdown): Breakdown => ({
  lineBudgetUsd: b.lineBudgetUsd,
  spentUsd: b.spentUsd,
  upcomingUsd: b.upcomingUsd,
  awaitingApprovalUsd: b.awaitingApprovalUsd,
  leftUsd: b.leftUsd,
  typicalCostUsd: b.typicalCostUsd ?? undefined,
  overBudget: b.overBudget,
  incompleteFigures: Boolean(b.incompleteFigures),
  note: opt(b.note),
});

export const approvalItem = (i: WApprovalItem): BudgetApprovalItem => ({
  allocationId: i.allocationId ?? "",
  stage: i.stage ?? "OWNER",
  jobNumber: opt(i.jobNumber),
  travellerEmail: i.travellerEmail ?? "",
  travellerName: i.travellerName || i.travellerEmail || "",
  country: i.country ?? "",
  startDate: i.startDate ?? "",
  endDate: i.endDate ?? "",
  allocationType: opt(i.allocationType),
  customerName: opt(i.customerName),
  lineName: i.line?.name ?? "",
  lineId: i.line?.lineId,
  leftUsd: i.leftUsd ?? undefined,
  typicalCostUsd: i.typicalCostUsd ?? undefined,
  allocatorName: opt(i.allocatorName) ?? opt(i.allocatorEmail),
  breakdown: i.breakdown ? breakdown(i.breakdown) : undefined,
  approval: { status: i.approval.status, reason: opt(i.approval.reason), decidedBy: opt(i.approval.decidedBy), decidedAt: opt(i.approval.decidedAt) },
  canDecide: i.canDecide,
  stateKey: opt(i.stateKey),
});

/** The row's identity: its allocation. */
export const approvalKey = (i: BudgetApprovalItem): string => i.allocationId;

export interface BudgetApprovalPage {
  readonly items: readonly BudgetApprovalItem[];
  readonly total: number;
  /** A leadership approver: the Leadership section is shown. */
  readonly leadership: boolean;
  /** Budgets are not being applied right now: nothing to decide. */
  readonly notActive: boolean;
  readonly goLive: GoLive;
}

/**
 * The allocations waiting for the signed-in person's budget decision (`status` "pending", the default) or decided in the last 90 days ("decided").
 */
export const useBudgetApprovals = (params: EngagementQueryParams, enabled = true) =>
  useEngagementGet(
    ["budgets", "approvals", params],
    urls.budgetApprovals(params),
    (w: { items: WApprovalItem[]; total: number; approver?: boolean; leadership?: boolean; notActive?: boolean; effectiveFrom?: string | null; enforcing?: boolean }): BudgetApprovalPage => ({
      items: w.items.map(approvalItem),
      total: w.total,
      leadership: Boolean(w.leadership),
      notActive: Boolean(w.notActive),
      goLive: goLive(w),
    }),
    { enabled: useGate("enforcing", enabled), keepPrevious: true, staleTime: MINUTE },
  );

// ---------------------------------------------------------------- leadership approvers

/** The people who approve an allocation whose line has nothing left, after its owners. */
export const useLeadershipApprovers = (enabled = true) =>
  useEngagementGet(["budgets", "leadership-approvers"], urls.budgetLeadershipApprovers, (w: { emails: string[] }): readonly string[] => w.emails ?? [], {
    enabled: useGate("on", enabled),
    staleTime: MINUTE,
  });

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

/** Add a line (no `id`, with its idempotency key) or save all of an existing line's fields. Settles once the lists are read again, so the table shows the new figures when the toast does. */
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
    // A renamed line also shows on the allocation rows and trips that carry it.
    () => ALLOCATION_AFFECTS,
  );

export const useRetireBudgetLine = () => useEngagementMutation(({ id }: { id: number }, token) => authedDelete(urls.budgetLine(id), token), () => ALLOCATION_AFFECTS);

/** The allocation type of an engagement or allocation, with its budget line once budget approval has started. */
export const useAllocationTypeOf = (typeId: EngagementTypeId | undefined, name: string | undefined): AllocationTypeDef | undefined => {
  const ref = useReferenceData();
  return ref.data?.engagementTypes.find((t) => t.id === typeId)?.allocationTypes.find((a) => a.name === name);
};

/** Tells the Travel Team that an allocation type has no budget line. The caller is copied on the email. `message` is the server's, when it has one. */
export const useInformTravelTeam = () =>
  useEngagementMutation(
    ({ allocationTypeId, engagementId }: { allocationTypeId: string; engagementId?: string }, token) =>
      authedPost<{ sent?: boolean; message?: string }>(urls.budgetLineRequests, token, { allocationTypeId: Number(allocationTypeId), engagementId }),
    () => [],
  );

/** Starts a year with a copy of the earlier year's lines, amounts, owners and approval settings. Settles once the years and lines are read again. */
export const useStartBudgetYear = () =>
  useEngagementMutation(({ year }: { year: number }, token) => authedPost<{ year?: number }>(urls.budgetYears, token, { year }), () => BUDGETS);

/**
 * Replaces the whole set of leadership approvers (a super admin of both apps). Not a background write: the mutation settles only after the list is read
 * again, so the next edit is built from what the server holds.
 */
export const useSaveLeadershipApprovers = () =>
  useEngagementMutation(
    ({ emails }: { emails: readonly string[] }, token) => authedPut<{ emails: string[] }>(urls.budgetLeadershipApprovers, token, { emails }),
    () => BUDGETS,
  );

/** Sets another budget line on a Rejected allocation. Only a super admin of both apps may, and only while it is Rejected. */
export const useSetAllocationBudgetLine = () =>
  useEngagementMutation(
    ({ allocationId, budgetLineId }: { allocationId: string; budgetLineId: number }, token) => authedPut<unknown>(urls.allocationBudgetLine(allocationId), token, { budgetLineId }),
    () => ALLOCATION_AFFECTS,
    true,
  );

/** What a decision led to, from the server's answer: Approved (the trip is created), PendingLeadership (leadership decides next) or Rejected. */
export type ApprovalOutcome = "Approved" | "PendingLeadership" | "Rejected";

/**
 * An approver approves or rejects (a rejection needs a reason in the screen) what is waiting at their stage. The server picks the stage and works out the
 * figures, so none are sent.
 */
export const useDecideBudgetApproval = () =>
  useEngagementMutation(
    async ({ item, decision, reason }: { item: BudgetApprovalItem; decision: "Approved" | "Rejected"; reason?: string }, token): Promise<ApprovalOutcome> => {
      const res = await authedPost<{ state?: string } | null>(urls.allocationBudgetApproval(item.allocationId), token, {
        decision,
        reason: reason?.trim() || undefined,
        // From the item the dialog was opened with, not read again at click time: a changed row answers 409.
        stateKey: item.stateKey,
      });
      return res?.state === "PendingLeadership" ? "PendingLeadership" : res?.state === "Rejected" ? "Rejected" : decision === "Rejected" ? "Rejected" : "Approved";
    },
    () => ALLOCATION_AFFECTS,
    true,
  );

// ---------------------------------------------------------------- go-live readiness

export type ReadinessCode = "budget_year" | "types_without_line" | "lines_without_owner" | "leadership_empty" | "line_recipients_empty";

export interface ReadinessCheck {
  readonly code: ReadinessCode | string;
  readonly ok: boolean;
  /** How many things fail the check. */
  readonly count: number;
  /** The server's sentence. */
  readonly message: string;
  /** The first of the things that fail. */
  readonly items: readonly string[];
}

/** What is still missing before budget approval is enforced (a super admin of both apps). */
export interface Readiness {
  readonly goLive: GoLive;
  /** False while the budget tables are not installed: no checks are made. */
  readonly installed: boolean;
  readonly ready: boolean;
  readonly checks: readonly ReadinessCheck[];
}

export const useBudgetReadiness = (enabled = true) =>
  useEngagementGet(
    ["budgets", "readiness"],
    urls.budgetReadiness,
    (w: { effectiveFrom?: string | null; enforcing?: boolean; installed?: boolean; ready?: boolean; checks?: { code: string; ok: boolean; count?: number; message?: string; items?: string[] | null }[] }): Readiness => ({
      goLive: goLive(w),
      installed: w.installed !== false,
      ready: Boolean(w.ready),
      checks: (w.checks ?? []).map((c) => ({ code: c.code, ok: c.ok, count: c.count ?? 0, message: c.message ?? "", items: c.items ?? [] })),
    }),
    { enabled: useGate("on", enabled), staleTime: MINUTE },
  );
