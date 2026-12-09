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

import { useState } from "react";
import { Link } from "react-router";
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from "@wso2/oxygen-ui";
import { PlusIcon, RouteIcon } from "@wso2/oxygen-ui-icons-react";
import { humanizeHttpError } from "@api/http";
import { useFlightDeckAdminGate } from "../admin/useFlightDeckAdminGate";
import { useCreateJourney, useJourneyProducts } from "../api/useJourney";
import { SectionTitle } from "../flight/kit";
import { flightDeckJourneyPath } from "../flightDeckPaths";
import { stageKeyFrom } from "../journey/stageKey";

function NewJourneyDialog({ taken, onClose }: { taken: string[]; onClose: () => void }) {
  const [name, setName] = useState("");
  const create = useCreateJourney();
  const code = stageKeyFrom(name);
  const clash = taken.includes(code);
  return (
    <Dialog open onClose={create.isPending ? undefined : onClose} fullWidth maxWidth="xs" aria-labelledby="new-journey-title">
      <DialogTitle id="new-journey-title">New sales journey</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          <TextField autoFocus fullWidth size="small" label="Product name" value={name} onChange={(e) => setName(e.target.value)} slotProps={{ htmlInput: { maxLength: 100 } }} />
          <Typography variant="caption" color="text.secondary">It starts with the standard stages and is a draft until you publish it.</Typography>
          {clash && <Alert severity="warning">A journey with this name already exists.</Alert>}
          {create.error && <Alert severity="error">{humanizeHttpError(create.error)}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={create.isPending}>Cancel</Button>
        <Button variant="contained" disabled={name.trim() === "" || code.length < 2 || clash || create.isPending}
          onClick={() => create.mutate({ code, name: name.trim() }, { onSuccess: onClose })}>{create.isPending ? "Creating…" : "Create journey"}</Button>
      </DialogActions>
    </Dialog>
  );
}

/** The products that have a sales journey, each a link to it. A Sales Admin can start a new one. */
export default function JourneysSection() {
  const products = useJourneyProducts();
  const gate = useFlightDeckAdminGate(true);
  const [adding, setAdding] = useState(false);
  const list = products.data ?? [];
  if (!gate.isAdmin && list.length === 0) return null;
  return (
    <Box component="section" aria-labelledby="lib-journeys" sx={{ mb: 5 }}>
      <SectionTitle id="lib-journeys" title="Sales journeys" sub="Stage by stage, for each product" />
      <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1, alignItems: "center" }}>
        {list.map((p) => (
          <Chip key={p.code} component={Link} to={flightDeckJourneyPath(p.code)} clickable icon={<RouteIcon size={14} />} label={p.status === "DRAFT" ? `${p.name} (draft)` : p.name} />
        ))}
        {gate.isAdmin && <Button size="small" variant="outlined" startIcon={<PlusIcon size={14} />} onClick={() => setAdding(true)}>New journey</Button>}
      </Stack>
      {adding && <NewJourneyDialog taken={list.map((p) => p.code)} onClose={() => setAdding(false)} />}
    </Box>
  );
}
