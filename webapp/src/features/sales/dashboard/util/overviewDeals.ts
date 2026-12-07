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

import type { DealSummary } from "../../meddpicc/types";

/** How far ahead a close date counts as "closing soon". */
export const CLOSING_SOON_DAYS = 30;
/** How many deals a list on the Overview shows before pointing to Opportunities. */
export const OVERVIEW_LIST_LIMIT = 5;

export interface DealsOverview {
  /** Deals not closed. */
  open: number;
  /** Open deals with at least one flag. */
  needingAttention: number;
  /** Open deals with MEDDPICC proposals waiting for a decision. */
  withProposals: number;
  /** Open deals whose close date falls from today to `CLOSING_SOON_DAYS` days ahead. */
  closingSoon: number;
}

/** A local date as `YYYY-MM-DD`, the form Salesforce close dates are in. */
export function isoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `YYYY-MM-DD` for the day `days` after `from`, in local time. */
export function isoDateAfter(from: Date, days: number): string {
  return isoDate(new Date(from.getFullYear(), from.getMonth(), from.getDate() + days));
}

const isOpen = (deal: DealSummary) => !deal.isClosed;
const flagCount = (deal: DealSummary) => deal.flags?.length ?? 0;
const closeDay = (deal: DealSummary) => deal.closeDate?.slice(0, 10) ?? null;

/** Open deals closing from today to `CLOSING_SOON_DAYS` ahead, soonest first. */
export function closingSoonDeals(deals: DealSummary[], now: Date): DealSummary[] {
  const today = isoDate(now);
  const last = isoDateAfter(now, CLOSING_SOON_DAYS);
  return deals
    .filter((deal) => {
      const day = closeDay(deal);
      return isOpen(deal) && day !== null && day >= today && day <= last;
    })
    .sort((a, b) => (closeDay(a) as string).localeCompare(closeDay(b) as string) || a.name.localeCompare(b.name));
}

/** Open deals with a flag: most flags first, then the soonest close date, deals without one last. */
export function dealsNeedingAttention(deals: DealSummary[]): DealSummary[] {
  return deals
    .filter((deal) => isOpen(deal) && flagCount(deal) > 0)
    .sort(
      (a, b) =>
        flagCount(b) - flagCount(a) ||
        (closeDay(a) ?? "9999-12-31").localeCompare(closeDay(b) ?? "9999-12-31") ||
        a.name.localeCompare(b.name),
    );
}

/** The headline numbers for a list of deals. */
export function summariseDeals(deals: DealSummary[], now: Date): DealsOverview {
  const open = deals.filter(isOpen);
  return {
    open: open.length,
    needingAttention: dealsNeedingAttention(deals).length,
    withProposals: open.filter((deal) => deal.pendingCount > 0).length,
    closingSoon: closingSoonDeals(deals, now).length,
  };
}
