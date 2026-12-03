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

import type { UrlViewCodec } from "@hooks/useUrlViewState";
import type { RewardsClaimApprover, RewardsClaimStatus, RewardsClaimSummary } from "../api/rewardsTypes";
import { formatDate, instantDate } from "./civilDate";

/** "RW-" and at least four digits, and nothing else: the whole of a claim number. */
const CLAIM_NUMBER = /^RW-\d{4,}$/;

/** Whether `value` is a claim number, and so safe to put in a request path or on screen as text. */
export function isClaimNumber(value: string | null | undefined): value is string {
  return typeof value === "string" && CLAIM_NUMBER.test(value);
}

const STATUS_LABELS: Readonly<Record<RewardsClaimStatus, string>> = {
  WAITING: "Waiting",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

/** A claim's state as it is worded on screen: "Waiting", "Approved", "Rejected" or "Withdrawn". */
export function statusLabel(status: RewardsClaimStatus): string {
  return STATUS_LABELS[status];
}

/** The status filter's choices in the order the page shows them: All (no status) and the four states. */
export const STATUS_FILTERS: readonly {
  readonly status: RewardsClaimStatus | undefined;
  readonly label: string;
}[] = [
  { status: undefined, label: "All" },
  { status: "WAITING", label: STATUS_LABELS.WAITING },
  { status: "APPROVED", label: STATUS_LABELS.APPROVED },
  { status: "REJECTED", label: STATUS_LABELS.REJECTED },
  { status: "WITHDRAWN", label: STATUS_LABELS.WITHDRAWN },
];

/** What My claims shows, as its address holds it: the state to list, or undefined for All. */
export interface ClaimsView {
  readonly status: RewardsClaimStatus | undefined;
}

const STATUS_BY_PARAM: ReadonlyMap<string, RewardsClaimStatus> = new Map(
  (Object.keys(STATUS_LABELS) as RewardsClaimStatus[]).map((status) => [status.toLowerCase(), status]),
);

/**
 * The My claims address: `?status=waiting`, in lower case. A status it does not know reads as All, so a stale or
 * mistyped link shows the list rather than an error. The backend takes the upper-case form.
 */
export const claimsViewCodec: UrlViewCodec<ClaimsView> = {
  parse(search) {
    return { status: STATUS_BY_PARAM.get(new URLSearchParams(search).get("status") ?? "") };
  },
  serialize({ status }) {
    return status ? `status=${status.toLowerCase()}` : "";
  },
};

/** Who a waiting claim waits for, by the approver the backend resolved when it was sent. Never an email. */
function waitingFor(approver: RewardsClaimApprover): string {
  switch (approver.kind) {
    case "LEAD":
      return approver.name ? `Waiting for your lead, ${approver.name}` : "Waiting for your lead";
    case "HOUSE_OR_PEOPLE_OPS":
      return approver.house
        ? `Waiting for the ${approver.house} organizer or People Operations`
        : "Waiting for your House organizer or People Operations";
    case "ORGANIZER":
      return approver.name ? `Waiting for the organizer, ${approver.name}` : "Waiting for the organizer";
    case "PEOPLE_OPS":
      return "Waiting for People Operations";
    default:
      return "Waiting for a decision";
  }
}

/**
 * Who reviews a claim, as the drawer's Approver row names them: "Your lead, Nimal Perera", "Organizer, Amaya Silva",
 * "The Phoenix organizer or People Operations" or "People Operations". Never an email.
 */
export function approverLabel(approver: RewardsClaimApprover): string {
  switch (approver.kind) {
    case "LEAD":
      return approver.name ? `Your lead, ${approver.name}` : "Your lead";
    case "HOUSE_OR_PEOPLE_OPS":
      return approver.house
        ? `The ${approver.house} organizer or People Operations`
        : "Your House organizer or People Operations";
    case "ORGANIZER":
      return approver.name ? `Organizer, ${approver.name}` : "Organizer";
    case "PEOPLE_OPS":
      return "People Operations";
  }
}

/** A timestamp as the date it is written on screen: "14 Feb 2027". */
const dayOf = (instant: string): string => formatDate(instantDate(instant));

/**
 * Where a claim stands, in a line: who a waiting claim waits for, when it was approved or rejected (and by whom),
 * or when the caller withdrew it. A rejection's reason is not part of the line: the page shows it in a box of
 * its own. A withdrawal has no decision, and a claim stops changing once withdrawn, so its last update is when.
 */
export function whereItStands(claim: RewardsClaimSummary): string {
  const { status, decision } = claim;
  switch (status) {
    case "WAITING":
      return waitingFor(claim.approver);
    case "APPROVED":
      return decision ? `Approved ${dayOf(decision.at)}` : "Approved";
    case "REJECTED":
      if (!decision) return "Rejected";
      return `Rejected${decision.byName ? ` by ${decision.byName}` : ""} on ${dayOf(decision.at)}`;
    case "WITHDRAWN":
      return `You withdrew it on ${dayOf(claim.updatedAt)}`;
  }
}
