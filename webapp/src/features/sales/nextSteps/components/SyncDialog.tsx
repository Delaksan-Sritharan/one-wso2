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
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import type { SyncFailure } from "../api/useNextSteps";
import type { NextStepField, NextStepLaneView, NextStepsSyncRequest } from "../types";
import VerdictChip from "./VerdictChip";

/** Said under a ticked field left empty. */
const EMPTIES = " · empties the field";

/** One field's row in the dialog: whether it is written, and the text. */
interface FieldChoice {
  include: boolean;
  text: string;
}

/** Each writable field starts from Echo's draft, and is ticked, when Echo suggests one. */
function initialChoices(fields: NextStepField[]): Record<string, FieldChoice> {
  const out: Record<string, FieldChoice> = {};
  for (const field of fields) {
    out[field.field] = { include: field.suggested !== null, text: field.suggested ?? field.value ?? "" };
  }
  return out;
}

/**
 * Review a lane's Salesforce fields and write the chosen ones. Nothing is written until the
 * owner confirms here; the board owns the request. Each field is checked against the value
 * the board was read with, so a change made in Salesforce meanwhile is refused, not lost.
 */
export default function SyncDialog({
  lane,
  pending,
  failure,
  onClose,
  onConfirm,
  onReload,
}: {
  /** The lane being synced; null while closed. */
  lane: NextStepLaneView | null;
  pending: boolean;
  failure: SyncFailure | null;
  onClose: () => void;
  onConfirm: (request: NextStepsSyncRequest) => void;
  /** Read the board again, for a failure that says it is out of date. */
  onReload: () => void;
}) {
  const fields = lane?.fields.filter((f) => !f.missing) ?? [];
  const [choices, setChoices] = useState<Record<string, FieldChoice>>({});
  const [openedWith, setOpenedWith] = useState<NextStepLaneView | null>(null);
  // Forgotten on close, so every opening starts again from Echo's draft.
  if (lane && openedWith !== lane) {
    setOpenedWith(lane);
    setChoices(initialChoices(fields));
  } else if (!lane && openedWith !== null) {
    setOpenedWith(null);
  }

  const chosen = fields.filter((f) => choices[f.field]?.include);
  const tooLong = chosen.find((f) => (choices[f.field]?.text.trim().length ?? 0) > f.maxLength);
  const send = () => {
    if (!lane) return;
    const request: NextStepsSyncRequest = { lane: lane.lane, fields: {}, expected: {} };
    for (const field of chosen) {
      const text = choices[field.field]?.text.trim() ?? "";
      request.fields[field.field] = text === "" ? null : text;
      request.expected[field.field] = field.value;
    }
    onConfirm(request);
  };

  return (
    <Dialog open={lane !== null} onClose={pending ? undefined : onClose} maxWidth="md" fullWidth>
      <DialogTitle>Update {lane?.label ?? ""} Next Step in Salesforce</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 0.5 }}>
          {fields.map((field) => {
            const choice = choices[field.field] ?? { include: false, text: "" };
            const length = choice.text.trim().length;
            return (
              <Box key={field.field}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.75 }}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={choice.include}
                        disabled={pending}
                        onChange={(event) =>
                          setChoices((current) => ({
                            ...current,
                            [field.field]: { ...choice, include: event.target.checked },
                          }))
                        }
                      />
                    }
                    label={<Typography sx={{ fontWeight: 600 }}>Write {field.label}</Typography>}
                  />
                  <VerdictChip verdict={field.verdict} reason={field.reason} />
                </Stack>
                <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 0.5 }}>
                  Now in Salesforce:
                </Typography>
                <Typography
                  variant="body2"
                  sx={{
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                    color: field.value ? "text.primary" : "text.disabled",
                    mb: 1,
                  }}
                >
                  {field.value ?? "Empty"}
                </Typography>
                <TextField
                  slotProps={{ htmlInput: { "aria-label": `New ${field.label}` } }}
                  size="small"
                  fullWidth
                  multiline
                  minRows={field.maxLength > 255 ? 3 : 1}
                  maxRows={10}
                  value={choice.text}
                  disabled={pending || !choice.include}
                  error={choice.include && length > field.maxLength}
                  onChange={(event) =>
                    setChoices((current) => ({ ...current, [field.field]: { ...choice, text: event.target.value } }))
                  }
                  helperText={`${length}/${field.maxLength}${choice.include && length === 0 ? EMPTIES : ""}`}
                />
              </Box>
            );
          })}
          <Typography variant="caption" color="text.secondary">
            Only the ticked fields are written, and only if nobody has changed them in Salesforce since this page was
            loaded. Every write is recorded with the text it replaced.
          </Typography>
          {failure && (
            <Alert
              severity={failure.stale ? "warning" : "error"}
              action={
                failure.stale ? (
                  <Button size="small" color="inherit" onClick={onReload}>
                    Reload
                  </Button>
                ) : undefined
              }
            >
              {failure.message}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={chosen.length === 0 || tooLong !== undefined || pending}
          onClick={send}
          startIcon={pending ? <CircularProgress size={14} color="inherit" /> : undefined}
        >
          Write to Salesforce
        </Button>
      </DialogActions>
    </Dialog>
  );
}
