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

// How the travel budget screens word money, percentages and where a suggestion came from.

import type { AllocationTypeRule, BudgetLine } from "../api/budgetApi";
import type { AllocationBudget } from "../api/engagementTypes";

/** The Budget filter of the Travel Requests and Allocations lists: [value, label]. */
export const BUDGET_FILTER: readonly (readonly [string, string])[] = [
  ["notSet", "Not set"],
  ["pending", "Awaiting approval"],
  ["approved", "Approved"],
  ["rejected", "Rejected"],
  ["noApproval", "No approval needed"],
];

/** "USD 42,300", and "USD 45,249.90" when there are cents. */
export function usd(amount: number): string {
  const digits = Number.isInteger(amount) ? 0 : 2;
  return `USD ${amount.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** "39.7%". */
export const percent = (n: number): string => `${n.toFixed(1)}%`;

/** What an allocation type's rule says: the name of its line, or Not set. */
export function ruleText(rule: AllocationTypeRule | undefined, lines: readonly BudgetLine[] | undefined): string {
  if (rule?.ruleKind !== "LINE") return "Not set";
  return lines?.find((l) => l.code === rule.lineCode)?.name ?? rule.lineCode ?? "Not set";
}

/** A success message with where the budget decision stands, when the allocation's travel request is held back ("Allocation added successfully. Waiting for budget approval"). */
export const withBudgetNote = (message: string, budget?: Pick<AllocationBudget, "message">): string => (budget?.message ? `${message}. ${budget.message}` : message);
