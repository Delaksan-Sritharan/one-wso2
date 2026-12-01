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
import { useSearchParams } from "react-router";
import { useBudgetApprovals, type BudgetApprovalItem } from "../api/budgetApi";
import EaTable, { type Column, tableState } from "../components/EaTable";
import { Empty, Failed } from "../components/ListCard";
import ListToolbar, { type FilterDef } from "../components/ListToolbar";
import { Two } from "../components/StatusChips";
import JobLink from "../invoices/JobLink";
import { fmtRange } from "../model/format";
import { useListView } from "../model/useListView";
import ApprovalChip from "./ApprovalChip";
import DecideBudgetDialog from "./DecideBudgetDialog";
import { usd } from "./budgetFormat";

const FILTERS: FilterDef[] = [{ key: "status", label: "Show", type: "select", options: [["decided", "Decided in the last 90 days"]] }];

const COLUMNS: readonly Column<BudgetApprovalItem>[] = [
  { key: "job", label: "Job Number", render: (t) => <JobLink job={t.jobNumber} /> },
  { key: "who", label: "Traveller", render: (t) => <Two main={t.travellerName} sub={t.travellerEmail} /> },
  { key: "dest", label: "Destination", render: (t) => t.country || "—" },
  { key: "dates", label: "Travel Dates", render: (t) => <span style={{ whiteSpace: "nowrap" }}>{fmtRange(t.startDate, t.endDate)}</span> },
  { key: "line", label: "Budget Line", render: (t) => t.lineName || "—" },
  { key: "type", label: "Allocation Type", render: (t) => t.allocationType || "—" },
  { key: "customer", label: "Customer", render: (t) => t.customerName || "—" },
  { key: "by", label: "Allocated By", render: (t) => t.allocatorName || "—" },
  { key: "typical", label: "Typical Cost (USD)", align: "right", render: (t) => (t.typicalCostUsd === undefined ? "—" : usd(t.typicalCostUsd)) },
  { key: "left", label: "Line Left (USD)", align: "right", render: (t) => (t.leftUsd === undefined ? "—" : usd(t.leftUsd)) },
  {
    key: "status",
    label: "Status",
    render: (t) => <Two main={<ApprovalChip status={t.approval.status} />} sub={t.approval.status === "Rejected" ? t.approval.reason : t.approval.decidedBy} />,
  },
];

/** The travel requests waiting for the signed-in owner's budget approval, or decided in the last 90 days. `?job=` opens that trip's decision. */
export default function BudgetApprovalsList(): JSX.Element {
  const list = useListView("budget-approvals");
  const [params, setParams] = useSearchParams();
  const decided = list.filters.status === "decided";
  const query = useBudgetApprovals({ status: decided ? "decided" : "pending", limit: list.pageSize, offset: list.page * list.pageSize });
  const rows = query.data?.items ?? [];
  const [deciding, setDeciding] = useState<{ item: BudgetApprovalItem; decision: "Approved" | "Rejected" } | null>(null);
  // A link from the email opens the decision for its trip once the list has it.
  const job = params.get("job");
  const linked = job && !decided ? rows.find((t) => t.jobNumber === job && t.canDecide) : undefined;
  const open = deciding ?? (linked ? { item: linked, decision: "Approved" as const } : null);
  const close = () => {
    setDeciding(null);
    if (job)
      setParams(
        (p) => {
          const next = new URLSearchParams(p);
          next.delete("job");
          return next;
        },
        { replace: true },
      );
  };
  return (
    <>
      <ListToolbar
        filters={FILTERS}
        applied={Object.fromEntries(FILTERS.flatMap((f) => (list.filters[f.key] ? [[f.key, list.filters[f.key]]] : [])))}
        onApply={list.setFilters}
        onRemove={list.removeFilter}
      />
      {query.isError ? (
        <Failed what="the budget approvals" error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} />
      ) : (
        <EaTable
          ariaLabel={decided ? "Decided budget approvals" : "Travel requests waiting for budget approval"}
          columns={COLUMNS}
          rows={rows}
          rowKey={(t) => t.jobNumber}
          {...tableState(query)}
          pagination={list.pager(query.data?.total ?? 0, query.isPlaceholderData)}
          actions={(t) =>
            t.canDecide
              ? [
                  { label: "Approve", primary: true, onClick: () => setDeciding({ item: t, decision: "Approved" }) },
                  { label: "Reject", danger: true, onClick: () => setDeciding({ item: t, decision: "Rejected" }) },
                ]
              : []
          }
          empty={decided ? <Empty title="No Decisions Yet" body="Trips you approved or rejected in the last 90 days appear here." /> : <Empty title="Nothing Waiting for Budget Approval" body="Travel requests on your budget lines appear here for your approval." />}
        />
      )}
      {open ? <DecideBudgetDialog item={open.item} decision={open.decision} onClose={close} /> : null}
    </>
  );
}
