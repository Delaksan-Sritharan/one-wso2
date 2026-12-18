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
import type { LaneOwnerChange, NextStepPerson } from "../types";

/** A plain check that an address has one @ with something either side; the backend checks properly. */
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+$/;

/**
 * Name the CDM who owns the Partner lane. Salesforce has no field for them, so Echo keeps
 * the name; an empty email removes them.
 */
export default function LaneOwnerDialog({
  open,
  current,
  pending,
  error,
  onClose,
  onSave,
}: {
  open: boolean;
  current: NextStepPerson | null;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (owner: LaneOwnerChange) => void;
}) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [openedFor, setOpenedFor] = useState<NextStepPerson | null | undefined>(undefined);
  // Forgotten on close, so every opening starts again from the owner as saved.
  if (open && openedFor !== current) {
    setOpenedFor(current);
    setEmail(current?.email ?? "");
    setName(current?.name ?? "");
  } else if (!open && openedFor !== undefined) {
    setOpenedFor(undefined);
  }
  const trimmed = email.trim();
  const valid = trimmed === "" || EMAIL_SHAPE.test(trimmed);

  return (
    <Dialog open={open} onClose={pending ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Partner lane owner (CDM)</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            The CDM writes the Partner Next Step on partner deals. Salesforce doesn&apos;t record who that is, so Echo
            does.
          </Typography>
          <TextField
            label="Email"
            type="email"
            size="small"
            fullWidth
            value={email}
            disabled={pending}
            error={!valid}
            onChange={(event) => setEmail(event.target.value)}
            helperText={trimmed === "" ? "Left empty: no CDM named." : undefined}
          />
          <TextField
            label="Name"
            size="small"
            fullWidth
            value={name}
            disabled={pending || trimmed === ""}
            onChange={(event) => setName(event.target.value)}
          />
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={!valid || pending}
          onClick={() => onSave({ email: trimmed, name: trimmed ? name.trim() : "" })}
          startIcon={pending ? <CircularProgress size={14} color="inherit" /> : undefined}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}
