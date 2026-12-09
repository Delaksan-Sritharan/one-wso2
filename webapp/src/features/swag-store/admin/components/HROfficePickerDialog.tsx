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
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Skeleton,
  Typography,
} from "@wso2/oxygen-ui";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import type { SwagStoreHROffice } from "../../api/swagStoreTypes";
import { errorCodeOf, messageFor } from "../../util/swagStoreError";
import { useAdminHROffices } from "../api/useAdminData";
import { usePickHROffice } from "../api/useAdminMutations";
import { DEFAULT_COLLECTION_POINT } from "./OfficeFormDialog";

/** Why a pick failed. HR being down gets its own line, not the shopper's employee-record one. */
function hrMessage(err: unknown): string {
  return errorCodeOf(err) === "hr_unavailable"
    ? "HR's office list can't be reached right now. Try again in a minute."
    : messageFor(err);
}

/** What the list says under an HR office that is already a pickup office. */
function pickedNote(o: SwagStoreHROffice): string | undefined {
  if (!o.pickupOfficeId) return undefined;
  return o.active ? "Already a pickup office" : "Closed for pickup. Adding it opens it again.";
}

interface HROfficePickerDialogProps {
  readonly onClose: () => void;
}

/**
 * "Add office": pick one of HR's offices. Offices come only from HR's list (kept in the People app), so nobody types
 * one in here. A new pickup office takes HR's name, address and country and is collected at Reception.
 */
export default function HROfficePickerDialog({ onClose }: HROfficePickerDialogProps): JSX.Element {
  const hrOffices = useAdminHROffices();
  const pick = usePickHROffice();
  const [chosen, setChosen] = useState("");
  const held = pick.isPending;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (held || chosen === "") return;
    pick.mutate(Number(chosen), { onSuccess: onClose });
  };

  let body: JSX.Element;
  if (hrOffices.isPending) {
    body = <Skeleton variant="rounded" height={160} aria-label="Loading HR's offices" />;
  } else if (hrOffices.isError) {
    body = (
      <ErrorNotice onRetry={() => void hrOffices.refetch()} retrying={hrOffices.isFetching} error={hrOffices.error}>
        Couldn&apos;t load HR&apos;s offices.
      </ErrorNotice>
    );
  } else if (hrOffices.data.length === 0) {
    body = <Typography color="text.secondary">HR&apos;s office list is empty.</Typography>;
  } else {
    body = (
      <FormControl component="fieldset" sx={{ width: "100%" }} disabled={held}>
        <FormLabel component="legend" sx={{ mb: 1, fontWeight: 600, color: "text.primary" }}>
          HR office
        </FormLabel>
        <RadioGroup value={chosen} onChange={(e) => setChosen(e.target.value)} sx={{ gap: 1 }}>
          {hrOffices.data.map((o) => {
            const open = o.pickupOfficeId !== null && o.active;
            const note = pickedNote(o);
            return (
              <FormControlLabel
                key={o.hrOfficeId}
                value={String(o.hrOfficeId)}
                disabled={open || held}
                control={<Radio size="small" />}
                sx={{
                  m: 0,
                  p: 1.5,
                  alignItems: "flex-start",
                  border: 1,
                  borderColor: String(o.hrOfficeId) === chosen ? "primary.main" : "divider",
                  borderRadius: 1.5,
                  ".MuiRadio-root": { pt: 0.25 },
                }}
                label={
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 0.25 }}>
                    <Typography component="span" sx={{ fontWeight: 600 }}>
                      {o.name}
                      {o.country && ` · ${o.country}`}
                    </Typography>
                    {o.addresses.length > 0 && (
                      <Typography component="span" variant="body2" color="text.secondary">
                        {o.addresses.join("; ")}
                      </Typography>
                    )}
                    {note && (
                      <Typography component="span" variant="body2">
                        {note}
                      </Typography>
                    )}
                  </Box>
                }
              />
            );
          })}
        </RadioGroup>
      </FormControl>
    );
  }

  return (
    <Dialog open onClose={held ? undefined : onClose} maxWidth="sm" fullWidth aria-labelledby="swag-store-hr-office-picker">
      <Box component="form" onSubmit={submit} noValidate>
        <DialogTitle id="swag-store-hr-office-picker">Add office</DialogTitle>
        <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2, pt: "8px !important" }}>
          <Typography variant="body2" color="text.secondary">
            Offices come from HR&apos;s office list. To add an office that isn&apos;t listed, add it in the People app
            first. A new pickup office is collected at {DEFAULT_COLLECTION_POINT}; you can change that after.
          </Typography>
          {body}
          {pick.isError && <Alert severity="error">{hrMessage(pick.error)}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={held}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={held || chosen === ""}
            startIcon={held ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {held ? "Adding…" : "Add office"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
