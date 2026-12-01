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

import type { JSX } from "react";
import { Alert, Button, Typography } from "@wso2/oxygen-ui";
import type { TravelRequest } from "../api/engagementTypes";

/** Why a travel request cannot be updated while its budget holds it. A Travel Agent gets neutral wording with no budget terms. */
export function BudgetHoldAlert({ hold, onlyAgent }: { readonly hold: NonNullable<TravelRequest["budgetHold"]>; readonly onlyAgent: boolean }): JSX.Element {
  return (
    <Alert severity="warning" sx={{ mb: 2 }}>
      {onlyAgent
        ? "This travel request cannot be updated yet. The Travel Team will let you know when it can."
        : hold === "NoLine"
          ? "This travel request has no budget line yet, so it cannot be updated."
          : hold === "Rejected"
            ? "The budget for this travel request was rejected, so it cannot be updated."
            : "This travel request is waiting for budget approval. It cannot be updated until it is approved."}
    </Alert>
  );
}

/** Assign Travel Agent. While the budget holds the trip it stays focusable (aria-disabled), and the reason beside it is read with it. */
export function AssignAgentButton({ hold, onAssign }: { readonly hold?: string; readonly onAssign: () => void }): JSX.Element {
  return (
    <>
      <Button variant="contained" aria-disabled={Boolean(hold)} aria-describedby={hold ? "assign-hold" : undefined} sx={hold ? { opacity: 0.6 } : undefined} onClick={() => (hold ? undefined : onAssign())}>
        Assign Travel Agent
      </Button>
      {hold ? (
        <Typography id="assign-hold" variant="caption" color="text.secondary">
          {hold}
        </Typography>
      ) : null}
    </>
  );
}
