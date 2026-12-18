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

import { useState } from "react";
import { Alert, Box, Button, CircularProgress, Link, Stack, Typography } from "@wso2/oxygen-ui";
import { PlusIcon, UploadIcon, UserPlusIcon } from "@wso2/oxygen-ui-icons-react";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { describeError } from "../../util/salesError";
import {
  describeSyncError,
  useCreateNextStep,
  useDealNextSteps,
  useSetLaneOwner,
  useSyncNextSteps,
  useUpdateNextStep,
} from "../api/useNextSteps";
import type { NextStepField, NextStepLaneView, NextStepStatus, NextStepTask } from "../types";
import { needsUpdate, personName } from "../util/nextStepsFormat";
import { changeOf, draftOf, emptyDraft, newTaskOf, type TaskDraft } from "../util/taskDraft";
import LaneOwnerDialog from "./LaneOwnerDialog";
import SyncDialog from "./SyncDialog";
import TaskDialog from "./TaskDialog";
import TaskItem from "./TaskItem";
import VerdictChip from "./VerdictChip";

/** The task form while open: a new step in a lane, or an existing step. */
type Editing = { draft: TaskDraft; task: NextStepTask | null; lane: NextStepLaneView } | null;

/**
 * A deal's Next Steps: one column per owner of a Salesforce Next Step field (the Account or
 * Renewal Manager, the SE, the partner's CDM). Each shows its Salesforce text with Echo's
 * verdict on it, the lane's steps as tasks, and, for its owner, a reviewed write to Salesforce.
 */
export default function NextStepsBoard({ opportunityId }: { opportunityId: string }) {
  const query = useDealNextSteps(opportunityId);
  const create = useCreateNextStep(opportunityId);
  const update = useUpdateNextStep(opportunityId);
  // Done, Cancel and Reopen have their own mutation, so a click never disturbs an open edit,
  // and are awaited per call: TanStack Query runs mutate()'s callbacks for the latest call only.
  const statusUpdate = useUpdateNextStep(opportunityId);
  const [busyTaskIds, setBusyTaskIds] = useState<ReadonlySet<number>>(new Set());
  const setOwner = useSetLaneOwner(opportunityId);
  const sync = useSyncNextSteps(opportunityId);

  const [editing, setEditing] = useState<Editing>(null);
  const [syncing, setSyncing] = useState<NextStepLaneView | null>(null);
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [changeError, setChangeError] = useState<string | null>(null);

  if (query.isPending) {
    return (
      <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", py: 2 }}>
        <CircularProgress size={16} />
        <Typography variant="body2" color="text.secondary">
          Loading next steps…
        </Typography>
      </Stack>
    );
  }
  if (query.isError) {
    return (
      <ErrorNotice onRetry={() => void query.refetch()} error={query.error}>
        Couldn&apos;t load the next steps.
      </ErrorNotice>
    );
  }
  const deal = query.data;
  const partner = deal.lanes.find((l) => l.lane === "PARTNER") ?? null;

  const saveTask = (draft: TaskDraft) => {
    if (!editing) return;
    const options = { onSuccess: () => setEditing(null) };
    if (editing.task) update.mutate({ taskId: editing.task.id, change: changeOf(editing.task, draft) }, options);
    else create.mutate(newTaskOf(draft), options);
  };
  const changeStatus = (task: NextStepTask, status: NextStepStatus) => {
    setChangeError(null);
    setBusyTaskIds((ids) => new Set(ids).add(task.id));
    statusUpdate
      .mutateAsync({ taskId: task.id, change: { status } })
      .catch((error: unknown) => setChangeError(`“${task.action}”: ${describeError(error)}`))
      .finally(() =>
        setBusyTaskIds((ids) => {
          const next = new Set(ids);
          next.delete(task.id);
          return next;
        }),
      );
  };
  const openEditor = (lane: NextStepLaneView, task: NextStepTask | null) => {
    create.reset();
    update.reset();
    setEditing({ draft: task ? draftOf(task) : emptyDraft(lane.lane), task, lane });
  };
  const saveError = (editing?.task ? update.error : create.error) ?? null;

  return (
    <Stack spacing={2}>
      {!deal.syncEnabled && (
        <Alert severity="info">
          Writing Next Steps to Salesforce isn&apos;t switched on yet. Steps you keep here are saved in Echo.
        </Alert>
      )}
      {changeError && (
        <Alert severity="error" onClose={() => setChangeError(null)}>
          {changeError}
        </Alert>
      )}
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", lg: "repeat(3, minmax(0, 1fr))" } }}>
        {deal.lanes.map((lane) => (
          <LaneColumn
            key={lane.lane}
            lane={lane}
            syncEnabled={deal.syncEnabled}
            partnerName={lane.lane === "PARTNER" ? deal.partnerName : null}
            canAssignOwner={lane.lane === "PARTNER" && deal.canAssignPartner}
            busyTaskIds={busyTaskIds}
            onAdd={() => openEditor(lane, null)}
            onEdit={(task) => openEditor(lane, task)}
            onStatus={changeStatus}
            onSync={() => {
              sync.reset();
              setSyncing(lane);
            }}
            onAssignOwner={() => {
              setOwner.reset();
              setOwnerOpen(true);
            }}
          />
        ))}
      </Box>

      <TaskDialog
        open={editing !== null}
        title={editing?.task ? "Edit next step" : `New ${editing?.lane.label ?? ""} next step`}
        initial={editing?.draft ?? emptyDraft("AM")}
        // An emptied email defaults to the lane's owner only on a new step; on an edit it unassigns.
        laneOwner={editing && !editing.task ? editing.lane.owner : null}
        pending={create.isPending || update.isPending}
        error={saveError ? describeError(saveError) : null}
        onClose={() => setEditing(null)}
        onSave={saveTask}
      />
      <SyncDialog
        lane={syncing}
        pending={sync.isPending}
        failure={sync.error ? describeSyncError(sync.error) : null}
        onClose={() => setSyncing(null)}
        onConfirm={(request) => sync.mutate(request, { onSuccess: () => setSyncing(null) })}
        onReload={() => {
          setSyncing(null);
          void query.refetch();
        }}
      />
      <LaneOwnerDialog
        open={ownerOpen}
        current={partner?.owner ?? null}
        pending={setOwner.isPending}
        error={setOwner.error ? describeError(setOwner.error) : null}
        onClose={() => setOwnerOpen(false)}
        onSave={(owner) => setOwner.mutate({ lane: "PARTNER", owner }, { onSuccess: () => setOwnerOpen(false) })}
      />
    </Stack>
  );
}

/** One lane: who owns it, its Salesforce fields, and its steps. */
function LaneColumn({
  lane,
  syncEnabled,
  partnerName,
  canAssignOwner,
  busyTaskIds,
  onAdd,
  onEdit,
  onStatus,
  onSync,
  onAssignOwner,
}: {
  lane: NextStepLaneView;
  syncEnabled: boolean;
  partnerName: string | null;
  canAssignOwner: boolean;
  /** The steps with a status change in flight. */
  busyTaskIds: ReadonlySet<number>;
  onAdd: () => void;
  onEdit: (task: NextStepTask) => void;
  onStatus: (task: NextStepTask, status: NextStepStatus) => void;
  onSync: () => void;
  onAssignOwner: () => void;
}) {
  const [showClosed, setShowClosed] = useState(false);
  const open = lane.tasks.filter((t) => t.status === "OPEN");
  const closed = lane.tasks.filter((t) => t.status !== "OPEN");
  const writable = lane.fields.some((f) => !f.missing);
  const suggested = lane.fields.some((f) => f.suggested !== null);

  return (
    <Box
      component="section"
      aria-label={`${lane.label} next steps`}
      sx={{
        border: 1,
        borderColor: "divider",
        borderRadius: "10px",
        p: 2,
        minWidth: 0,
        opacity: lane.applies ? 1 : 0.75,
      }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: "flex-start", justifyContent: "space-between", mb: 1 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" component="h3" sx={{ fontWeight: 700 }}>
            {lane.label}
          </Typography>
          <Typography variant="caption" color="text.secondary" component="div" sx={{ overflowWrap: "anywhere" }}>
            {lane.owner ? personName(lane.owner) : "No one named"}
            {partnerName ? ` · ${partnerName}` : ""}
          </Typography>
        </Box>
        {canAssignOwner && (
          <Button
            size="small"
            variant="text"
            startIcon={<UserPlusIcon size={14} />}
            onClick={onAssignOwner}
            sx={{ textTransform: "none", flexShrink: 0 }}
          >
            {lane.owner ? "Change CDM" : "Name CDM"}
          </Button>
        )}
      </Stack>

      {!lane.applies ? (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {lane.reason || "Not needed on this deal."}
        </Typography>
      ) : (
        <Stack spacing={1.25} sx={{ mb: 1.5 }}>
          {lane.fields.map((field) => (
            <FieldBlock key={field.field} field={field} />
          ))}
        </Stack>
      )}

      {lane.canSync && syncEnabled && lane.applies && writable && (
        <Button
          size="small"
          variant={suggested ? "contained" : "outlined"}
          startIcon={<UploadIcon size={14} />}
          onClick={onSync}
          sx={{ textTransform: "none", mb: 1.5 }}
        >
          {suggested ? "Review update for Salesforce" : "Edit in Salesforce"}
        </Button>
      )}

      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
        <Typography
          variant="caption"
          sx={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4 }}
          color="text.secondary"
        >
          Steps ({open.length})
        </Typography>
        {lane.canEdit && (
          <Button size="small" startIcon={<PlusIcon size={14} />} onClick={onAdd} sx={{ textTransform: "none" }}>
            Add step
          </Button>
        )}
      </Stack>
      <Box component="ul" sx={{ m: 0, p: 0 }}>
        {open.map((task) => (
          <TaskItem
            key={task.id}
            task={task}
            busy={busyTaskIds.has(task.id)}
            onStatus={(status) => onStatus(task, status)}
            onEdit={() => onEdit(task)}
          />
        ))}
        {showClosed &&
          closed.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              busy={busyTaskIds.has(task.id)}
              onStatus={(status) => onStatus(task, status)}
              onEdit={() => onEdit(task)}
            />
          ))}
      </Box>
      {open.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
          No open steps.
        </Typography>
      )}
      {closed.length > 0 && (
        <Link component="button" type="button" variant="caption" onClick={() => setShowClosed((v) => !v)}>
          {showClosed ? "Hide done and cancelled" : `Show done and cancelled (${closed.length})`}
        </Link>
      )}
    </Box>
  );
}

/** A Salesforce field as it stands, with the advisor's verdict; a field the org lacks says so. */
function FieldBlock({ field }: { field: NextStepField }) {
  if (field.missing) {
    return (
      <Typography variant="caption" color="text.secondary">
        Salesforce has no {field.label} field.
      </Typography>
    );
  }
  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.25 }}>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
          {field.label}
        </Typography>
        <VerdictChip verdict={field.verdict} reason={field.reason} />
      </Stack>
      <Typography
        variant="body2"
        sx={{
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
          color: field.value ? "text.primary" : "text.disabled",
          maxHeight: 160,
          overflowY: "auto",
        }}
      >
        {field.value ?? "Empty"}
      </Typography>
      {needsUpdate(field.verdict) && field.reason && (
        <Typography variant="caption" color="text.secondary" component="div">
          {field.reason}
        </Typography>
      )}
    </Box>
  );
}
