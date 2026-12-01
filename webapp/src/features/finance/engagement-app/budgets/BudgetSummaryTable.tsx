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

import type { JSX, ReactNode } from "react";
import { Alert, Box, Typography } from "@wso2/oxygen-ui";
import type { BudgetSummary, LineFigures, SummaryLine } from "../api/budgetApi";
import EaTable, { type Column } from "../components/EaTable";
import BudgetHolders from "./BudgetHolders";
import { Empty } from "../components/ListCard";
import { Two } from "../components/StatusChips";
import { n2, plural } from "../model/format";
import BudgetMeter, { BudgetLegend } from "./BudgetMeter";
import { meterStatus } from "./meterMath";
import { percent, usd } from "./budgetFormat";
import { InfoTip } from "./BudgetHelp";
import type { FigureHelp } from "./figureHelp";

type Row = { readonly kind: "line"; readonly line: SummaryLine } | { readonly kind: "unassigned" } | { readonly kind: "total" };

const QUIET = { color: "text.secondary" } as const;

const num = (n: number): ReactNode => n2(n);

/** The budget, what has been spent, what is coming up and what is left, per budget line, with the spend that has no line and the totals. */
export default function BudgetSummaryTable({ summary, showAwaiting = true }: { readonly summary?: BudgetSummary; readonly showAwaiting?: boolean }): JSX.Element {
  const sorted = summary ? [...summary.lines].sort((a, b) => b.usedPercent - a.usedPercent) : [];
  const rows: readonly Row[] = summary ? [...sorted.map((line): Row => ({ kind: "line", line })), { kind: "unassigned" }, { kind: "total" }] : [];
  const figure =
    (pick: (f: LineFigures) => number, cell: (n: number) => ReactNode = num) =>
    (r: Row): ReactNode =>
      !summary ? null : r.kind === "line" ? cell(pick(r.line)) : r.kind === "total" ? <strong>{cell(pick(summary.totals))}</strong> : "—";
  const left = (n: number): ReactNode => (n < 0 ? <Box component="span" sx={{ color: "error.main" }}>{n2(n)}</Box> : n2(n));
  const awaitingColumn: Column<Row> = {
    key: "awaiting",
    label: "Awaiting Approval (USD)",
    labelAdornment: <InfoTip figure="awaiting" />,
    align: "right",
    render: (r) => {
      const f = r.kind === "line" ? r.line : r.kind === "total" ? summary?.totals : undefined;
      if (!f) return r.kind === "unassigned" ? "—" : null;
      const cell = <Two main={<Box component="span" sx={QUIET}>{n2(f.awaitingApprovalUsd)}</Box>} sub={plural(f.awaitingApprovalCount, "allocation")} />;
      return r.kind === "total" ? <strong>{cell}</strong> : cell;
    },
  };
  const columns: Column<Row>[] = [
    { key: "function", label: "Function", render: (r) => (r.kind === "line" ? r.line.functionName : r.kind === "total" ? <strong>Total</strong> : "Unassigned") },
    {
      key: "line",
      label: "Sub Function",
      render: (r) =>
        r.kind === "line" ? (
          <Two main={r.line.name} sub={[r.line.status === "Retired" ? "Retired" : "", r.line.approvalRequired ? "Approval required" : ""].filter(Boolean).join(", ") || undefined} />
        ) : r.kind === "unassigned" && summary ? (
          <Two
            main="No budget line"
            sub={[plural(summary.unassigned.tripsWithoutLine, "travel request"), summary.unassigned.noTripSpendUsd > 0 ? `${n2(summary.unassigned.noTripSpendUsd)} of this is spend with no trip` : ""].filter(Boolean).join(", ")}
          />
        ) : null,
    },
    { key: "holder", label: "Budget Owners", render: (r) => (r.kind === "line" ? <BudgetHolders emails={r.line.holderEmails} /> : null) },
    { key: "budget", label: "Budget (USD)", labelAdornment: <InfoTip figure="budget" />, align: "right", render: figure((f) => f.budgetUsd) },
    {
      key: "spent",
      label: "Spent (USD)",
      labelAdornment: <InfoTip figure="spent" />,
      align: "right",
      render: (r) => <Box component="span" sx={QUIET}>{r.kind === "unassigned" && summary ? num(summary.unassigned.spentUsd) : figure((f) => f.spentUsd)(r)}</Box>,
    },
    { key: "committed", label: "Upcoming Trips (USD)", labelAdornment: <InfoTip figure="upcoming" />, align: "right", render: (r) => <Box component="span" sx={QUIET}>{figure((f) => f.committedUsd)(r)}</Box> },
    ...(showAwaiting ? [awaitingColumn] : []),
    { key: "left", label: "Left (USD)", labelAdornment: <InfoTip figure="left" />, align: "right", render: figure((f) => f.leftUsd, left) },
    {
      key: "used",
      label: "Used",
      labelAdornment: <InfoTip figure="used" />,
      width: 160,
      render: (r) => {
        const f = r.kind === "line" ? r.line : r.kind === "total" ? summary?.totals : undefined;
        if (!f) return r.kind === "unassigned" ? "—" : null;
        const name = r.kind === "line" ? r.line.name : "Total";
        const status = meterStatus(f.usedPercent);
        const text = <Box component="span" sx={{ fontVariantNumeric: "tabular-nums", minWidth: 48, textAlign: "right", fontWeight: status === "neutral" ? 400 : 600 }}>{percent(f.usedPercent)}</Box>;
        return (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 140 }}>
            <Box sx={{ flex: 1, minWidth: 70 }}>
              <BudgetMeter compact label={name} budget={f.budgetUsd} spent={f.spentUsd} committed={f.committedUsd} />
            </Box>
            {r.kind === "total" ? <strong>{text}</strong> : text}
          </Box>
        );
      },
    },
  ];
  return (
    <>
      {summary?.ratesPending ? (
        <Alert severity="info" sx={{ mb: 1.5 }}>
          Some amounts are still being converted. Refresh in a minute.
        </Alert>
      ) : null}
      {summary && !summary.expenseAvailable ? (
        <Alert severity="warning" sx={{ mb: 1.5 }}>
          Card expenses and claims could not be loaded, so spent may be low.
        </Alert>
      ) : null}
      {summary && (summary.truncated || summary.lines.some((l) => l.unconvertedCount > 0 || l.ratesPending)) ? (
        <Alert severity="warning" sx={{ mb: 1.5 }}>
          Some figures are incomplete. Some costs could not be converted or are still being converted, or there are too many to read at once, so they are left out.
        </Alert>
      ) : null}
      {summary && summary.unconverted.count > 0 ? (
        <Alert severity="warning" sx={{ mb: 1.5 }}>
          {`${plural(summary.unconverted.count, "row")} without an exchange rate ${summary.unconverted.count === 1 ? "is" : "are"} left out of these figures.`}
        </Alert>
      ) : null}
      {summary ? <SummaryStrip summary={summary} showAwaiting={showAwaiting} /> : null}
      <EaTable
        ariaLabel="Travel budget by budget line"
        columns={columns}
        rows={rows}
        rowKey={(r) => (r.kind === "line" ? `line-${r.line.lineId}` : r.kind)}
        loading={!summary}
        loadingRows={8}
        empty={<Empty title="No Budget Lines Yet" />}
      />
      <Typography variant="caption" component="p" color="text.secondary" sx={{ mt: 0.5, mb: 0 }}>
        Converted to USD at NetSuite&apos;s rate on the day each trip was allocated. Left is the budget minus spent minus upcoming trips.{showAwaiting ? " Awaiting approval is not taken off." : ""}
      </Typography>
    </>
  );
}

function Tile({ label, value, help }: { readonly label: string; readonly value: string; readonly help?: FigureHelp }): JSX.Element {
  return (
    <Box sx={{ minWidth: 120 }}>
      <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{label}{help ? <InfoTip figure={help} /> : null}</Typography>
      <Typography sx={{ fontSize: 18, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
    </Box>
  );
}

/** The whole year at a glance: the totals, one meter and how many lines are close to their budget. */
function SummaryStrip({ summary, showAwaiting }: { readonly summary: BudgetSummary; readonly showAwaiting: boolean }): JSX.Element {
  const t = summary.totals;
  const near = summary.lines.filter((l) => l.usedPercent >= 80).length;
  return (
    <Box aria-label="Travel budget summary" role="group" sx={{ border: 1, borderColor: "divider", borderRadius: 1.5, p: 2, mb: 1.5, display: "grid", gap: 1.5 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: "12px 32px" }}>
        <Tile label="Total Budget" value={usd(t.budgetUsd)} help="budget" />
        <Tile label="Spent" value={usd(t.spentUsd)} help="spent" />
        <Tile label="Upcoming Trips" value={usd(t.committedUsd)} help="upcoming" />
        {showAwaiting ? <Tile label="Awaiting Approval" value={`${usd(t.awaitingApprovalUsd)} (${plural(t.awaitingApprovalCount, "allocation")})`} help="awaiting" /> : null}
        <Tile label="Left for the Year" value={usd(t.leftUsd)} help="left" />
      </Box>
      <BudgetMeter label="All budget lines" budget={t.budgetUsd} spent={t.spentUsd} committed={t.committedUsd} />
      <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 1 }}>
        <BudgetLegend spent={t.spentUsd} committed={t.committedUsd} />
        <Typography sx={{ fontSize: 12, fontWeight: 600, color: "text.secondary" }}>
          {near === 0 ? "No budget line has used 80% of its budget yet" : near === 1 ? "1 budget line has used 80% or more of its budget" : `${near} budget lines have used 80% or more of their budget`}
        </Typography>
      </Box>
    </Box>
  );
}
