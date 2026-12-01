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

import type { JSX } from "react";
import { Box, Typography } from "@wso2/oxygen-ui";
import { usd } from "./budgetFormat";
import { InfoTip } from "./BudgetHelp";
import type { FigureHelp } from "./figureHelp";
import { SERIES, meterShares, meterStatus, type MeterStatus, type Part } from "./meterMath";

const STATUS_TEXT: Readonly<Record<MeterStatus, string>> = { neutral: "text.secondary", warning: "text.primary", error: "error.main" };

const fill = (part: Part) => (t: { palette: { mode: string } }) => ({ bgcolor: SERIES[part][t.palette.mode === "dark" ? "dark" : "light"] });

/** One horizontal meter of a budget: spent (solid), upcoming trips (an estimate) and, when given, this trip's typical cost (amber). The rest of the track is what is left. */
export default function BudgetMeter({
  budget,
  spent,
  committed,
  trip = 0,
  label,
  compact = false,
}: {
  readonly budget: number;
  readonly spent: number;
  readonly committed: number;
  /** This trip's typical cost; leave out for a whole line or the whole year. */
  readonly trip?: number;
  /** What a screen reader hears first, such as the line name. */
  readonly label: string;
  /** A small bar for a table cell: no text under it. */
  readonly compact?: boolean;
}): JSX.Element {
  const m = meterShares(budget, spent, committed, trip);
  const status = meterStatus(m.used);
  const now = Math.round(Math.min(100, m.used));
  const text = `${usd(spent)} spent, ${usd(committed)} upcoming trips${trip > 0 ? `, about ${usd(trip)} for this trip` : ""}, of ${usd(budget)}${m.over > 0 ? `, ${usd(m.over)} over` : ""}`;
  const bar = (pct: number, part: Part) => (pct > 0 ? <Box data-segment={part} sx={[{ width: `${pct}%`, minWidth: 3, height: "100%", flexShrink: 0, }, fill(part)]} /> : null);
  return (
    <Box sx={{ minWidth: 0 }}>
      <Box
        role="meter"
        aria-label={`${label}: ${text}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={now}
        aria-valuetext={`${Math.round(m.used)}% of the budget`}
        sx={{ display: "flex", height: compact ? 6 : 10, borderRadius: 1, overflow: "hidden", bgcolor: "action.selected", boxShadow: (t) => `inset 0 0 0 1px ${t.palette.divider}`, gap: "2px", position: "relative" }}
      >
        {bar(m.spent, "spent")}
        {bar(m.committed, "committed")}
        {bar(m.trip, "trip")}
        {m.over > 0 ? <Box data-testid="meter-over" sx={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 4, bgcolor: "error.main" }} /> : null}
      </Box>
      {!compact && (m.over > 0 || status === "warning") ? (
        <Typography sx={{ fontSize: 12, fontWeight: 600, mt: 0.5, color: STATUS_TEXT[status] }}>{m.over > 0 ? (trip > 0 ? `This trip would go over by ${usd(m.over)}` : `${usd(m.over)} over budget`) : `${Math.round(m.used)}% used`}</Typography>
      ) : null}
    </Box>
  );
}

const SWATCH = { display: "inline-block", width: 10, height: 10, borderRadius: "2px", mr: 0.75, verticalAlign: "-1px" } as const;

/** What the segments mean: a colour dot and the words, so colour is never the only cue. */
export function BudgetLegend({ spent, committed, trip, caption }: { readonly spent?: number; readonly committed?: number; readonly trip?: number; readonly caption?: string }): JSX.Element {
  const items: readonly (readonly [string, Part, FigureHelp])[] = [
    ...(spent === undefined ? [] : [[`Spent ${usd(spent)}`, "spent", "spent"] as const]),
    ...(committed === undefined ? [] : [[`Upcoming trips ${usd(committed)}`, "committed", "upcoming"] as const]),
    ...(trip === undefined ? [] : [[`This trip about ${usd(trip)}`, "trip", "trip"] as const]),
  ];
  return (
    <Box>
      <Typography component="div" sx={{ fontSize: 12, color: "text.secondary", minWidth: 0, overflowWrap: "anywhere", display: items.length ? undefined : "none" }}>
        {items.map(([t, part, help], i) => (
          <Box key={t} component="span" sx={{ whiteSpace: "nowrap" }}>
            {i > 0 ? <span aria-hidden> · </span> : null}
            <Box component="span" aria-hidden sx={[SWATCH, fill(part)]} />
            {t}
            <InfoTip figure={help} />
          </Box>
        ))}
      </Typography>
      {caption ? <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>{caption}</Typography> : null}
    </Box>
  );
}
