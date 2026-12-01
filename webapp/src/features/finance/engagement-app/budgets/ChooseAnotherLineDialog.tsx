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

import { useMemo, useState, type JSX } from "react";
import { useNotifications } from "@context/notifications/NotificationsContext";
import { useBudgetLines, useSetTripBudgetLine } from "../api/budgetApi";
import { useEngagementAccess } from "../api/useEngagementUserInfo";
import EaDialog from "../components/EaDialog";
import BudgetPreviewCard from "./BudgetPreviewCard";

/**
 * Choose Another Budget Line for a trip whose budget approval was rejected, from the allocation: the same picker as when allocating, with what
 * each line has left. The new line's owners are asked to approve (or nobody, when it needs no approval).
 */
export default function ChooseAnotherLineDialog({
  jobNumber,
  engagementId,
  travellerEmail,
  startDate,
  endDate,
  onClose,
}: {
  readonly jobNumber: string;
  readonly engagementId: string;
  readonly travellerEmail: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly onClose: () => void;
}): JSX.Element {
  const save = useSetTripBudgetLine();
  const notify = useNotifications();
  const [line, setLine] = useState<number | null>(null);
  const [error, setError] = useState<unknown>();
  // The Travel Team may pick any line. An allocator only a line that needs approval, so the owners still decide.
  const { budgetFull } = useEngagementAccess();
  const lines = useBudgetLines(undefined, false, !budgetFull);
  const allowed = useMemo(() => new Set((lines.data ?? []).filter((l) => l.status === "Active" && l.approvalRequired && l.holderEmails.length > 0).map((l) => l.id)), [lines.data]);
  const filter = useMemo(() => (budgetFull ? undefined : (id: number) => allowed.has(id)), [budgetFull, allowed]);
  return (
    <EaDialog
      title="Choose Another Budget Line"
      subtitle={jobNumber}
      confirmLabel="Save"
      busy={save.isPending}
      error={error}
      maxWidth="md"
      onClose={onClose}
      onConfirm={() => {
        if (line === null) return setError("Choose a budget line.");
        setError(undefined);
        save.mutate(
          { jobNumber, budgetLineId: line },
          {
            onSuccess: () => {
              notify.showSuccess("Budget line saved");
              onClose();
            },
            onError: setError,
          },
        );
      }}
    >
      <BudgetPreviewCard engagementId={engagementId} travellerEmail={travellerEmail} startDate={startDate} endDate={endDate} value={line} onChange={setLine} lineFilter={filter} note={budgetFull ? undefined : "Lines that need no approval can be chosen by the Travel Team."} />
    </EaDialog>
  );
}
