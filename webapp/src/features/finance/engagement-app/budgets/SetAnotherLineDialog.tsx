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
import { MenuItem, TextField } from "@wso2/oxygen-ui";
import { useNotifications } from "@context/notifications/NotificationsContext";
import { useBudgetLines, useBudgetSummary, useSetAllocationBudgetLine } from "../api/budgetApi";
import type { Allocation } from "../api/engagementTypes";
import EaDialog from "../components/EaDialog";
import { usd } from "./budgetFormat";

/**
 * Set Another Budget Line on a Rejected allocation. The only way to change a line, and only for a super admin of both apps (the server checks too).
 * The decision starts again on the new line: its owners are asked, or the travel request is created when the line needs no approval.
 */
export default function SetAnotherLineDialog({ allocation: a, onClose }: { readonly allocation: Allocation; readonly onClose: () => void }): JSX.Element {
  const lines = useBudgetLines();
  const summary = useBudgetSummary();
  const save = useSetAllocationBudgetLine();
  const notify = useNotifications();
  const rejected = a.budget?.line;
  const [line, setLine] = useState("");
  const [error, setError] = useState<unknown>();
  const options = (lines.data ?? []).filter((l) => l.status === "Active" && l.id !== rejected?.lineId);
  return (
    <EaDialog
      title="Set Another Budget Line"
      subtitle={`${a.id}, ${a.consultant.name || a.consultant.email}`}
      confirmLabel="Set Budget Line"
      busy={save.isPending}
      error={error ?? (lines.isError ? lines.error : undefined)}
      onClose={onClose}
      onConfirm={() => {
        if (!line) return setError("Choose a budget line.");
        setError(undefined);
        save.mutate(
          { allocationId: a.id, budgetLineId: Number(line) },
          {
            onSuccess: () => {
              notify.showSuccess("Budget line set");
              onClose();
            },
            onError: setError,
          },
        );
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
        helperText={`${rejected ? `The budget was rejected on ${rejected.name}. ` : ""}The decision starts again on the line you choose. Its owners are asked, or the travel request is created if the line needs no approval.`}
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
