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
import { Alert, Box, Button, Chip, CircularProgress, Stack, TextField, Typography } from "@wso2/oxygen-ui";
import { CircleCheckIcon, CircleIcon, PencilIcon, Undo2Icon, XIcon } from "@wso2/oxygen-ui-icons-react";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { describeError } from "../../util/salesError";
import { Compare } from "../../meddpicc/components/DealFieldRow";
import { EchoIcon } from "../../meddpicc/components/EchoMarker";
import EvidenceItem from "../../meddpicc/components/EvidenceItem";
import FieldSection from "../../meddpicc/components/FieldSection";
import { leadQuote } from "../../meddpicc/util/evidenceSource";
import { useApproveNextSteps, useDealNextSteps, useRejectNextStepSuggestion } from "../api/useNextSteps";
import type { NextStepField, NextStepLaneView, NextStepSuggestion, NotApproved } from "../types";
import { LANE_SHORT, personName } from "../util/nextStepsFormat";

/** The user's own wording for a suggestion, and the Salesforce text it was written against. */
interface Edit {
  text: string;
  basedOn: string | null;
}

/** A field with what a call suggests for it, and the lane it belongs to. */
interface Pending {
  lane: NextStepLaneView;
  field: NextStepField;
  suggestion: NextStepSuggestion;
}

const REVIEW_DESCRIPTION =
  "What the call said, next to what Salesforce has. " +
  "Approve all writes the suggestions; edit one first if it isn't right.";

/** "AM · Amal Perera": whose field it is. */
function ownerTag(lane: NextStepLaneView): string {
  return lane.owner ? `${LANE_SHORT[lane.lane]} · ${personName(lane.owner)}` : LANE_SHORT[lane.lane];
}

function OwnerChip({ lane }: { lane: NextStepLaneView }) {
  return (
    <Chip
      label={ownerTag(lane)}
      size="small"
      variant="outlined"
      sx={{ height: 18, fontSize: "0.65rem", flexShrink: 0 }}
    />
  );
}

/**
 * A deal's Next Steps as the MEDDPICC tab shows its fields: what a call suggests for each
 * Salesforce Next Step field, next to what Salesforce has, with the quote it came from, and
 * one Approve all that writes them. Each suggestion can be edited first or rejected. The
 * fields with nothing waiting are listed below as Salesforce has them.
 *
 * Only the field's owner, or the Account Manager, may approve or reject it; anyone else
 * sees the same suggestions to read.
 */
export default function NextStepsReview({ opportunityId }: { opportunityId: string }) {
  const query = useDealNextSteps(opportunityId);
  const approve = useApproveNextSteps(opportunityId);
  const reject = useRejectNextStepSuggestion(opportunityId);
  /**
   * The user's own wording, by suggestion id, until written or undone. Sent with the Salesforce
   * text it was written against, so it is never written over a value it was not based on.
   */
  const [edits, setEdits] = useState<Record<number, Edit>>({});
  const [notWritten, setNotWritten] = useState<NotApproved[]>([]);
  const [approvedNow, setApprovedNow] = useState(false);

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

  const pending: Pending[] = [];
  const settled: { lane: NextStepLaneView; field: NextStepField }[] = [];
  for (const lane of deal.lanes) {
    for (const field of lane.fields) {
      if (field.suggestion && lane.applies && !field.missing) {
        pending.push({ lane, field, suggestion: field.suggestion });
      } else {
        settled.push({ lane, field });
      }
    }
  }
  const mine = pending.filter((p) => p.lane.canSync);
  const canApprove = deal.syncEnabled && mine.length > 0;
  const dropEdits = (ids: number[]) =>
    setEdits((current) => {
      const next = { ...current };
      for (const id of ids) delete next[id];
      return next;
    });

  const approveAll = () => {
    setNotWritten([]);
    setApprovedNow(false);
    approve.mutate(
      {
        suggestions: mine.map((p) => {
          const edit = edits[p.suggestion.id];
          return edit
            ? { id: p.suggestion.id, expected: edit.basedOn, value: edit.text }
            : { id: p.suggestion.id, expected: p.field.value };
        }),
      },
      {
        onSuccess: (result) => {
          setNotWritten(result.notWritten);
          setApprovedNow(result.written.length > 0);
          // Written, or refused because Salesforce changed: an edit of either is done with. One
          // refused for another reason keeps the wording, to fix and approve again.
          const kept = new Set(result.notWritten.filter((n) => !n.stale).map((n) => n.id));
          dropEdits(mine.map((p) => p.suggestion.id).filter((id) => !kept.has(id)));
        },
      },
    );
  };

  return (
    <Stack spacing={2.5}>
      {!deal.syncEnabled && pending.length > 0 && (
        <Alert severity="info">Writing next steps to Salesforce isn&apos;t switched on yet.</Alert>
      )}

      {/* The last Approve all's outcome, shown whatever the deal now lets the user do. */}
      {approve.error && <Alert severity="error">{describeError(approve.error)}</Alert>}
      {reject.error && <Alert severity="error">{describeError(reject.error)}</Alert>}
      {notWritten.length > 0 && (
        <Alert severity="warning" role="status">
          Not written: {notWritten.map((n) => `${n.label || "a suggestion"} (${n.reason})`).join(", ")}.
        </Alert>
      )}

      {/* The approval bar: as on the MEDDPICC tab, what Approve all does and the one action. */}
      {canApprove ? (
        <Box sx={{ px: 2, py: 1.25, border: 1, borderColor: "divider", borderRadius: 2, bgcolor: "background.paper" }}>
          <Stack direction="row" spacing={2} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 1 }}>
            <Typography variant="body2" sx={{ minWidth: 0, flex: "1 1 240px" }}>
              Approve all writes the suggested next steps to Salesforce.
            </Typography>
            <Button
              variant="contained"
              disabled={approve.isPending}
              onClick={approveAll}
              startIcon={approve.isPending ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              Approve all ({mine.length})
            </Button>
          </Stack>
        </Box>
      ) : (
        <Typography variant="caption" color="text.secondary" role="status">
          {pending.length === 0
            ? `Nothing is waiting for approval.${approvedNow ? " · Approved by you, just now" : ""}`
            : deal.syncEnabled
              ? "Waiting for the field owners to approve."
              : ""}
        </Typography>
      )}

      <FieldSection
        title="Needs your review"
        tone="warning"
        count={pending.length}
        description={REVIEW_DESCRIPTION}
        hideWhenEmpty
      >
        {pending.map((p) => (
          <SuggestionRow
            key={p.suggestion.id}
            pending={p}
            edit={edits[p.suggestion.id]}
            readOnly={!deal.syncEnabled || !p.lane.canSync || approve.isPending}
            rejecting={reject.isPending && reject.variables === p.suggestion.id}
            onEdit={(text) =>
              setEdits((current) => ({ ...current, [p.suggestion.id]: { text, basedOn: p.field.value } }))
            }
            onUndo={() => dropEdits([p.suggestion.id])}
            onReject={() => reject.mutate(p.suggestion.id)}
          />
        ))}
      </FieldSection>

      <Box
        component="section"
        aria-label="In Salesforce"
        sx={{ borderLeft: 3, borderColor: "divider", pl: 1.75, py: 0.5 }}
      >
        <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 700 }}>
          In Salesforce
        </Typography>
        {settled.map(({ lane, field }) => (
          <SettledRow key={field.field} lane={lane} field={field} />
        ))}
      </Box>
    </Stack>
  );
}

/**
 * One suggestion, as a MEDDPICC field waiting for review: Salesforce's text beside the
 * call's, the quote behind it, and Edit and Reject. Edit changes the wording in place.
 */
function SuggestionRow({
  pending,
  edit,
  readOnly,
  rejecting,
  onEdit,
  onUndo,
  onReject,
}: {
  pending: Pending;
  /** The user's own wording, when they edited it. */
  edit: Edit | undefined;
  readOnly: boolean;
  rejecting: boolean;
  onEdit: (text: string) => void;
  onUndo: () => void;
  onReject: () => void;
}) {
  const { lane, field, suggestion } = pending;
  const [editing, setEditing] = useState<string | null>(null);
  const lead = leadQuote(suggestion.evidence);
  const value = edit?.text ?? suggestion.value;
  // Salesforce changed after the user edited: Approve all will not write the edit over it.
  const outdated = edit !== undefined && edit.basedOn !== field.value;
  const max = suggestion.appends ? field.maxLength - (field.value?.length ?? 0) - 2 : field.maxLength;
  const tooLong = editing !== null && editing.trim().length > max;

  return (
    <Box sx={{ py: 1.5, borderBottom: 1, borderColor: "divider" }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 0.5 }}>
        <Box component="span" sx={{ color: "warning.main", display: "inline-flex" }} aria-label="Echo suggestion">
          <EchoIcon size={16} />
        </Box>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {field.label}
        </Typography>
        <OwnerChip lane={lane} />
      </Stack>

      <Box sx={{ pl: 3, mt: 0.75 }}>
        {editing === null ? (
          <>
            <Compare
              before={field.value ?? "Empty"}
              after={value}
              afterLabel={edit !== undefined ? "Your value" : "Heard on the call"}
              confidence={suggestion.confidence}
            />
            {suggestion.appends && (
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                Added on top; the earlier entries stay.
              </Typography>
            )}
          </>
        ) : (
          <Box>
            <TextField
              value={editing}
              onChange={(event) => setEditing(event.target.value)}
              multiline
              minRows={suggestion.appends ? 3 : 1}
              maxRows={12}
              fullWidth
              size="small"
              autoFocus
              error={tooLong}
              helperText={`${editing.trim().length}/${max}`}
              slotProps={{ htmlInput: { "aria-label": `Your text for ${field.label}` } }}
            />
            <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
              <Button
                size="small"
                variant="contained"
                disabled={tooLong || editing.trim() === ""}
                onClick={() => {
                  const text = editing.trim();
                  if (text === suggestion.value) onUndo();
                  else onEdit(text);
                  setEditing(null);
                }}
              >
                Save
              </Button>
              <Button size="small" color="inherit" onClick={() => setEditing(null)}>
                Cancel
              </Button>
            </Stack>
          </Box>
        )}

        {edit !== undefined && editing === null && !readOnly && (
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", mt: 0.5, flexWrap: "wrap" }}>
            <Typography variant="caption" color={outdated ? "warning.dark" : "text.secondary"}>
              {outdated
                ? "Salesforce changed since you edited this: check your text against it, then edit or undo."
                : "Edited by you"}
            </Typography>
            <Button
              size="small"
              startIcon={<Undo2Icon size={14} />}
              onClick={onUndo}
              aria-label={`Undo edit to ${field.label}`}
            >
              Undo
            </Button>
          </Stack>
        )}

        {lead && (
          <Box sx={{ mt: 1 }}>
            <EvidenceItem quote={lead} />
          </Box>
        )}

        {!readOnly && editing === null && (
          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
            <Button
              size="small"
              startIcon={<PencilIcon size={14} />}
              onClick={() => setEditing(value)}
              aria-label={`Edit ${field.label}`}
              sx={{ textTransform: "none" }}
            >
              Edit
            </Button>
            <Button
              size="small"
              color="inherit"
              disabled={rejecting}
              startIcon={rejecting ? <CircularProgress size={12} color="inherit" /> : <XIcon size={14} />}
              onClick={onReject}
              aria-label={`Reject the suggestion for ${field.label}`}
              sx={{ textTransform: "none", color: "text.secondary" }}
            >
              Reject
            </Button>
          </Stack>
        )}
      </Box>
    </Box>
  );
}

/** A field with nothing waiting, as one quiet line of what Salesforce holds. */
function SettledRow({ lane, field }: { lane: NextStepLaneView; field: NextStepField }) {
  const notNeeded = !lane.applies;
  const text = notNeeded
    ? "Not needed for this opportunity"
    : field.missing
      ? `Salesforce has no ${field.label} field`
      : (field.value ?? "Empty");
  const filled = !notNeeded && !field.missing && Boolean(field.value?.trim());
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{
        alignItems: "center",
        py: 0.75,
        borderBottom: 1,
        borderColor: "divider",
        minWidth: 0,
        opacity: notNeeded ? 0.6 : 1,
      }}
    >
      {filled ? (
        <Box component="span" sx={{ color: "success.main", display: "inline-flex" }} aria-label="Filled">
          <CircleCheckIcon size={16} />
        </Box>
      ) : (
        <Box component="span" sx={{ color: "text.disabled", display: "inline-flex" }} aria-label="Empty">
          <CircleIcon size={16} />
        </Box>
      )}
      <Typography variant="body2" sx={{ fontWeight: 500, flexShrink: 0 }}>
        {field.label}
      </Typography>
      <OwnerChip lane={lane} />
      <Typography
        variant="body2"
        color="text.secondary"
        title={text}
        sx={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
      >
        {text}
      </Typography>
    </Stack>
  );
}
