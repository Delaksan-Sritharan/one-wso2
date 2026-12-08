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
import { HttpError } from "@api/http";
import { serverMessage } from "@api/errors";
import { errorCodeOf, messageFor } from "@features/rewards/util/rewardsError";

/** The longest rejection reason, in characters (spec M9). The backend refuses more with `reason_too_long`. */
export const MAX_REASON = 500;

/** What the form says of a reason that is missing. The backend's `reason_required` shows the same words. */
export const REASON_REQUIRED_COPY = "Enter a reason. The employee sees it.";

/** What the form says of a reason that is too long. The backend's `reason_too_long` shows the same words. */
export const REASON_TOO_LONG_COPY = "Keep the reason to 500 characters or fewer.";

/** The words for each of the backend's reason codes: the one place the two refusals are worded. */
const REASON_COPY: Readonly<Record<string, string>> = {
  reason_required: REASON_REQUIRED_COPY,
  reason_too_long: REASON_TOO_LONG_COPY,
};

/** What a state conflict says to an approver: M1's words, about a claim that "can't be withdrawn", are not for one. */
const STATE_CONFLICT_COPY = "This claim changed since you opened it. Reload it and try again.";

/** How many characters a reason has once its blanks are trimmed, counting each code point once, as the backend does. */
export function reasonLength(raw: string): number {
  return [...raw.trim()].length;
}

/**
 * What is wrong with a reason before it is sent: the `reason_required` words for none (or only blanks), the
 * `reason_too_long` words for more than {@link MAX_REASON} characters, else undefined.
 */
export function checkReason(raw: string): string | undefined {
  const length = reasonLength(raw);
  if (length === 0) return REASON_COPY.reason_required;
  return length > MAX_REASON ? REASON_COPY.reason_too_long : undefined;
}

/** The 409 codes of a decision that lost to another: decided first, withdrawn first, or changed since it was read. */
const STALE_CONFLICTS: ReadonlySet<string> = new Set(["already_decided", "claim_withdrawn", "state_conflict"]);

/**
 * Whether a refused decision means the claim is no longer what the reader opened: a 409 `already_decided`,
 * `claim_withdrawn` or `state_conflict`, or a 404 (it is no longer one the reader may decide). Then the claim and
 * the lists are read again. Any other refusal changes nothing.
 */
export function isStaleDecision(err: unknown): boolean {
  if (!(err instanceof HttpError)) return false;
  if (err.status === 404) return true;
  return err.status === 409 && STALE_CONFLICTS.has(errorCodeOf(err) ?? "");
}

/**
 * What an approver is told when an approval may have been stored without their hearing of it (see
 * {@link isLostAnswer}). The claim is read again at once, and the drawer shows it as it now stands.
 */
export const APPROVAL_UNCLEAR_COPY =
  "We couldn't tell whether your approval went through. The claim is shown as it stands now.";

/** The statuses a gateway answers with when it gave up on, or lost, a request the backend may still have done. */
const GATEWAY_GAVE_UP: ReadonlySet<number> = new Set([408, 502, 503, 504]);

/**
 * Whether a write's failure leaves it unknown whether it was done: for an approval and for a payment's Retry alike,
 * the two writes that can run long behind the gateway. An approval makes the first payment attempt in the same
 * request, so it can run for about 30 seconds, and a Retry for close to a minute, and the answer can be lost: the
 * connection drops, the request gives up (neither is an `HttpError`), a gateway gives up on the backend (408, 502,
 * 503 or 504; the backend's own failure is a 500), or a success arrives that cannot be read (an `HttpError` with a
 * 2xx status). The write may be done, so what it changed is read again and shown as it now is, not as a plain
 * failure that invites a second try on something that may be done. A refusal (4xx) stored nothing, and the backend's
 * own 500 says it failed: both are shown as the failures they are, where a second try is safe (an approval already
 * stored is refused as already decided, and a Retry replays the claim's transfer reference).
 */
export function isLostAnswer(err: unknown): boolean {
  if (!(err instanceof HttpError)) return true;
  return err.status < 300 || GATEWAY_GAVE_UP.has(err.status);
}

/**
 * What to tell an approver about an approval that did not go through: {@link APPROVAL_UNCLEAR_COPY} when it may
 * have been stored, else {@link decisionMessageFor}.
 */
export function approvalMessageFor(err: unknown): string {
  return isLostAnswer(err) ? APPROVAL_UNCLEAR_COPY : decisionMessageFor(err);
}

/** Whether the backend refused the reason itself: a 400 `reason_required` or `reason_too_long`. */
export function isReasonRefusal(err: unknown): boolean {
  if (!(err instanceof HttpError) || err.status !== 400) return false;
  const code = errorCodeOf(err);
  return code !== undefined && Object.hasOwn(REASON_COPY, code);
}

/**
 * What to tell an approver about a refused decision: the form's own words for the two reason codes, Rewards' for
 * `state_conflict`, and the server's own message for every other code (so `already_decided` names who decided);
 * with no message in the answer, `messageFor`'s wording.
 */
export function decisionMessageFor(err: unknown): string {
  const code = errorCodeOf(err);
  if (code === "state_conflict") return STATE_CONFLICT_COPY;
  if (code !== undefined && Object.hasOwn(REASON_COPY, code)) return REASON_COPY[code];
  return serverMessage(err) ?? messageFor(err);
}
