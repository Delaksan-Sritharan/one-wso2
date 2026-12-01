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
import { useEngagementAccess } from "../api/useEngagementUserInfo";
import { approvalKey, useBudgetApprovals, type BudgetApprovalItem } from "../api/budgetApi";
import EaTable, { type Column, tableState } from "../components/EaTable";
import { Empty, Failed } from "../components/ListCard";
import ListToolbar, { type FilterDef } from "../components/ListToolbar";
import { Status, Two } from "../components/StatusChips";
import JobLink from "../invoices/JobLink";
import { fmtRange } from "../model/format";
import { useListView } from "../model/useListView";
import DecideBudgetDialog from "./DecideBudgetDialog";
import SetAnotherLineDialog from "./SetAnotherLineDialog";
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
  { key: "alloc", label: "Allocation", render: (t) => (t.kind === "allocation" ? `#${t.allocationId}` : "—") },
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
        sub={t.cannotDecideReason ?? (t.approval.status === "Rejected" ? t.approval.reason : t.approval.decidedBy)}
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
 * approver, and trips of the first version that still wait on their own record. `?allocation=` (from an email) opens that allocation's decision.
 */
export default function BudgetApprovalsList(): JSX.Element {
  const list = useListView("budget-approvals");
  const [params, setParams] = useSearchParams();
  const decided = list.filters.status === "decided";
  const query = useBudgetApprovals({ status: decided ? "decided" : "pending", limit: list.pageSize, offset: list.page * list.pageSize });
  const page = query.data;
  const rows = page?.items ?? [];
  const legacy = page?.legacyTrips ?? [];
  const owner = rows.filter((t) => t.stage !== "LEADERSHIP");
  const leadership = rows.filter((t) => t.stage === "LEADERSHIP");
  const sections = !decided && Boolean(page?.leadership);
  const [deciding, setDeciding] = useState<{ item: BudgetApprovalItem; decision: "Approved" | "Rejected"; review?: boolean } | null>(null);
  // A link from an email opens the decision for its allocation once the list has it.
  const linkedId = params.get("allocation");
  const linkedRow = linkedId && !decided ? [...rows, ...legacy].find((t) => t.kind === "allocation" && t.allocationId === linkedId) : undefined;
  const linked = linkedRow?.canDecide && !linkedRow.cannotDecideReason ? linkedRow : undefined;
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
  const { budgetAdmin } = useEngagementAccess();
  const [setting, setSetting] = useState<BudgetApprovalItem | null>(null);
  const actions = (t: BudgetApprovalItem) =>
    // A pre-existing Rejected trip has one way out: a super admin of both apps sets another line. Nothing else gets that action.
    t.kind === "trip" && t.approval.status === "Rejected"
      ? budgetAdmin
        ? [{ label: "Set Another Budget Line", primary: true, onClick: () => setSetting(t) }]
        : []
      : t.canDecide && !t.cannotDecideReason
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
      {linkedId && page && !decided && !linked ? (
        <Alert severity="info" sx={{ mb: 1.5 }}>
          {linkedRow
            ? (linkedRow.cannotDecideReason ?? "You cannot decide this allocation right now.")
            : (page?.total ?? 0) > rows.length
              ? "This allocation is not on this page. Use the page controls to look for it. It may also be decided already."
              : "This allocation is not in your list of approvals."}
        </Alert>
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
      {!decided && !page?.notActive && legacy.length > 0 ? (
        <Section title="Earlier travel requests" note="These travel requests were created before budgets moved to allocations and still wait for a decision. They show on the first page only.">
          <EaTable ariaLabel="Earlier travel requests waiting for budget approval" columns={COLUMNS} rows={legacy} rowKey={approvalKey} actions={actions} stickyActions empty={null} />
        </Section>
      ) : null}
      {setting?.jobNumber ? (
        <SetAnotherLineDialog target={{ jobNumber: setting.jobNumber, label: `${setting.jobNumber}, ${setting.travellerName}`, rejected: setting.lineId === undefined ? undefined : { lineId: setting.lineId, name: setting.lineName } }} onClose={() => setSetting(null)} />
      ) : null}
      {open ? <DecideBudgetDialog item={open.item} decision={open.decision} review={open.review} onClose={close} /> : null}
    </>
  );
}
