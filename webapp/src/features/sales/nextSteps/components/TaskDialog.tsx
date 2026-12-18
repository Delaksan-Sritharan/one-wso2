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
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import type { NextStepPerson } from "../types";
import { personName } from "../util/nextStepsFormat";
import { MAX_ACTION, draftProblem, type TaskDraft } from "../util/taskDraft";

/**
 * Add or change a next step: what, who is responsible, by when, who it is with, and what to
 * ask. The board owns the request; this only collects the draft and shows the outcome.
 */
export default function TaskDialog({
  open,
  title,
  initial,
  laneOwner,
  pending,
  error,
  onClose,
  onSave,
}: {
  open: boolean;
  title: string;
  /** The draft the form starts from; read when the dialog opens. */
  initial: TaskDraft;
  /** Who is responsible when no one else is named. */
  laneOwner: NextStepPerson | null;
  pending: boolean;
  /** The server's message for a failed save. */
  error: string | null;
  onClose: () => void;
  onSave: (draft: TaskDraft) => void;
}) {
  const [draft, setDraft] = useState<TaskDraft>(initial);
  // Start from the given draft each time the dialog opens, adjusted during render rather
  // than in an effect so the first frame already shows it.
  const [openedWith, setOpenedWith] = useState<TaskDraft | null>(null);
  if (open && openedWith !== initial) {
    setOpenedWith(initial);
    setDraft(initial);
  } else if (!open && openedWith !== null) {
    setOpenedWith(null);
  }
  const set = (patch: Partial<TaskDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const problem = draftProblem(draft);

  return (
    <Dialog open={open} onClose={pending ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label="Next step"
            placeholder="Technical deep-dive with their platform team"
            required
            fullWidth
            multiline
            maxRows={4}
            size="small"
            value={draft.action}
            disabled={pending}
            onChange={(event) => set({ action: event.target.value })}
            slotProps={{ htmlInput: { maxLength: MAX_ACTION } }}
            helperText="Say the action: what will happen, not just “follow up”."
          />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField
              label="Responsible (email)"
              type="email"
              size="small"
              fullWidth
              value={draft.responsibleEmail}
              disabled={pending}
              onChange={(event) => set({ responsibleEmail: event.target.value })}
              helperText={laneOwner ? `Left empty: ${personName(laneOwner)}` : "Left empty: unassigned"}
            />
            <TextField
              label="Their name"
              size="small"
              fullWidth
              value={draft.responsibleName}
              disabled={pending || draft.responsibleEmail.trim() === ""}
              onChange={(event) => set({ responsibleName: event.target.value })}
            />
          </Stack>
          <TextField
            label="Due"
            type="date"
            size="small"
            sx={{ maxWidth: 220 }}
            value={draft.dueDate}
            disabled={pending}
            onChange={(event) => set({ dueDate: event.target.value })}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="Stakeholders"
            placeholder={"Priya N., Head of Platform\nMarco R., Procurement"}
            size="small"
            fullWidth
            multiline
            minRows={2}
            maxRows={6}
            value={draft.stakeholders}
            disabled={pending}
            onChange={(event) => set({ stakeholders: event.target.value })}
            helperText="The customer's or partner's people this is with. One per line: name, title."
          />
          <TextField
            label="What to ask"
            placeholder={"What does success look like in numbers?\nWho signs off on the architecture?"}
            size="small"
            fullWidth
            multiline
            minRows={2}
            maxRows={6}
            value={draft.askPoints}
            disabled={pending}
            onChange={(event) => set({ askPoints: event.target.value })}
            helperText="One question or point per line."
          />
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        {problem && draft.action.trim() !== "" && (
          <Box sx={{ flex: 1, pl: 2 }}>
            <Typography variant="caption" color="error">
              {problem}
            </Typography>
          </Box>
        )}
        <Button onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={problem !== null || pending}
          onClick={() => onSave(draft)}
          startIcon={pending ? <CircularProgress size={14} color="inherit" /> : undefined}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}
