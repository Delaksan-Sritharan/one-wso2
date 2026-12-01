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

import { useState, type JSX } from "react";
import { Button, Stack, Typography } from "@wso2/oxygen-ui";
import ApprovalChip, { BudgetStateChip } from "../budgets/ApprovalChip";
import SetAnotherLineDialog from "../budgets/SetAnotherLineDialog";
import type { Allocation } from "../api/engagementTypes";
import { useEngagementAccess } from "../api/useEngagementUserInfo";
import { engagementPaths } from "../engagementPaths";
import JobLink from "../invoices/JobLink";

/** "09:00 – 11:00 (Asia/Colombo)" for an hourly allocation, else nothing. */
export function HourlyLabel({ allocation }: { allocation: Allocation }): JSX.Element | null {
  const h = allocation.hourly;
  return h ? <>{`${h.from} – ${h.to} (${h.timeZone})`}</> : null;
}

/**
 * The Travel column: the travel request it created (a link when the viewer may open it), Not Raised while it has not been, or Not Required. While the budget
 * decision holds the trip back, the state shows instead (a chip and the server's message, the line that comes from the allocation type, and why a rejection
 * happened when it is known). No job number appears until the trip exists.
 */
export function TravelCell({ allocation, travelBase = engagementPaths.travelRequest }: { allocation: Allocation; travelBase?: (job: string) => string }): JSX.Element {
  const a = allocation;
  const { budgetAdmin, budgetsEnforcing } = useEngagementAccess();
  if (a.travelRequired !== "Yes") return <Muted>Not Required</Muted>;
  const hasTrip = Boolean(a.travelRequest || a.travelRaised);
  // An approved budget with its trip is no hold. Approved with no job number yet is a neutral state.
  // Budget states and chips show only once budget approval has started.
  const budget = budgetsEnforcing ? a.budget : undefined;
  const tripApproval = budgetsEnforcing ? a.tripApproval : undefined;
  const held = budget && ((budget.state !== "Approved" && budget.state !== "Preparing") || !hasTrip) ? budget : undefined;
  const message = held?.state === "Approved" ? "Budget approved, travel request being created" : held?.message || (held?.state === "Preparing" ? "Travel request is being prepared" : undefined);
  const job = a.travelRequest ? <JobLink job={a.travelRequest} to={travelBase} /> : held ? null : a.travelRaised ? <>Yes</> : <Muted>Not Raised</Muted>;
  if (!tripApproval && !held) return <>{job}</>;
  return (
    <Stack spacing={0.5} sx={{ alignItems: "flex-start" }} onClick={(e) => e.stopPropagation()}>
      {job}
      {tripApproval ? <ApprovalChip status={tripApproval} /> : null}
      {held ? <BudgetStateChip state={held.state} /> : null}
      {message ? (
        <Typography component="span" sx={{ fontSize: 12, color: "text.secondary" }}>
          {held?.state === "Rejected" && held.reason ? `${message}: ${held.reason}` : message}
        </Typography>
      ) : null}
      {held?.line ? (
        <Typography component="span" sx={{ fontSize: 12, color: "text.secondary" }}>
          {`Budget line: ${held.line.name}`}
        </Typography>
      ) : null}
      {held?.state === "Rejected" && budgetAdmin ? <SetAnotherLine allocation={a} /> : null}
    </Stack>
  );
}

/** The one way to change a budget line: a super admin of both apps, on a Rejected allocation. */
function SetAnotherLine({ allocation: a }: { allocation: Allocation }): JSX.Element {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="small" onClick={() => setOpen(true)} sx={{ p: 0, minWidth: 0 }}>
        Set Another Budget Line
      </Button>
      {open ? (
        <SetAnotherLineDialog
          target={{ allocationId: a.id, label: `${a.id}, ${a.consultant.name || a.consultant.email}`, rejected: a.budget?.line, year: a.budget?.year }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

function Muted({ children }: { children: React.ReactNode }) {
  return (
    <Typography component="span" sx={{ fontSize: 13, color: "text.secondary" }}>
      {children}
    </Typography>
  );
}
