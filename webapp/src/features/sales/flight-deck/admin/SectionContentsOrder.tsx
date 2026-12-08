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

import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Skeleton } from "@wso2/oxygen-ui";
import { useAllSectionContents } from "../api/useFlightDeckPages";
import type { FlightDeckSection } from "../api/flightDeckTypes";
import { typeName } from "./contentForm";
import ReorderDialog from "./ReorderDialog";
import { contentOrderPayload } from "./reorder";
import { useUpdateContent } from "./useAdminContent";

/** The contents of one section, to be put in the order the page shows them in. */
export default function SectionContentsOrder({ section, onClose }: { section: FlightDeckSection; onClose: () => void }) {
  const contents = useAllSectionContents(section.sectionId);
  const update = useUpdateContent();
  const title = `Reorder the contents of ${section.title?.trim() || "(No title)"}`;
  if (!contents.data) {
    return (
      <Dialog open onClose={onClose} fullWidth maxWidth="xs">
        <DialogTitle>{title}</DialogTitle>
        <DialogContent dividers>
          {contents.isError ? <Alert severity="warning" action={<Button color="inherit" size="small" onClick={() => void contents.refetch()}>Retry</Button>}>Couldn&apos;t load the contents.</Alert> : <Box aria-busy="true" aria-label="Loading the contents"><Skeleton variant="rectangular" height={120} sx={{ borderRadius: 1 }} /></Box>}
        </DialogContent>
        <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
      </Dialog>
    );
  }
  return (
    <ReorderDialog
      title={title}
      text="Drag the contents into the order they are shown in."
      items={contents.data.map((c) => ({ id: c.contentId, label: c.description.trim() || "(No title)", note: typeName(c.contentType, c.contentSubtype) }))}
      onReorder={(ids, movedId) => update.mutateAsync({ contentId: movedId, payload: contentOrderPayload(ids, { sectionId: section.sectionId }) })}
      onClose={onClose}
    />
  );
}
