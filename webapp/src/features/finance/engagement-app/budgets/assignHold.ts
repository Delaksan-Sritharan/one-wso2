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

import type { TripBudget } from "../api/engagementTypes";

/** The helper under a disabled Assign / Change Travel Agent action while the trip has no budget line. */
export const NO_LINE_HOLD = "Set the budget line first";

/**
 * Why a Travel Agent cannot be assigned to a trip yet, or undefined when it can: no budget line (the trip is in a budget year), or its budget
 * approval is Pending or Rejected. The server refuses it too (409). A trip with no budget at all (outside every budget year) holds nothing.
 */
export function assignHold(budget?: Pick<TripBudget, "line" | "approval">): string | undefined {
  if (!budget) return undefined;
  if (!budget.line) return NO_LINE_HOLD;
  if (budget.approval?.status === "Pending") return "Waiting for budget approval";
  if (budget.approval?.status === "Rejected") return "Budget rejected. Choose another line first.";
  return undefined;
}
