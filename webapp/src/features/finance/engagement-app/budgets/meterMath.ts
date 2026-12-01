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

export type MeterStatus = "neutral" | "warning" | "error";

/** Neutral below 80% used, warning from 80%, error above 100%. */
export const meterStatus = (usedPercent: number): MeterStatus => (usedPercent > 100 ? "error" : usedPercent >= 80 ? "warning" : "neutral");

// Spent is blue, upcoming trips green and this trip amber, three hues checked for colour-blind separation and contrast in both modes. Red is kept for the over part. The amber is deeper than the warning alert's yellow.
export const SERIES = {
  spent: { light: "#2a78d6", dark: "#3987e5" },
  committed: { light: "#0b7a5a", dark: "#1f9a74" },
  trip: { light: "#d97706", dark: "#d97706" },
} as const;
export type Part = keyof typeof SERIES;
/** The widths of the segments as a share of the budget, clipped so they never pass 100%, with the amount over. */
export function meterShares(budget: number, spent: number, committed: number, trip = 0): { spent: number; committed: number; trip: number; over: number; used: number } {
  const total = spent + committed + trip;
  const over = Math.max(0, total - budget);
  if (budget <= 0) return { spent: 0, committed: 0, trip: 0, over, used: total > 0 ? 100 : 0 };
  const s = Math.min(100, (Math.max(0, spent) / budget) * 100);
  const c = Math.min(100 - s, (Math.max(0, committed) / budget) * 100);
  const t = Math.min(100 - s - c, (Math.max(0, trip) / budget) * 100);
  return { spent: s, committed: c, trip: t, over, used: (total / budget) * 100 };
}
