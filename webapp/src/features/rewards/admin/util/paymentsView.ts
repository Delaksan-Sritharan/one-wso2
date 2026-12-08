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
import type {
  RewardsAdminPayment,
  RewardsPaymentCounts,
  RewardsPaymentFailure,
  RewardsPaymentStatus,
  RewardsRetryRefusal,
} from "@features/rewards/api/rewardsTypes";
import { errorCodeOf, messageFor } from "@features/rewards/util/rewardsError";
import { isUnclearApproval } from "./decisionRules";

/** What Payments lists, as its address holds it: the status to list, or undefined for the open payments. */
export interface PaymentsView {
  readonly status: RewardsPaymentStatus | undefined;
}

const STATUS_LABELS: Readonly<Record<RewardsPaymentStatus, string>> = {
  FAILED: "Failed",
  PENDING: "Pending",
  PAID: "Paid",
};

/**
 * The filter chips in the order the screen shows them: Open (no status: the pending and failed payments together,
 * which is what People Operations works from) and the three statuses.
 */
export const PAYMENT_FILTERS: readonly {
  readonly status: RewardsPaymentStatus | undefined;
  readonly label: string;
}[] = [
  { status: undefined, label: "Open" },
  { status: "FAILED", label: STATUS_LABELS.FAILED },
  { status: "PENDING", label: STATUS_LABELS.PENDING },
  { status: "PAID", label: STATUS_LABELS.PAID },
];

const STATUS_BY_PARAM: ReadonlyMap<string, RewardsPaymentStatus> = new Map(
  (Object.keys(STATUS_LABELS) as RewardsPaymentStatus[]).map((status) => [status.toLowerCase(), status]),
);

/**
 * The Payments address: `?status=failed`, in lower case. A status it does not know reads as Open, so a stale or
 * mistyped link shows the list rather than an error. The backend takes the upper-case form, and refuses any other.
 */
export const paymentsViewCodec: UrlViewCodec<PaymentsView> = {
  parse(search) {
    return { status: STATUS_BY_PARAM.get(new URLSearchParams(search).get("status") ?? "") };
  },
  serialize({ status }) {
    return status ? `status=${status.toLowerCase()}` : "";
  },
};

/** How many payments the Open list holds: the pending and the failed ones. */
export function openCount(counts: RewardsPaymentCounts): number {
  return counts.PENDING + counts.FAILED;
}

/** What to say when a failure has no code, or one this screen has no words for yet: never the code itself. */
const UNKNOWN_FAILURE = "The payment didn't go through.";

/** Why each attempt failed, in words for People Operations. None of it names a balance, a wallet or a person. */
const FAILURE_LABELS: Readonly<Record<RewardsPaymentFailure, string>> = {
  insufficient_funds: "The treasury didn't have enough coins.",
  wallet_not_found: "The employee's wallet no longer exists.",
  treasury_mismatch: "The treasury wallet doesn't match Rewards' setup.",
  treasury_unavailable: "Couldn't check the treasury wallet.",
  not_registered: "Rewards isn't registered with the coin service.",
  reference_conflict: "The coin service holds a different payment under this claim's reference.",
  service_unavailable: "The coin service didn't answer.",
  rejected: "The coin service refused the payment.",
};

/**
 * Why the last attempt to pay failed, as a sentence. A payment with no failure code, or a code added to the backend
 * after this screen was written, reads as a plain "didn't go through" rather than as a raw code.
 */
export function failureLabel(code: RewardsPaymentFailure | null): string {
  return code !== null && Object.hasOwn(FAILURE_LABELS, code) ? FAILURE_LABELS[code] : UNKNOWN_FAILURE;
}

/** What a Retry came to, for the screen to show: how bad it is, and the words. */
export interface RetryOutcome {
  readonly severity: "success" | "error" | "info";
  readonly text: string;
}

/** What to tell People Operations about a Retry whose answer was lost, or came with no payment in it. */
function retryUnclear(claimNo: string): RetryOutcome {
  return {
    severity: "info",
    text: `We couldn't tell whether the retry of ${claimNo} went through. The list shows it as it stands now.`,
  };
}

/**
 * What to tell People Operations about a Retry that was answered: the payment as the attempt left it. A payment
 * that failed again is an answer, not a refusal, so it is reported here and its reason is the one just found. An
 * answer with no payment in it (the response had no body) cannot be worded, so it says so: the list, read again,
 * is the truth.
 *
 * @param claimNo - The claim that was retried, such as "RW-0012"
 * @param payment - The payment as the attempt left it, or null when the response held none
 */
export function retryOutcome(claimNo: string, payment: RewardsAdminPayment | null): RetryOutcome {
  if (payment === null) return retryUnclear(claimNo);
  switch (payment.status) {
    case "PAID":
      return { severity: "success", text: `${claimNo} was paid.` };
    case "FAILED":
      return { severity: "error", text: `${claimNo} failed again: ${failureLabel(payment.failureCode)}` };
    case "PENDING":
      return { severity: "info", text: `${claimNo} is still being paid.` };
  }
}

/** The words for a Retry the backend refused with a 409: the one place the two refusals are worded. */
const REFUSAL_COPY: Readonly<Record<RewardsRetryRefusal, (claimNo: string) => string>> = {
  payment_in_progress: (claimNo) => `${claimNo} is being sent right now. Try again in a minute.`,
  already_paid: (claimNo) => `${claimNo} was already paid.`,
};

/**
 * What to tell People Operations about a Retry that did not go through: Rewards' words for the two refusals (409
 * `payment_in_progress`, a sender holds the payment; 409 `already_paid`, the payment was paid meanwhile), naming the
 * claim; for any other failure the server's own message, else a status line. Never the raw body.
 *
 * @param claimNo - The claim that was retried, such as "RW-0012"
 * @param err - The failure
 */
export function retryErrorText(claimNo: string, err: unknown): string {
  const code = errorCodeOf(err);
  if (code === undefined || !Object.hasOwn(REFUSAL_COPY, code)) return messageFor(err);
  return REFUSAL_COPY[code as RewardsRetryRefusal](claimNo);
}

/**
 * What to tell People Operations about a Retry that failed. When its answer may have been lost (a dropped
 * connection, a request that gave up, a gateway that gave up on the backend: the attempt runs on without the
 * browser, so the coins may have moved) it says it cannot tell, as news and not as an error; trying again is safe,
 * for the transfer's reference makes it a replay. Any other failure is {@link retryErrorText}, as an error.
 *
 * @param claimNo - The claim that was retried, such as "RW-0012"
 * @param err - The failure
 */
export function retryFailureOutcome(claimNo: string, err: unknown): RetryOutcome {
  // The same test as an approval's: it too is a write that can run close to a minute and be done behind a lost answer.
  return isUnclearApproval(err) ? retryUnclear(claimNo) : { severity: "error", text: retryErrorText(claimNo, err) };
}
