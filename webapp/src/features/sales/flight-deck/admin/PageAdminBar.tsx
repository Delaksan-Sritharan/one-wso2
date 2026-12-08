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
import { useNavigate } from "react-router";
import { Box, Button, Stack, Typography } from "@wso2/oxygen-ui";
import { EyeIcon, EyeOffIcon, FolderPlusIcon, LayoutListIcon, LinkIcon, MoveIcon, PencilIcon, Trash2Icon } from "@wso2/oxygen-ui-icons-react";
import { useRoutes } from "../api/useFlightDeckPages";
import type { FlightDeckRoute } from "../api/flightDeckTypes";
import { SALES_FLIGHT_DECK_LIBRARY_PATH } from "../flightDeckPaths";
import ConfirmDelete from "./ConfirmDelete";
import ContentEditorDialog from "./ContentEditorDialog";
import { HomeUsageNote } from "./HomeUsage";
import MovePagesDialog from "./MovePagesDialog";
import PageDialog from "./PageDialog";
import SectionDialog from "./SectionDialog";
import { pageRows } from "./pageAdmin";
import { serverReason } from "./serverReason";
import { useDeletePage, useUpdatePage } from "./useStructureAdmin";
import { useHomeUsage } from "./useHomeUsage";

type Dialog = "subpage" | "section" | "tile" | "edit" | "move" | "delete" | null;

/** What an admin can do to the page they are looking at, the same things the Pages tab of the Admin Panel does, without leaving the page. */
export default function PageAdminBar({ route, onNotice }: { route: FlightDeckRoute; onNotice: (message: string, severity: "success" | "error") => void }) {
  const navigate = useNavigate();
  const routes = useRoutes();
  const update = useUpdatePage();
  const remove = useDeletePage();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const row = pageRows(routes.data).find((r) => r.route.routeId === route.routeId);
  const homeUsage = useHomeUsage(dialog === "delete" ? { kind: "routeId", id: route.routeId } : null);
  const visible = route.isRouteVisible === true;
  const name = route.menuItem;
  const busy = update.isPending || remove.isPending;

  const done = (message: string) => { onNotice(message, "success"); };

  const toggleHidden = async () => {
    try {
      await update.mutateAsync({ routeId: route.routeId, payload: { isRouteVisible: !visible } });
      done(visible ? "Page hidden, with the pages directly under it. People can't open them from the menu." : "Page shown again, with the pages directly under it.");
    } catch (error) {
      onNotice(serverReason(error, "Couldn't change it. Try again."), "error");
    }
  };

  const confirmDelete = async () => {
    setProblem(null);
    try {
      await remove.mutateAsync({ routeId: route.routeId });
      void navigate(SALES_FLIGHT_DECK_LIBRARY_PATH, { replace: true });
    } catch (error) {
      setProblem(serverReason(error, "Couldn't delete it. Try again."));
    }
  };

  const below = row?.descendants ?? 0;
  const deleteText = `“${name}” will be deleted${below > 0 ? `, with the ${below} ${below === 1 ? "page" : "pages"} under it,` : ""} and every section and content on ${below > 0 ? "them" : "it"}. This can't be undone.`;

  return (
    <Box sx={{ p: 1.75, mb: 3, borderRadius: "12px", border: 1, borderColor: "divider", bgcolor: "action.hover" }} data-testid="page-admin-bar">
      <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.6 }}>For admins</Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 0.5, flexWrap: "wrap" }}>
        <Button size="small" variant="outlined" startIcon={<FolderPlusIcon size={14} aria-hidden />} disabled={busy} onClick={() => setDialog("subpage")}>Add page</Button>
        <Button size="small" variant="outlined" startIcon={<LayoutListIcon size={14} aria-hidden />} disabled={busy} onClick={() => setDialog("section")}>Add section</Button>
        <Button size="small" variant="outlined" startIcon={<LinkIcon size={14} aria-hidden />} disabled={busy} onClick={() => setDialog("tile")}>Add tile</Button>
        <Button size="small" startIcon={<PencilIcon size={14} aria-hidden />} disabled={busy || !row} onClick={() => setDialog("edit")}>Edit page</Button>
        <Button size="small" startIcon={visible ? <EyeOffIcon size={14} aria-hidden /> : <EyeIcon size={14} aria-hidden />} disabled={busy} onClick={() => void toggleHidden()}>{visible ? "Hide page" : "Show page"}</Button>
        <Button size="small" startIcon={<MoveIcon size={14} aria-hidden />} disabled={busy || !row} onClick={() => setDialog("move")}>Move page</Button>
        <Button size="small" color="error" startIcon={<Trash2Icon size={14} aria-hidden />} disabled={busy} onClick={() => { setProblem(null); setDialog("delete"); }}>Delete page</Button>
      </Stack>

      {dialog === "subpage" && <PageDialog mode="add" parentId={route.routeId} tree={routes.data} onClose={() => setDialog(null)} onDone={done} />}
      {dialog === "edit" && row && <PageDialog mode="edit" row={row} tree={routes.data} onClose={() => setDialog(null)} onDone={done} />}
      {dialog === "section" && <SectionDialog section={null} routeId={route.routeId} pageName={name} onClose={() => setDialog(null)} onDone={done} />}
      {dialog === "tile" && <ContentEditorDialog row={null} open fixedPage={{ path: route.path, label: name }} onClose={() => setDialog(null)} onDone={done} />}
      {dialog === "move" && row && <MovePagesDialog pages={[row]} tree={routes.data} onClose={() => setDialog(null)} onDone={done} />}
      {dialog === "delete" && (
        <ConfirmDelete title="Delete this page?" text={deleteText} busy={remove.isPending} disabled={homeUsage.isPending} extra={<HomeUsageNote usage={homeUsage} />} problem={problem} onConfirm={() => void confirmDelete()} onCancel={() => setDialog(null)} />
      )}
    </Box>
  );
}
