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

/** What each figure means, shown in the (i) tooltips. */
export const FIGURE_HELP = {
  spent: "Costs already processed on this line: invoices and per diem payments pushed to NetSuite, card expenses submitted to NetSuite, and expense claims approved by Finance. Cancelled and on-hold trips are left out.",
  upcoming: "Approved trips that are not fully processed, at the typical cost of a trip to their country. What is already processed is taken off.",
  awaiting: "Allocations waiting for a budget approval, at their typical cost. They are shown here but not taken off Left.",
  trip: "The typical cost of a trip to this country over the last 24 months. With few past trips, all countries are used.",
  left: "Budget minus spent minus upcoming trips. Trips awaiting approval are not taken off.",
  budget: "The FY budget for this line, set by Finance.",
  used: "Spent plus upcoming trips, as a share of the budget.",
} as const;
export type FigureHelp = keyof typeof FIGURE_HELP;

export const FIGURE_NAME: Readonly<Record<FigureHelp, string>> = { spent: "Spent", upcoming: "Upcoming trips", awaiting: "Awaiting approval", trip: "This trip", left: "Left", budget: "Budget", used: "Used" };
