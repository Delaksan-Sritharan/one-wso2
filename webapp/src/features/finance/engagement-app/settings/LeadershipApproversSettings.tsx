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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations
// under the License.

import { useState, type JSX } from "react";
import { Box, Button, Typography } from "@wso2/oxygen-ui";
import { PlusIcon } from "@wso2/oxygen-ui-icons-react";
import { useNotifications } from "@context/notifications/NotificationsContext";
import { useLeadershipApprovers, useSaveLeadershipApprovers } from "../api/budgetApi";
import type { EmployeeOption } from "../api/engagementTypes";
import { usePeopleFaces } from "../api/usePeopleFaces";
import EaDialog, { ConfirmDialog } from "../components/EaDialog";
import EaTable, { type Column, tableState } from "../components/EaTable";
import { Empty, Failed } from "../components/ListCard";
import { PersonTwo } from "../components/PersonChip";
import PersonPicker from "../components/PersonPicker";

/** The most people the list can hold. */
const MAX_APPROVERS = 20;

/**
 * Preferences → Leadership Approvers (super admins of both apps): the people who approve an allocation after its line owner when the line has nothing left.
 * Any one of them decides. Every change saves the whole list.
 */
export default function LeadershipApproversSettings(): JSX.Element {
  const approvers = useLeadershipApprovers();
  const save = useSaveLeadershipApprovers();
  const notify = useNotifications();
  const faceOf = usePeopleFaces();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const emails = approvers.data ?? [];
  const full = emails.length >= MAX_APPROVERS;
  const columns: Column<string>[] = [
    { key: "person", label: "Person", render: (e) => <PersonTwo name={faceOf(e).fullName ?? e} email={e} sub={e} /> },
  ];
  return (
    <>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, mt: 3 }}>
        <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>
          Leadership Approvers
        </Typography>
        <Button variant="contained" size="small" startIcon={<PlusIcon size={14} />} disabled={!approvers.data || full || save.isPending} title={full ? `The list holds up to ${MAX_APPROVERS} people.` : save.isPending ? "Saving the list." : undefined} onClick={() => setAdding(true)}>
          Add Leadership Approver
        </Button>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 1.5 }}>
        When a trip would take a budget line over its budget, the line owner approves first, then any one of these people. Without a leadership approver, such a trip cannot be approved.
      </Typography>
      {approvers.isError ? (
        <Failed what="the leadership approvers" error={approvers.error} onRetry={() => void approvers.refetch()} retrying={approvers.isFetching} />
      ) : (
        <EaTable
          ariaLabel="Leadership approvers"
          columns={columns}
          rows={emails}
          rowKey={(e) => e}
          {...tableState(approvers)}
          actions={(e) => [{ label: "Remove", danger: true, disabled: save.isPending, onClick: () => setRemoving(e) }]}
          empty={<Empty title="No Leadership Approvers Yet" body="Add the people who approve allocations that would take a travel budget line over budget." />}
        />
      )}
      {adding ? <AddApproverDialog emails={emails} onClose={() => setAdding(false)} /> : null}
      {removing ? (
        <ConfirmDialog
          title="Remove Leadership Approver"
          confirmLabel="Remove"
          busyLabel="Removing…"
          text={`Remove ${faceOf(removing).fullName ?? removing} from the leadership approvers? Allocations already waiting for leadership stay open for the others.`}
          danger
          run={() => save.mutateAsync({ emails: emails.filter((e) => e !== removing) })}
          onDone={() => notify.showSuccess("Leadership approver removed")}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </>
  );
}

function AddApproverDialog({ emails, onClose }: { readonly emails: readonly string[]; readonly onClose: () => void }): JSX.Element {
  const save = useSaveLeadershipApprovers();
  const notify = useNotifications();
  const [person, setPerson] = useState<EmployeeOption | null>(null);
  const [error, setError] = useState<unknown>();
  return (
    <EaDialog
      title="Add Leadership Approver"
      confirmLabel="Add"
      busy={save.isPending}
      error={error}
      onClose={onClose}
      onConfirm={() => {
        if (!person) return setError("Choose a person.");
        const email = person.email.trim().toLowerCase();
        if (emails.some((e) => e.toLowerCase() === email)) return setError("This person is already a leadership approver.");
        setError(undefined);
        save.mutate(
          { emails: [...emails, email] },
          {
            onSuccess: () => {
              notify.showSuccess("Leadership approver added");
              onClose();
            },
            onError: setError,
          },
        );
      }}
    >
      <PersonPicker label="Person" required value={person}
        onChange={(p) => {
          setPerson(p);
          setError(undefined);
        }}
      />
    </EaDialog>
  );
}
