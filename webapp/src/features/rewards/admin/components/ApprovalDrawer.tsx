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

import { useEffect, useRef, useState, type JSX, type ReactNode, type RefObject } from "react";
import { Alert, Box, Button, Typography } from "@wso2/oxygen-ui";
import { HttpError } from "@api/http";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { useDocumentTitle } from "@hooks/useDocumentTitle";
import type { RewardsApprovalClaim, RewardsApprovalEmployee } from "@features/rewards/api/rewardsTypes";
import ClaimEvidenceList from "@features/rewards/components/ClaimEvidenceList";
import ClaimFacts from "@features/rewards/components/ClaimFacts";
import ClaimHistoryList from "@features/rewards/components/ClaimHistoryList";
import DrawerFrame, { DrawerLoading } from "@features/rewards/components/DrawerFrame";
import DrawerSection from "@features/rewards/components/DrawerSection";
import ReasonBox from "@features/rewards/components/ReasonBox";
import StandingBox from "@features/rewards/components/StandingBox";
import { formatDate } from "@features/rewards/util/civilDate";
import { dayOf, decidedLine, isClaimNumber } from "@features/rewards/util/claimView";
import { errorCodeOf, messageFor } from "@features/rewards/util/rewardsError";
import { shortAddress } from "@features/rewards/util/wallets";
import { useApprovalClaim } from "../api/useApprovals";
import { employeeLabel, routedToLabel, waitingLabel } from "../util/approvalsView";
import RejectDialog from "./RejectDialog";

/** How much of a claim number that is not one is repeated back, so a long address cannot fill the drawer. */
const SHOWN_MAX = 40;

interface ApprovalDrawerProps {
  /** The claim number from the address. Anything that is not "RW-" and four or more digits is told so, unasked. */
  readonly claimNo: string;
  readonly onClose: () => void;
}

/** Whether the backend answered that the claim is not one the caller may see: unknown, or not theirs to review. */
const isNotFound = (error: unknown): boolean => error instanceof HttpError && error.status === 404;

/** Whether the backend refused because the claim is the caller's own, which someone else decides. */
const isOwnClaim = (error: unknown): boolean =>
  error instanceof HttpError && error.status === 403 && errorCodeOf(error) === "own_claim";

/**
 * One claim over an Approvals list, in a right-hand drawer, for the person who reviews it: where it stands, who sent
 * it and who it was routed to, its details, evidence, the employee's note and the history. A labelled dialog named
 * by the activity; the list's own state (its tab, its filters, its scroll) stays under it. Everything in it is
 * text from the backend, shown as text, and the claimant's email is in the body only, never in the tab's title.
 *
 * A waiting claim the reader may decide can be rejected, with a reason, after a question. The answer shows at once.
 * A claim decided, withdrawn or changed first is read again and shown as it is now, with what the backend said of it
 * kept above it until the drawer closes. Either way the box that says where the claim stands takes focus, as the
 * Reject button the reader was on is gone.
 */
export default function ApprovalDrawer({ claimNo, onClose }: ApprovalDrawerProps): JSX.Element {
  const valid = isClaimNumber(claimNo);
  // A claim number that is not one is not put in the tab: the tab says only that a claim is open.
  useDocumentTitle(valid ? `${claimNo} · Rewards` : "Claim · Rewards");
  // Asks nothing for a claim number that is not one.
  const query = useApprovalClaim(claimNo);
  // A refresh that answers 404 means the claim is no longer the reader's (decided by someone else, or moved to
  // another approver), so the claim read earlier is not shown any more.
  const gone = isNotFound(query.error);
  const claim = gone ? undefined : query.data;
  // A claim whose last read failed is not known to be current, so it is not decided on until it is read again.
  const canReject = claim?.canDecide === true && claim.status === "WAITING" && !query.isError;
  // The box that says where the claim stands, which takes focus once a decision has settled.
  const standingRef = useRef<HTMLDivElement>(null);
  const [focusStanding, askFocusStanding] = useState(0);
  useEffect(() => {
    if (focusStanding > 0) standingRef.current?.focus();
  }, [focusStanding]);
  const settled = () => askFocusStanding((n) => n + 1);
  // The claim the question is about, as the reader opened it: it holds the version the rejection is checked against.
  const [rejecting, setRejecting] = useState<RewardsApprovalClaim | null>(null);
  // What the backend said when a decision reached it after the claim had changed. It stays until the drawer goes.
  const [conflict, setConflict] = useState<string | null>(null);

  const shown = claimNo.length > SHOWN_MAX ? `${claimNo.slice(0, SHOWN_MAX)}…` : claimNo;

  let body: JSX.Element;
  if (!valid) {
    body = <Alert severity="warning">{shown} isn&apos;t a claim number.</Alert>;
  } else if (gone) {
    // An unknown number and another approver's claim are the same 404, so neither is told apart.
    body = <Alert severity="info">We couldn&apos;t find that claim, or it isn&apos;t one you can review.</Alert>;
  } else if (claim) {
    body = (
      <>
        {conflict ? (
          <Alert severity="info" onClose={() => setConflict(null)} closeText="Dismiss">
            {conflict}
          </Alert>
        ) : null}
        {query.isError ? (
          <ErrorNotice onRetry={() => void query.refetch()} retrying={query.isFetching}>
            Couldn&apos;t refresh this claim. {messageFor(query.error)}
          </ErrorNotice>
        ) : null}
        <ApprovalDetails
          claim={claim}
          standingRef={standingRef}
          onReject={canReject ? () => setRejecting(claim) : null}
        />
      </>
    );
  } else if (query.isPending) {
    body = <DrawerLoading />;
  } else if (isOwnClaim(query.error)) {
    body = <Alert severity="info">This is your own claim, so someone else decides it.</Alert>;
  } else {
    body = (
      <ErrorNotice onRetry={() => void query.refetch()} retrying={query.isFetching}>
        Couldn&apos;t load this claim. {messageFor(query.error)}
      </ErrorNotice>
    );
  }

  return (
    <DrawerFrame
      claimNo={valid ? claimNo : null}
      status={claim?.status}
      title={claim ? claim.activity.name : "Claim details"}
      subtitle={claim ? `${claim.activity.category} › ${claim.activity.subcategory}` : null}
      onClose={onClose}
    >
      {body}
      {rejecting ? (
        <RejectDialog
          claim={rejecting}
          onClose={() => setRejecting(null)}
          onRejected={settled}
          onConflict={(message) => {
            setConflict(message);
            settled();
          }}
        />
      ) : null}
    </DrawerFrame>
  );
}

/** The claim as the drawer lays it out, once it is in. */
function ApprovalDetails({
  claim,
  standingRef,
  onReject,
}: {
  readonly claim: RewardsApprovalClaim;
  readonly standingRef: RefObject<HTMLDivElement | null>;
  /** Asks to reject the claim; null when the reader may not decide it (now). */
  readonly onReject: (() => void) | null;
}): JSX.Element {
  return (
    <>
      <StandingBox status={claim.status} boxRef={standingRef} lines={standingLines(claim)} />
      {onReject ? (
        <Box>
          <Button variant="outlined" color="error" onClick={onReject}>
            Reject
          </Button>
        </Box>
      ) : null}
      <ClaimFacts rows={factRows(claim)} />
      <ClaimEvidenceList files={claim.evidence} links={claim.links} />
      <DrawerSection title="Employee's note">
        <Typography variant="body2" sx={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
          {claim.note}
        </Typography>
      </DrawerSection>
      <ClaimHistoryList events={claim.history} />
    </>
  );
}

/**
 * What the box says of where the claim stands: since when, and for how long, a waiting claim has waited; who
 * approved a claim and when; who rejected it, when, and why (the reason is the decision's, not the history's); or
 * when the claimant withdrew it.
 */
function standingLines(claim: RewardsApprovalClaim): ReactNode[] {
  const { decision } = claim;
  switch (claim.status) {
    case "WAITING":
      return [`Waiting for a decision since ${dayOf(claim.createdAt)} (${waitingLabel(claim.createdAt, new Date())}).`];
    case "APPROVED":
      return [decidedLine("Approved", decision)];
    case "REJECTED":
      return [
        decidedLine("Rejected", decision),
        ...(decision?.reason ? [<ReasonBox key="reason" reason={decision.reason} />] : []),
      ];
    case "WITHDRAWN":
      return [`${employeeLabel(claim.employee)} withdrew this claim on ${dayOf(claim.updatedAt)}.`];
  }
}

/** The claimant's name with their email under it as text; with no name, the email alone. */
function employeeValue(employee: RewardsApprovalEmployee): ReactNode {
  const label = employeeLabel(employee);
  return (
    <>
      <Box component="span" sx={{ display: "block" }}>
        {label}
      </Box>
      {label !== employee.email ? (
        <Box component="span" sx={{ display: "block", color: "text.secondary" }}>
          {employee.email}
        </Box>
      ) : null}
    </>
  );
}

/** Who sent it, the coins, the dates, who it was routed to and where the coins go. */
function factRows(claim: RewardsApprovalClaim): readonly (readonly [string, ReactNode])[] {
  return [
    ["Employee", employeeValue(claim.employee)],
    ["Coins", <strong key="coins">{claim.coins}</strong>],
    ["Date completed", formatDate(claim.dateCompleted)],
    ["Sent", dayOf(claim.createdAt)],
    ...(claim.eventName ? ([["Event", claim.eventName]] as const) : []),
    ["Routed to", routedToLabel(claim.approver)],
    ["Pay to", `Wallet ${shortAddress(claim.walletAddress)}`],
  ];
}
