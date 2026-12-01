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
import { useQueryClient } from "@tanstack/react-query";
import { HttpError } from "@api/http";
import { useEngagementBasis } from "../api/engagementBasis";
import { MenuItem, TextField } from "@wso2/oxygen-ui";
import { useNotifications } from "@context/notifications/NotificationsContext";
import { useBudgetLines, useBudgetSummary, useSetAllocationBudgetLine, useSetTripBudgetLine } from "../api/budgetApi";
import EaDialog from "../components/EaDialog";
import { usd } from "./budgetFormat";

/** What is being given another line: a Rejected allocation, or a pre-existing Rejected trip (`jobNumber`, no allocation). */
export interface LineTarget {
  readonly allocationId?: string;
  readonly jobNumber?: string;
  /** Shown under the title. */
  readonly label: string;
  /** The line that was rejected, not offered again. */
  readonly rejected?: { readonly lineId: number; readonly name: string };
  /** The budget year of the decision: its lines are offered. */
  readonly year?: number;
}

/**
 * Set Another Budget Line on a Rejected allocation, or on a pre-existing Rejected trip. The only way to change a line, and only for a super admin of both
 * apps (the server checks too). For an allocation the decision starts again on the new line: its owners are asked, or the travel request is created when the
 * line needs no approval.
 */
export default function SetAnotherLineDialog({ target, onClose }: { readonly target: LineTarget; readonly onClose: () => void }): JSX.Element {
  const lines = useBudgetLines(target.year);
  const summary = useBudgetSummary(target.year);
  const saveAllocation = useSetAllocationBudgetLine();
  const saveTrip = useSetTripBudgetLine();
  const notify = useNotifications();
  const rejected = target.rejected;
  const queryClient = useQueryClient();
  const { key } = useEngagementBasis();
  const [line, setLine] = useState("");
  const [error, setError] = useState<unknown>();
  const options = (lines.data ?? []).filter((l) => l.status === "Active" && l.id !== rejected?.lineId);
  const opts = {
    onSuccess: () => {
      notify.showSuccess("Budget line set");
      onClose();
    },
    // Refused because the state moved on (409) or the person may not (403): show the server's message and read the lists again.
    onError: (e: Error) => {
      setError(e);
      if (e instanceof HttpError && (e.status === 409 || e.status === 403)) {
        void queryClient.invalidateQueries({ queryKey: key("budgets") });
        void queryClient.invalidateQueries({ queryKey: key("allocations") });
      }
    },
  };
  return (
    <EaDialog
      title="Set Another Budget Line"
      subtitle={target.label}
      confirmLabel="Set Budget Line"
      busy={saveAllocation.isPending || saveTrip.isPending}
      error={error ?? (lines.isError ? lines.error : undefined)}
      onClose={onClose}
      onConfirm={() => {
        if (!line) return setError("Choose a budget line.");
        setError(undefined);
        if (target.allocationId) saveAllocation.mutate({ allocationId: target.allocationId, budgetLineId: Number(line) }, opts);
        else if (target.jobNumber) saveTrip.mutate({ jobNumber: target.jobNumber, budgetLineId: Number(line) }, opts);
      }}
    >
      <TextField
        select
        required
        fullWidth
        size="small"
        label="Budget Line"
        value={line}
        disabled={lines.isPending}
        onChange={(e) => setLine(e.target.value)}
        helperText={`${rejected ? `The budget was rejected on ${rejected.name}. ` : ""}${
          target.allocationId ? "The decision starts again on the line you choose. Its owners are asked, or the travel request is created if the line needs no approval." : "The travel request stays and the decision starts again on the line you choose."
        }`}
      >
        {options.map((l) => {
          const left = summary.data?.lines.find((s) => s.lineId === l.id)?.leftUsd;
          return (
            <MenuItem key={l.id} value={String(l.id)}>
              {left === undefined ? l.name : `${l.name}, ${usd(left)} left`}
            </MenuItem>
          );
        })}
      </TextField>
    </EaDialog>
  );
}
