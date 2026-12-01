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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations
// under the License.

import { useState, type JSX } from "react";
import { Alert, Button, Stack, TextField, Typography } from "@wso2/oxygen-ui";
import { useQueryClient } from "@tanstack/react-query";
import { HttpError } from "@api/http";
import { useNotifications } from "@context/notifications/NotificationsContext";
import { useDecideBudgetApproval, type BudgetApprovalItem } from "../api/budgetApi";
import { useEngagementBasis } from "../api/engagementBasis";
import EaDialog from "../components/EaDialog";
import { FactsGrid } from "../components/Facts";
import { fmtRange } from "../model/format";
import { usd } from "./budgetFormat";

/**
 * Approve or Reject what waits for the person: the trip, the line's figures at this moment and, when the line has nothing left, that leadership approves too.
 * Any one owner (or leadership approver) decides, once, and a rejection is final, so it needs a reason. With `review` (a link from an email) the dialog opens
 * on Approve and offers Reject beside it. The server works out the figures when it records the decision. A 409 (decided already, or the allocation changed)
 * shows the server's message and refreshes the list.
 */
export default function DecideBudgetDialog({
  item,
  decision: initial,
  review = false,
  onClose,
}: {
  readonly item: BudgetApprovalItem;
  readonly decision: "Approved" | "Rejected";
  readonly review?: boolean;
  readonly onClose: () => void;
}): JSX.Element {
  const decide = useDecideBudgetApproval();
  const notify = useNotifications();
  const queryClient = useQueryClient();
  const { key } = useEngagementBasis();
  const [decision, setDecision] = useState(initial);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<unknown>();
  // The server said it was decided already or changed: nothing more can be sent for this row.
  const [stale, setStale] = useState(false);
  const reject = decision === "Rejected";
  const leadership = item.stage === "LEADERSHIP";
  // A trip of the first version: it exists already and has no allocation.
  const legacy = item.kind === "trip";
  const b = item.breakdown;
  const trip = item.jobNumber ? `${item.jobNumber}, ` : "";
  return (
    <EaDialog
      title={reject ? "Reject Budget" : "Approve Budget"}
      subtitle={`${trip}${item.travellerName} to ${item.country || "the destination"}, ${fmtRange(item.startDate, item.endDate)}`}
      confirmLabel={reject ? "Reject" : "Approve"}
      confirmColor={reject ? "error" : "primary"}
      confirmDisabled={stale}
      cancelLabel={stale ? "Close" : "Cancel"}
      busy={decide.isPending}
      error={error}
      onClose={onClose}
      extraActions={
        review && !stale ? (
          <Button color={reject ? "inherit" : "error"} onClick={() => {
              setDecision(reject ? "Approved" : "Rejected");
              setError(undefined);
            }}>
            {reject ? "Back to Approve" : "Reject"}
          </Button>
        ) : undefined
      }
      onConfirm={() => {
        if (reject && !reason.trim()) return setError("Add a reason. The allocator and the Travel Team are told why.");
        setError(undefined);
        decide.mutate(
          { item, decision, reason: reject ? reason : undefined },
          {
            // What the server did decides the message, not the figures loaded earlier.
            onSuccess: (outcome) => {
              notify.showSuccess(outcome === "Rejected" ? "Budget rejected" : outcome === "PendingLeadership" ? "Budget approved. Leadership approval is next" : "Budget approved");
              onClose();
            },
            onError: (e) => {
              setError(e);
              // 503: the figures are not complete yet and nothing changed, so the approver can try again. 403: the server's message says why.
              if (e instanceof HttpError && e.status === 409) {
                setStale(true);
                void queryClient.invalidateQueries({ queryKey: key("budgets", "approvals") });
              }
            },
          },
        );
      }}
    >
      <Stack spacing={2}>
        <FactsGrid
          columns={3}
          facts={[
            { label: "Budget Line", value: item.lineName },
            { label: "Allocation Type", value: item.allocationType },
            { label: "Customer", value: item.customerName },
            { label: "Allocated By", value: item.allocatorName },
            { label: "Stage", value: leadership ? "Leadership Approval" : "Budget Owner Approval" },
          ]}
        />
        {b ? (
          <>
            <FactsGrid
              columns={3}
              facts={[
                { label: "Line Budget", value: usd(b.lineBudgetUsd) },
                { label: "Spent", value: usd(b.spentUsd) },
                { label: "Upcoming Trips", value: usd(b.upcomingUsd) },
                { label: "Awaiting Approval", value: usd(b.awaitingApprovalUsd) },
                { label: "Left", value: usd(b.leftUsd) },
                { label: "This Trip, Typically", value: b.typicalCostUsd === undefined ? "No past trips to compare" : usd(b.typicalCostUsd) },
              ]}
            />
            {b.note ? <Alert severity="info">{b.note}</Alert> : null}
            {b.incompleteFigures ? (
              <Alert severity="warning">
                {leadership
                  ? "Some costs could not be converted, so this line is treated as over budget. The budget owner has approved and leadership approval is needed."
                  : "Some costs could not be converted, so this line is treated as over budget. If you approve, leadership approves too before the travel request is created."}
              </Alert>
            ) : b.overBudget ? (
              <Alert severity="warning">
                {leadership
                  ? "This line has nothing left, so leadership approval is needed. The budget owner has approved."
                  : "This line has nothing left. If you approve, leadership approves too before the travel request is created."}
              </Alert>
            ) : null}
          </>
        ) : legacy && item.leftUsd !== undefined ? (
          <FactsGrid
            columns={3}
            facts={[
              { label: "Line Left", value: usd(item.leftUsd) },
              { label: "This Trip, Typically", value: item.typicalCostUsd === undefined ? "No past trips to compare" : usd(item.typicalCostUsd) },
            ]}
          />
        ) : (
          <Alert severity="info">The line&apos;s figures could not be loaded. You can still decide.</Alert>
        )}
        <Typography variant="body2">
          {legacy
            ? reject
              ? "A rejection is final. The travel request stays, and the allocator and the Travel Team are told."
              : "Approving counts the trip against the line. The Travel Team can then arrange travel."
            : reject
              ? "A rejection is final. No travel request is created, and only a super admin of both apps can set another budget line."
              : !leadership && (b?.overBudget || b?.incompleteFigures)
                ? "Approving asks leadership next. The travel request is created after they approve."
                : "Approving creates the travel request. The Travel Team is told."}
        </Typography>
        {reject ? (
          <TextField autoFocus size="small" fullWidth required multiline minRows={2} label="Reason" value={reason} onChange={(e) => {
            setReason(e.target.value);
            setError(undefined);
          }} slotProps={{ htmlInput: { maxLength: 500 } }} />
        ) : null}
      </Stack>
    </EaDialog>
  );
}
