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

import { useEffect, useMemo, useRef, type JSX } from "react";
import { Alert, Box, Skeleton, Typography } from "@wso2/oxygen-ui";
import { useDebouncedValue } from "@hooks/useDebouncedValue";
import { useBudgetPreview, type BudgetPreview } from "../api/budgetApi";
import { utcStamp } from "../dashboard/travelCosts/costFormat";
import { DelayedSkeleton } from "../components/EaSkeletons";
import BudgetLinePicker from "./BudgetLinePicker";
import BudgetMeter, { BudgetLegend } from "./BudgetMeter";
import { HowLineIsChosen } from "./BudgetHelp";
import { sourceText, usd } from "./budgetFormat";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const typicalBasis = (t: NonNullable<BudgetPreview["typicalCost"]>, country: string): string =>
  t.basis === "country" ? `Based on ${t.sampleSize} past trips` : t.basis === "global" ? `Based on all countries, few past trips to ${country}` : "No past trips to compare";

/** The travel budget under "Travel Required?": the suggested line, what it has left, a typical trip cost and a picker to change the line. `value` is the chosen line id, null when none or when the budget could not be read. */
export default function BudgetPreviewCard({
  engagementId,
  travellerEmail,
  startDate,
  endDate,
  value,
  onChange,
  action = "add",
  readOnly = false,
  lineFilter,
  note,
}: {
  readonly engagementId: string;
  readonly travellerEmail: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly value: number | null;
  readonly onChange: (id: number | null) => void;
  /** What the person can still do, as the dialog words it: add the allocation, or confirm it (a status change). */
  readonly action?: "add" | "confirm";
  /** A tentative allocation: shows the suggested line and its figures, nothing to pick yet. */
  readonly readOnly?: boolean;
  /** Offers only the lines it accepts (an allocator after a rejection). */
  readonly lineFilter?: (lineId: number) => boolean;
  /** Shown under the picker. */
  readonly note?: string;
}): JSX.Element {
  const still = action === "confirm" ? "You can still confirm it." : "You can still add the allocation.";
  const dates = useDebouncedValue(`${startDate}|${endDate}`, 300);
  const [start, end] = dates.split("|");
  const ok = (a: string, b: string) => DATE.test(a) && DATE.test(b) && b >= a;
  const preview = useBudgetPreview({ engagementId, travellerEmail, startDate: start, endDate: end }, ok(start, end));
  const picked = useRef(false);
  const raw = preview.data;
  const data = useMemo(() => (raw && lineFilter ? { ...raw, alternatives: raw.alternatives.filter((a) => lineFilter(a.lineId)), suggested: raw.suggested && lineFilter(raw.suggested.lineId) ? raw.suggested : undefined, line: raw.line && lineFilter(raw.line.lineId) ? raw.line : undefined } : raw), [raw, lineFilter]);
  // A new answer preselects its suggestion until the person picks a line themselves.
  useEffect(() => {
    if (readOnly) return;
    if (preview.isError || !ok(startDate, endDate) || (data && !data.inScope)) onChange(null);
    else if (data && !picked.current) onChange(data.suggested?.lineId ?? null);
    else if (data && value !== null && !data.alternatives.some((a) => a.lineId === value)) onChange(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, preview.isError, startDate, endDate, readOnly]);
  const settling = dates !== `${startDate}|${endDate}`;
  return (
    <Box sx={{ gridColumn: "1 / -1", border: 1, borderColor: "divider", borderRadius: 1.5, p: 2 }}>
      <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600, mb: 1.25 }}>
        Travel Budget
      </Typography>
      {!ok(startDate, endDate) ? (
        <Typography variant="body2" color="text.secondary">
          Choose valid dates to see the travel budget.
        </Typography>
      ) : preview.isError ? (
        <Typography variant="body2" color="text.secondary">
          {`Budget details could not be loaded. ${still}`}
        </Typography>
      ) : settling || !data ? (
        <DelayedSkeleton minHeight={196}>
          {[40, 20, 44, 44, 44].map((h, i) => (
            <Skeleton key={i} variant="text" height={h} sx={{ transform: "none", mb: i === 1 ? 1.5 : 0.5 }} />
          ))}
        </DelayedSkeleton>
      ) : !data.inScope ? (
        <Typography variant="body2" color="text.secondary">
          No travel budget applies to trips starting on this date.
        </Typography>
      ) : (
        <Body
          p={data}
          value={readOnly ? (data.suggested?.lineId ?? null) : value}
          asOf={preview.dataUpdatedAt}
          still={still}
          readOnly={readOnly}
          note={note}
          onPick={(id) => {
            picked.current = true;
            onChange(id);
          }}
        />
      )}
    </Box>
  );
}

function Body({ p, value, asOf, still, readOnly, note, onPick }: { p: BudgetPreview; value: number | null; asOf?: number; still: string; readOnly: boolean; note?: string; onPick: (id: number | null) => void }): JSX.Element {
  const alt = p.alternatives.find((a) => a.lineId === value);
  const typical = p.typicalCost;
  const country = p.country || "this country";
  const name = alt?.name ?? (value !== null && value === p.suggested?.lineId ? p.suggested?.name : undefined);
  // The suggested line's own figures win, every other line has the same figures on its alternative.
  const fig = value !== null && value === p.line?.lineId ? p.line : alt;
  const tripUsd = typical?.usd;
  const short = fig !== undefined && tripUsd !== undefined && tripUsd > fig.leftUsd;
  const headline = fig
    ? fig.leftUsd >= 0
      ? `${usd(fig.leftUsd)} left of ${fig.budgetUsd.toLocaleString("en-US")}`
      : `${usd(-fig.leftUsd)} over ${fig.budgetUsd.toLocaleString("en-US")}`
    : undefined;
  const basis = typical ? typicalBasis(typical, country) : undefined;
  return (
    <Box sx={{ display: "grid", gap: 1.5 }}>
      {name ? (
        <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", columnGap: 2 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{name}</Typography>
          <Typography variant="body2" sx={{ fontVariantNumeric: "tabular-nums" }}>{headline ?? ""}</Typography>
          {readOnly && p.suggested ? <Typography variant="caption" color="text.secondary" sx={{ flexBasis: "100%" }}>{`${sourceText(p.source, true)}. The line is set when the allocation is confirmed.`}</Typography> : null}
        </Box>
      ) : null}
      {readOnly ? (
        p.suggested ? null : <Alert severity="info">No budget line could be suggested. The line is chosen when the allocation is confirmed.</Alert>
      ) : (
        <BudgetLinePicker
          value={value}
          lines={p.alternatives.map((a) => ({ id: a.lineId, name: a.name, leftUsd: a.leftUsd }))}
          onChange={onPick}
          helperText={note ?? (value !== null && value === p.suggested?.lineId ? sourceText(p.source) : undefined)}
        />
      )}
      {!p.suggested && !readOnly ? (
        <Alert severity="info">No budget line could be suggested. Choose one, or leave it empty and the travel budget owner will be asked to choose.</Alert>
      ) : null}
      {fig ? <BudgetMeter label={name ?? "Travel budget"} budget={fig.budgetUsd} spent={fig.spentUsd} committed={fig.committedUsd} trip={tripUsd} /> : null}
      {fig || tripUsd !== undefined || basis ? <BudgetLegend spent={fig?.spentUsd} committed={fig?.committedUsd} trip={tripUsd} caption={basis} /> : null}
      {asOf ? <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>As of {utcStamp(new Date(asOf).toISOString())}</Typography> : null}
      <Box><HowLineIsChosen /></Box>
      {short ? (
        <Alert severity="warning">{`This line may not cover a typical trip to ${country}. ${still}`}</Alert>
      ) : null}
    </Box>
  );
}
