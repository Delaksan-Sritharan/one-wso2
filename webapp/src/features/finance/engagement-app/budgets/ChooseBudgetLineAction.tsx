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
import { Button } from "@wso2/oxygen-ui";
import type { TripBudget } from "../api/engagementTypes";
import { useEngagementAccess } from "../api/useEngagementUserInfo";
import SetBudgetLineDialog from "./SetBudgetLineDialog";

/**
 * "Choose Budget Line" next to a disabled Assign / Change Travel Agent action, for a trip that has no line. Only the people who may set lines
 * (Travel Team, super admin) see it; everyone else just sees the helper.
 */
export default function ChooseBudgetLineAction({ jobNumber, budget }: { readonly jobNumber: string; readonly budget?: TripBudget }): JSX.Element | null {
  const { setBudgetLine } = useEngagementAccess();
  const [open, setOpen] = useState(false);
  if (!budget || budget.line || !budget.canEdit || !setBudgetLine) return null;
  return (
    <>
      <Button size="small" onClick={() => setOpen(true)} sx={{ p: 0, minWidth: 0 }}>
        Choose Budget Line
      </Button>
      {open ? <SetBudgetLineDialog jobNumber={jobNumber} year={budget.year} initial={budget.suggested?.lineId} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
