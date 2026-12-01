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
import { TextField, Typography } from "@wso2/oxygen-ui";
import { useNotifications } from "@context/notifications/NotificationsContext";
import { useDecideBudgetApproval, type BudgetApprovalItem } from "../api/budgetApi";
import EaDialog from "../components/EaDialog";

/** Approve or Reject a trip on a line the person owns. Any one owner decides, once. A rejection can say why. */
export default function DecideBudgetDialog({
  item,
  decision,
  onClose,
}: {
  readonly item: BudgetApprovalItem;
  readonly decision: "Approved" | "Rejected";
  readonly onClose: () => void;
}): JSX.Element {
  const decide = useDecideBudgetApproval();
  const notify = useNotifications();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<unknown>();
  const reject = decision === "Rejected";
  return (
    <EaDialog
      title={reject ? "Reject Travel Request" : "Approve Travel Request"}
      subtitle={`${item.jobNumber}, ${item.travellerName} to ${item.country || "the destination"}`}
      confirmLabel={reject ? "Reject" : "Approve"}
      confirmColor={reject ? "error" : "primary"}
      busy={decide.isPending}
      error={error}
      onClose={onClose}
      onConfirm={() =>
        decide.mutate(
          { jobNumber: item.jobNumber, decision, reason: reject ? reason : undefined },
          {
            onSuccess: () => {
              notify.showSuccess(reject ? "Travel request rejected" : "Travel request approved");
              onClose();
            },
            onError: setError,
          },
        )
      }
    >
      <Typography variant="body2" sx={{ mb: reject ? 2 : 0 }}>
        {reject
          ? `The owners of ${item.lineName}, the allocator and the Travel Team are told. The travel request stays, and the allocator can choose another budget line.`
          : `This counts the trip against ${item.lineName}. The Travel Team can then arrange travel.`}
      </Typography>
      {reject ? (
        <TextField size="small" fullWidth multiline minRows={2} label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} />
      ) : null}
    </EaDialog>
  );
}
