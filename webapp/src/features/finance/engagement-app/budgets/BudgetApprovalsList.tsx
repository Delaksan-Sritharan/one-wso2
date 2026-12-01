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
import { Alert, Box, TablePagination, Typography } from "@wso2/oxygen-ui";
import { approvalKey, useBudgetApprovals, type BudgetApprovalItem } from "../api/budgetApi";
import EaTable, { type Column, tableState } from "../components/EaTable";
import { Empty, Failed } from "../components/ListCard";
import ListToolbar, { type FilterDef } from "../components/ListToolbar";
import { Status, Two } from "../components/StatusChips";
import JobLink from "../invoices/JobLink";
import { fmtRange } from "../model/format";
import { useListView } from "../model/useListView";
import DecideBudgetDialog from "./DecideBudgetDialog";
import { GoLiveHint } from "./GoLive";
import { usd } from "./budgetFormat";

const FILTERS: FilterDef[] = [
  {
    key: "status",
    label: "Show",
    type: "select",
    options: [
      ["pending", "Pending"],
      ["decided", "Decided in the last 90 days"],
    ],
  },
];

const STATUS_LABEL = {
  Pending: "Awaiting Budget Approval",
  PendingLeadership: "Awaiting Leadership Approval",
  Approved: "Budget Approved",
  Rejected: "Budget Rejected",
  Withdrawn: "Withdrawn",
} as const;
const STATUS_TONE = { Pending: "warning", PendingLeadership: "warning", Approved: "success", Rejected: "error", Withdrawn: "default" } as const;

const COLUMNS: readonly Column<BudgetApprovalItem>[] = [
  { key: "alloc", label: "Allocation", render: (t) => `#${t.allocationId}` },
  { key: "job", label: "Job Number", render: (t) => (t.jobNumber ? <JobLink job={t.jobNumber} /> : "Not created yet") },
  { key: "who", label: "Traveller", render: (t) => <Two main={t.travellerName} sub={t.travellerEmail} /> },
  { key: "dest", label: "Destination", render: (t) => t.country || "—" },
  { key: "dates", label: "Travel Dates", render: (t) => <Box component="span" sx={{ whiteSpace: "nowrap" }}>{fmtRange(t.startDate, t.endDate)}</Box> },
  { key: "line", label: "Budget Line", render: (t) => t.lineName || "—" },
  { key: "type", label: "Allocation Type", render: (t) => t.allocationType || "—" },
  { key: "customer", label: "Customer", render: (t) => t.customerName || "—" },
  { key: "by", label: "Allocated By", render: (t) => t.allocatorName || "—" },
  {
    key: "typical",
    label: "Typical Cost (USD)",
    align: "right",
    render: (t) => {
      const v = t.breakdown?.typicalCostUsd ?? t.typicalCostUsd;
      return v === undefined ? "—" : usd(v);
    },
  },
  {
    key: "left",
    label: "Line Left (USD)",
    align: "right",
    render: (t) => {
      const v = t.breakdown?.leftUsd ?? t.leftUsd;
      return v === undefined ? "—" : usd(v);
    },
  },
  {
    key: "status",
    label: "Status",
    render: (t) => (
      <Two
        main={<Status label={STATUS_LABEL[t.approval.status]} tone={STATUS_TONE[t.approval.status]} />}
        sub={t.approval.status === "Rejected" ? t.approval.reason : t.approval.decidedBy}
      />
    ),
  },
];

function Section({ title, note, children }: { readonly title: string; readonly note?: string; readonly children: React.ReactNode }): JSX.Element {
  return (
    <Box sx={{ mt: 2, minWidth: 0, maxWidth: "100%" }}>
      <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600 }}>
        {title}
      </Typography>
      {note ? (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {note}
        </Typography>
      ) : null}
      {children}
    </Box>
  );
}

/**
 * The allocations waiting for the signed-in person's budget decision, or decided in the last 90 days: the budget owner's, a leadership section for a leadership
 * approver. `?allocation=` (from an email) opens that allocation's decision.
 */
export default function BudgetApprovalsList(): JSX.Element {
  const list = useListView("budget-approvals");
  const [params, setParams] = useSearchParams();
  const decided = list.filters.status === "decided";
  const query = useBudgetApprovals({ status: decided ? "decided" : "pending", limit: list.pageSize, offset: list.page * list.pageSize });
  const page = query.data;
  const rows = page?.items ?? [];
  const owner = rows.filter((t) => t.stage !== "LEADERSHIP");
  const leadership = rows.filter((t) => t.stage === "LEADERSHIP");
  const sections = !decided && Boolean(page?.leadership);
  const [deciding, setDeciding] = useState<{ item: BudgetApprovalItem; decision: "Approved" | "Rejected"; review?: boolean } | null>(null);
  // A link from an email names an allocation. It is asked for by itself, so it is found whatever page the list is on: pending first, then decided.
  const linkedId = params.get("allocation");
  const asked = Boolean(linkedId) && !page?.notActive;
  const linkedPending = useBudgetApprovals({ status: "pending", allocationId: linkedId ?? undefined, limit: 1 }, asked);
  const pendingItem = linkedPending.data?.items.find((t) => t.allocationId === linkedId);
  const linkedDecided = useBudgetApprovals({ status: "decided", allocationId: linkedId ?? undefined, limit: 1 }, asked && linkedPending.isSuccess && !pendingItem);
  const decidedItem = linkedDecided.data?.items.find((t) => t.allocationId === linkedId);
  const linkedRow = pendingItem ?? decidedItem;
  const linkedFailed = linkedPending.isError || linkedDecided.isError;
  const linkedLoading = asked && !linkedFailed && (linkedPending.isPending || (!pendingItem && linkedPending.isSuccess && linkedDecided.isPending));
  const linked = pendingItem?.canDecide ? pendingItem : undefined;
  const open = deciding ?? (linked ? { item: linked, decision: "Approved" as const, review: true } : null);
  const close = () => {
    setDeciding(null);
    if (linkedId)
      setParams(
        (p) => {
          const next = new URLSearchParams(p);
          next.delete("allocation");
          return next;
        },
        { replace: true },
      );
  };
  const actions = (t: BudgetApprovalItem) =>
    t.canDecide
      ? [
          { label: "Approve", primary: true, onClick: () => setDeciding({ item: t, decision: "Approved" }) },
          { label: "Reject", danger: true, onClick: () => setDeciding({ item: t, decision: "Rejected" }) },
        ]
      : [];
  const pager = list.pager(page?.total ?? 0, query.isPlaceholderData);
  const table = (label: string, items: readonly BudgetApprovalItem[], empty: JSX.Element, paged: boolean) => (
    <EaTable
      ariaLabel={label}
      columns={COLUMNS}
      rows={items}
      rowKey={approvalKey}
      {...tableState(query)}
      pagination={paged ? list.pager(page?.total ?? 0, query.isPlaceholderData) : undefined}
      actions={actions}
      stickyActions
      empty={empty}
    />
  );
  const nothing = <Empty title="Nothing Waiting for Budget Approval" body="Allocations on your budget lines appear here for your approval." />;
  return (
    <>
      <ListToolbar
        filters={FILTERS}
        applied={Object.fromEntries(FILTERS.flatMap((f) => (list.filters[f.key] ? [[f.key, list.filters[f.key]]] : [])))}
        onApply={list.setFilters}
        onRemove={list.removeFilter}
      />
      <GoLiveHint goLive={page?.goLive} notActive={page?.notActive} />
      {linkedId && !page?.notActive && !linkedLoading && !linked ? (
        <Section title="Linked Allocation" note={linkedRow ? (decidedItem ? `Allocation ${linkedId} is already decided.` : "You cannot decide this allocation right now.") : undefined}>
          {linkedRow ? (
            <EaTable ariaLabel="Linked allocation" columns={COLUMNS} rows={[linkedRow]} rowKey={approvalKey} empty={null} />
          ) : linkedFailed ? (
            <Failed
              what="the linked allocation"
              error={linkedPending.error ?? linkedDecided.error}
              onRetry={() => void (linkedPending.isError ? linkedPending.refetch() : linkedDecided.refetch())}
              retrying={linkedPending.isFetching || linkedDecided.isFetching}
            />
          ) : (
            <Alert severity="info">This allocation is not in your list of approvals.</Alert>
          )}
        </Section>
      ) : null}
      {query.isError ? (
        <Failed what="the budget approvals" error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} />
      ) : page?.notActive ? (
        <Alert severity="info">Travel budgets are not active right now.</Alert>
      ) : decided ? (
        table("Decided budget approvals", rows, <Empty title="No Decisions Yet" body="Budgets you approved or rejected in the last 90 days appear here." />, true)
      ) : sections ? (
        <>
          <Section title="Budget Owner Approval" note="Allocations waiting for a budget owner's approval.">
            {table("Allocations waiting for budget owner approval", owner, nothing, false)}
          </Section>
          <Section title="Leadership Approval" note="The owner approved and the line has nothing left. Any one leadership approver decides.">
            {table("Allocations waiting for leadership approval", leadership, <Empty title="Nothing Waiting for Leadership" body="Allocations that go over budget appear here after their owner approves." />, false)}
          </Section>
          {pager.total > pager.pageSize ? (
            <TablePagination component="div" count={pager.total} page={pager.page} rowsPerPage={pager.pageSize} rowsPerPageOptions={[pager.pageSize]} onPageChange={(_, p) => pager.onPage(p)} />
          ) : null}
        </>
      ) : (
        table("Allocations waiting for budget approval", rows, nothing, true)
      )}
      {open ? <DecideBudgetDialog item={open.item} decision={open.decision} review={open.review} onClose={close} /> : null}
    </>
  );
}
