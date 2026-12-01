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

import type { JSX } from "react";
import { useSearchParams } from "react-router";
import { Typography } from "@wso2/oxygen-ui";
import { useNeedsBudgetLine, type NeedsLineItem } from "../api/budgetApi";
import { useEngagementAccess } from "../api/useEngagementUserInfo";
import EaTable, { type Column, tableState } from "../components/EaTable";
import { Empty, Failed } from "../components/ListCard";
import ListToolbar, { type FilterDef } from "../components/ListToolbar";
import { Two } from "../components/StatusChips";
import JobLink from "../invoices/JobLink";
import { fmtRange } from "../model/format";

/** "Mar 2027" from a yyyy-MM-dd date. */
const fmtMonth = (d: string): string => new Date(`${d.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
import { useListView } from "../model/useListView";
import { HowLineIsChosen } from "./BudgetHelp";
import SetBudgetLineDialog from "./SetBudgetLineDialog";

const COLUMNS: readonly Column<NeedsLineItem>[] = [
  { key: "job", label: "Job Number", render: (t) => <JobLink job={t.jobNumber} /> },
  { key: "who", label: "Traveller", render: (t) => <Two main={t.travellerName} sub={t.travellerEmail} /> },
  { key: "dest", label: "Destination", render: (t) => t.country || "—" },
  { key: "dates", label: "Travel Dates", render: (t) => <span style={{ whiteSpace: "nowrap" }}>{fmtRange(t.startDate, t.endDate)}</span> },
  { key: "type", label: "Allocation Type", render: (t) => t.engagementType || "—" },
  { key: "customer", label: "Customer", render: (t) => t.customerName || "—" },
];

/** The travel requests of the year that have no budget line, each with a way to choose one. `?job=` opens that request's dialog. */
export default function NeedsBudgetLineList({ year }: { readonly year?: number }): JSX.Element {
  const { setBudgetLine } = useEngagementAccess();
  const list = useListView("needs-budget-line");
  const [params, setParams] = useSearchParams();
  const job = params.get("job");
  // The filter choices come from the year's trips without a line (up to 200), before any filter is applied.
  const all = useNeedsBudgetLine({ year, limit: 200 }, year !== undefined);
  const options = (pick: (t: NeedsLineItem) => readonly [string, string] | undefined): (readonly [string, string])[] =>
    [...new Map((all.data?.items ?? []).map(pick).filter((o): o is readonly [string, string] => Boolean(o))).entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const filters: FilterDef[] = [
    { key: "allocationType", label: "Allocation Type", type: "select", options: options((t) => (t.engagementType ? [t.engagementType, t.engagementType] : undefined)) },
    { key: "engagementId", label: "Engagement", type: "select", options: options((t) => (t.engagementId ? [t.engagementId, `${t.engagementId} ${t.customerName ?? ""}`.trim()] : undefined)) },
    { key: "month", label: "Travel Month", type: "select", options: options((t) => (t.startDate ? [t.startDate.slice(0, 7), fmtMonth(t.startDate)] : undefined)) },
  ];
  // The address also holds `year` and `job`, which are not filters.
  const applied = Object.fromEntries(filters.flatMap((f) => (list.filters[f.key] ? [[f.key, list.filters[f.key]]] : [])));
  const filtered = Object.keys(applied).length > 0 || Boolean(list.search);
  const needs = useNeedsBudgetLine({ year, ...applied, search: list.search || undefined, limit: list.pageSize, offset: list.page * list.pageSize }, year !== undefined);
  const rows = needs.data?.items ?? [];
  const closeDialog = () =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        next.delete("job");
        return next;
      },
      { replace: true },
    );
  return (
    <>
      <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 1.5 }}>
        These travel requests have no budget line yet. <HowLineIsChosen />
      </Typography>
      <ListToolbar
        search={list.search}
        placeholder="Search by traveller or job number"
        onSearch={list.setSearch}
        filters={filters}
        applied={applied}
        onApply={(next) => list.setFilters({ ...(year ? { year: String(year) } : {}), ...next })}
        onRemove={list.removeFilter}
      />
      {needs.isError ? (
        <Failed what="the travel requests" error={needs.error} onRetry={() => void needs.refetch()} retrying={needs.isFetching} />
      ) : (
        <EaTable
          ariaLabel="Travel requests without a budget line"
          columns={COLUMNS}
          rows={rows}
          rowKey={(t) => t.jobNumber}
          {...tableState(needs)}
          pagination={list.pager(needs.data?.total ?? 0, needs.isPlaceholderData)}
          actions={setBudgetLine ? (t) => [{ label: "Choose Budget Line", primary: true, onClick: () => setParams((p) => new URLSearchParams({ ...Object.fromEntries(p), job: t.jobNumber })) }] : undefined}
          empty={filtered ? <Empty title="No Travel Requests Match" body="Change the search or the filters to see more." /> : <Empty title="Every travel request has a budget line." />}
        />
      )}
      {job && setBudgetLine ? (
        <SetBudgetLineDialog jobNumber={job} year={year} initial={rows.find((t) => t.jobNumber === job)?.suggested?.lineId} onClose={closeDialog} />
      ) : null}
    </>
  );
}
