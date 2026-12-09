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

import { useState, type FormEvent, type JSX } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import type { SwagStoreAdminOffice } from "../../api/swagStoreTypes";
import { messageFor } from "../../util/swagStoreError";
import { usePatchOffice } from "../api/useAdminMutations";

/** What an office's collection point is when HR doesn't give one and nobody has changed it. */
export const DEFAULT_COLLECTION_POINT = "Reception";

interface OfficeFormDialogProps {
  readonly office: SwagStoreAdminOffice;
  readonly onClose: () => void;
}

/**
 * Edit a pickup office's collection point, the one thing the store keeps of its own. Name, address and country
 * come from HR's office list and change in the People app. The dialog can't be closed while saving; the
 * backend's refusal shows inline.
 */
export default function OfficeFormDialog({ office, onClose }: OfficeFormDialogProps): JSX.Element {
  const save = usePatchOffice();
  const [collectionPoint, setCollectionPoint] = useState(office.collectionPoint);
  const held = save.isPending;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (held) return;
    // An empty collection point is saved as Reception.
    save.mutate({ id: office.id, patch: { collectionPoint: collectionPoint.trim() } }, { onSuccess: onClose });
  };

  return (
    <Dialog open onClose={held ? undefined : onClose} maxWidth="sm" fullWidth aria-labelledby="swag-store-office-form">
      <Box component="form" onSubmit={submit} noValidate>
        <DialogTitle id="swag-store-office-form">Edit {office.name}</DialogTitle>
        <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2, pt: "8px !important" }}>
          <Box component="dl" sx={{ m: 0, display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 2, rowGap: 0.5 }}>
            <Typography component="dt" variant="body2" color="text.secondary">
              Address
            </Typography>
            <Typography component="dd" variant="body2" sx={{ m: 0 }}>
              {office.address || "—"}
            </Typography>
            <Typography component="dt" variant="body2" color="text.secondary">
              Country
            </Typography>
            <Typography component="dd" variant="body2" sx={{ m: 0 }}>
              {office.country || "—"}
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary">
            These come from HR&apos;s office list. Change them in the People app.
          </Typography>
          <TextField
            label="Collection point"
            size="small"
            disabled={held}
            value={collectionPoint}
            onChange={(e) => setCollectionPoint(e.target.value)}
            helperText={`Where shoppers collect their orders. Left empty, it is ${DEFAULT_COLLECTION_POINT}.`}
            slotProps={{ htmlInput: { maxLength: 200 } }}
          />
          {save.isError && <Alert severity="error">{messageFor(save.error)}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={held}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={held}
            startIcon={held ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {held ? "Saving…" : "Save"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
