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

import { useState, type JSX, type ReactNode } from "react";
import { Box, Button, Typography } from "@wso2/oxygen-ui";
import type { Allocation } from "../api/engagementTypes";
import { useEngagementAccess } from "../api/useEngagementUserInfo";
import EaDialog from "../components/EaDialog";
import { fmtDate } from "../model/format";
import SetAnotherLineDialog from "./SetAnotherLineDialog";

/** The last step after a rejection, kept on its own so a direct "Request Again" button can replace it later. */
function AskAgainStep(): JSX.Element {
  return <li>If the trip is still needed, cancel this allocation and add the person again. That starts a new request for approval, with the same dates or different ones.</li>;
}

type Held = NonNullable<Allocation["budget"]>;

const TITLE = "Travel Budget Details";

/** What the state means for the person who added the allocation, in plain sentences. */
function story(b: Held): ReactNode {
  switch (b.state) {
    case "PendingApproval":
      return "This allocation is waiting for the budget owner to approve the travel budget. The travel request is created once the budget is approved.";
    case "PendingLeadership":
      return "The budget line has nothing left, so this allocation is waiting for a special approval. The travel request is created once it is given.";
    case "NoLine":
      return "This allocation is waiting for a travel budget line. The travel request is created once the allocation type has a line and the budget is approved.";
    case "Approved":
      return "The travel budget is approved. The travel request is being created.";
    case "Preparing":
      return "The travel request is being prepared.";
    case "Rejected":
      return `Unfortunately, ${b.stage === "LEADERSHIP" ? "the special approver" : "the budget owner"} has not approved the travel budget for this allocation.`;
  }
}

/** The full story of an allocation's budget state: the sentence, the reason and next steps for a rejection, and the admin action when it is allowed. */
export default function BudgetDetailsDialog({ allocation: a, budget: b, onClose }: { readonly allocation: Allocation; readonly budget: Held; readonly onClose: () => void }): JSX.Element {
  const { budgetAdmin } = useEngagementAccess();
  const [picking, setPicking] = useState(false);
  const rejected = b.state === "Rejected";
  const who = [b.decidedBy, b.decidedAt ? fmtDate(b.decidedAt) : undefined].filter(Boolean);
  return (
    <EaDialog title={TITLE} subtitle={`${a.consultant.name || a.consultant.email}, ${fmtDate(a.start)} to ${fmtDate(a.end)}`} onClose={onClose}>
      <Box sx={{ display: "grid", gap: 2 }}>
        <Typography sx={{ fontSize: 14 }}>{story(b)}</Typography>
        {b.line ? (
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
            Budget line: <strong>{b.line.name}</strong>
          </Typography>
        ) : null}
        {rejected && b.reason ? (
          <Box component="blockquote" sx={{ m: 0, pl: 1.5, py: 0.25, borderLeft: 3, borderColor: "divider", fontSize: 14, fontStyle: "italic", overflowWrap: "anywhere" }}>
            {b.reason}
          </Box>
        ) : null}
        {rejected && who.length > 0 ? <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>{`Decided by ${who.join(" on ")}`}</Typography> : null}
        {rejected ? (
          <Box>
            <Typography component="h3" sx={{ fontSize: 13.5, fontWeight: 600, mb: 0.5 }}>
              What you can do
            </Typography>
            <Box component="ul" sx={{ m: 0, pl: 2.5, fontSize: 13.5, "& li": { mb: 0.5 } }}>
              <li>No travel request has been created for this allocation.</li>
              <li>{`Talk to ${b.decidedBy || "the budget owner"} about the reason.`}</li>
              <AskAgainStep />
            </Box>
          </Box>
        ) : null}
        {rejected && budgetAdmin ? (
          <Box>
            <Button size="small" variant="outlined" onClick={() => setPicking(true)}>
              Set Another Budget Line
            </Button>
          </Box>
        ) : null}
      </Box>
      {picking ? (
        <SetAnotherLineDialog
          target={{ allocationId: a.id, label: `${a.id}, ${a.consultant.name || a.consultant.email}`, rejected: b.line, year: b.year }}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </EaDialog>
  );
}
