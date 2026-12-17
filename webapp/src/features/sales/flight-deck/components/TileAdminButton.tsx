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
import { Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Tooltip } from "@wso2/oxygen-ui";
import { PencilIcon } from "@wso2/oxygen-ui-icons-react";
import type { FlightDeckContent } from "../api/flightDeckTypes";
import ItemAdminBox from "./ItemAdminBox";

/** A small button on a link tile of a page, for admins: it opens what they can do to the tile (edit, retire, delete). */
/** `onNotice` is how the page says what a retire, delete or must-read came to when the dialog was closed before it finished. */
export default function TileAdminButton({ item, onNotice }: { item: FlightDeckContent; onNotice?: (message: string, severity: "success" | "error") => void }) {
  const [open, setOpen] = useState(false);
  const title = item.description?.trim() || "(No title)";
  return (
    <>
      {item.isVisible === false && <Chip size="small" label="Retired" title="Retired: people can't see it. Open it to restore it." sx={{ position: "absolute", right: 8, bottom: 6, zIndex: 2, height: 20, fontSize: "0.65rem", fontWeight: 700, bgcolor: "rgba(5, 10, 28, 0.82)", color: "#fca5a5", border: "1px solid #f87171", pointerEvents: "none" }} />}
      <Tooltip title="Edit this tile">
        <IconButton size="small" aria-label={`Manage the tile ${title}`} onClick={() => setOpen(true)} sx={{ position: "absolute", top: 6, right: 6, zIndex: 2, bgcolor: "background.paper", "&:hover": { bgcolor: "action.hover" } }}>
          <PencilIcon size={14} />
        </IconButton>
      </Tooltip>
      {open && (
        <Dialog open onClose={() => setOpen(false)} fullWidth maxWidth="xs">
          <DialogTitle>{title}</DialogTitle>
          <DialogContent><ItemAdminBox item={item} onDeleted={() => setOpen(false)} onLateNotice={onNotice} /></DialogContent>
          <DialogActions><Button onClick={() => setOpen(false)}>Close</Button></DialogActions>
        </Dialog>
      )}
    </>
  );
}
