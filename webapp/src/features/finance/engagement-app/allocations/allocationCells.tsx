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
import ApprovalChip from "../budgets/ApprovalChip";
import ChooseAnotherLineDialog from "../budgets/ChooseAnotherLineDialog";
import type { Allocation } from "../api/engagementTypes";
import { engagementPaths } from "../engagementPaths";
import JobLink from "../invoices/JobLink";

/** "09:00 – 11:00 (Asia/Colombo)" for an hourly allocation, else nothing. */
export function HourlyLabel({ allocation }: { allocation: Allocation }): JSX.Element | null {
  const h = allocation.hourly;
  return h ? <>{`${h.from} – ${h.to} (${h.timeZone})`}</> : null;
}

/** The Travel column: the travel request it created (a link when the viewer may open it), Not Raised while it has not been, or Not Required. */
export function TravelCell({ allocation, travelBase = engagementPaths.travelRequest }: { allocation: Allocation; travelBase?: (job: string) => string }): JSX.Element {
  const a = allocation;
  if (a.travelRequired !== "Yes") return <Muted>Not Required</Muted>;
  const job = a.travelRequest ? <JobLink job={a.travelRequest} to={travelBase} /> : a.travelRaised ? <>Yes</> : <Muted>Not Raised</Muted>;
  if (!a.budget?.approval) return job;
  return (
    <Stack spacing={0.5} sx={{ alignItems: "flex-start" }}>
      {job}
      <ApprovalChip status={a.budget.approval} />
      {a.budget.canChooseLine ? <ChooseAnotherLine allocation={a} jobNumber={a.budget.jobNumber} /> : null}
    </Stack>
  );
}

/** The action on a Budget Rejected allocation: pick another budget line for its trip. */
function ChooseAnotherLine({ allocation: a, jobNumber }: { allocation: Allocation; jobNumber: string }): JSX.Element {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="small" onClick={() => setOpen(true)} sx={{ p: 0, minWidth: 0 }}>
        Choose Another Budget Line
      </Button>
      {open ? (
        <ChooseAnotherLineDialog jobNumber={jobNumber} engagementId={a.engagement.id} travellerEmail={a.consultant.email} startDate={a.start} endDate={a.end} onClose={() => setOpen(false)} />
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
