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

import { useState, type JSX } from "react";
import {
  Autocomplete,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import { PencilIcon, PlusIcon, Trash2Icon } from "@wso2/oxygen-ui-icons-react";
import { useDebouncedValue } from "@hooks/useDebouncedValue";
import { useMatrixAccountSearch } from "@features/sales/cado2/approvals/api/useApprovalApi";
import type { PaymentTermsException } from "@features/sales/cado2/approvals/api/approvalTypes";
import type { Account } from "@features/sales/cado2/quotes/api/quoteTypes";
import { formatDate } from "@features/sales/cado2/quotes/form/draftForm";

interface PaymentTermsExceptionsProps {
  readonly exceptions: readonly PaymentTermsException[];
  /** The limit for everyone (Settings.paymentTermsDays): an exception must be above it. */
  readonly limitDays: number;
  readonly onChange: (next: PaymentTermsException[]) => void;
}

/** Today as YYYY-MM-DD in the viewer's time zone, to grey out an exception past its end. */
function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Two Salesforce IDs name the same record: the first 15 characters, case-sensitive. */
const sameAccount = (a: string, b: string) => a.slice(0, 15) === b.slice(0, 15);

/**
 * The payment-terms exceptions (D202), inside the Payment terms card: accounts
 * whose contract allows longer payment terms. Up to an entry's limit, the
 * account that pays Choreo Labs needs Deal Desk, not the CFO. Saved with the matrix.
 */
export default function PaymentTermsExceptions({ exceptions, limitDays, onChange }: PaymentTermsExceptionsProps): JSX.Element {
  // The row being edited (its index), "new", or null when the dialog is closed.
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const now = today();

  return (
    // Indented under the Payment terms rule, with a rule line on the left: a sub-section of it.
    <Box sx={{ mt: 2, ml: { md: 3 }, pl: 2, py: 0.5, borderLeft: 2, borderColor: "divider" }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
        Contractual exceptions
      </Typography>
      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
        Customers or partners whose contract allows longer payment terms. Up to their limit, Deal Desk approves the
        payment terms and the CFO isn&apos;t asked; above it, the CFO approves as usual. An exception applies only when
        that account pays Choreo Labs: the customer on a direct deal, or the partner on a partner deal.
      </Typography>
      {exceptions.length ? (
        <Box component="table" aria-label="Payment terms exceptions" sx={{ width: "100%", borderCollapse: "collapse", mb: 1 }}>
          <Box component="thead">
            <Box component="tr" sx={{ "& th": { textAlign: "left", py: 0.5, pr: 2, typography: "caption", color: "text.secondary" } }}>
              <th>Account</th>
              <th>Up to</th>
              <th>Valid until</th>
              <th>Reference</th>
              <th aria-label="Actions" />
            </Box>
          </Box>
          <Box component="tbody">
            {exceptions.map((x, i) => {
              const ended = x.validUntil !== null && x.validUntil < now;
              return (
                <Box
                  component="tr"
                  key={x.accountId}
                  sx={{ opacity: ended ? 0.55 : 1, "& td": { py: 0.75, pr: 2, typography: "body2", borderTop: 1, borderColor: "divider" } }}
                >
                  <td>{x.accountName}</td>
                  <td>Net {x.maxDays}</td>
                  <td>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <span>{x.validUntil ? formatDate(x.validUntil) : "No end date"}</span>
                      {ended ? <Chip size="small" label="Ended" /> : null}
                    </Stack>
                  </td>
                  <td>{x.reference}</td>
                  <Box component="td" sx={{ whiteSpace: "nowrap", textAlign: "right" }}>
                    <IconButton size="small" aria-label={`Edit the exception for ${x.accountName}`} onClick={() => setEditing(i)}>
                      <PencilIcon size={16} />
                    </IconButton>
                    <IconButton
                      size="small"
                      aria-label={`Remove the exception for ${x.accountName}`}
                      onClick={() => onChange(exceptions.filter((_, j) => j !== i))}
                    >
                      <Trash2Icon size={16} />
                    </IconButton>
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>
      ) : (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          No exceptions yet. For every account, payment terms above Net {limitDays} need the CFO.
        </Typography>
      )}
      <Button size="small" startIcon={<PlusIcon size={16} />} onClick={() => setEditing("new")}>
        Add exception
      </Button>
      {editing !== null ? (
        <ExceptionDialog
          initial={editing === "new" ? null : exceptions[editing]}
          limitDays={limitDays}
          taken={exceptions.filter((_, i) => i !== editing).map((x) => x.accountId)}
          onCancel={() => setEditing(null)}
          onSave={(x) => {
            onChange(editing === "new" ? [...exceptions, x] : exceptions.map((y, i) => (i === editing ? x : y)));
            setEditing(null);
          }}
        />
      ) : null}
    </Box>
  );
}

function ExceptionDialog({
  initial,
  limitDays,
  taken,
  onCancel,
  onSave,
}: {
  initial: PaymentTermsException | null;
  limitDays: number;
  /** The other exceptions' accounts: one exception per account. */
  taken: readonly string[];
  onCancel: () => void;
  onSave: (x: PaymentTermsException) => void;
}): JSX.Element {
  const [account, setAccount] = useState<{ id: string; name: string } | null>(
    initial ? { id: initial.accountId, name: initial.accountName } : null,
  );
  const [days, setDays] = useState(initial ? String(initial.maxDays) : "");
  const [validUntil, setValidUntil] = useState(initial?.validUntil ?? "");
  const [reference, setReference] = useState(initial?.reference ?? "");
  const [term, setTerm] = useState("");
  const accounts = useMatrixAccountSearch(useDebouncedValue(term, 300));

  const n = Number(days);
  const duplicate = account !== null && taken.some((id) => sameAccount(id, account.id));
  const errors = {
    account: duplicate ? "This account already has an exception" : "",
    days: days !== "" && (!Number.isInteger(n) || n <= limitDays || n > 365) ? `Enter a number of days above ${limitDays} and at most 365` : "",
  };
  const ready = account !== null && !duplicate && days !== "" && !errors.days && reference.trim() !== "";

  return (
    <Dialog open onClose={onCancel} fullWidth maxWidth="sm" aria-labelledby="payment-terms-exception-title">
      <DialogTitle id="payment-terms-exception-title">{initial ? "Edit exception" : "Add exception"}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {initial ? (
            <TextField size="small" label="Account" value={initial.accountName} disabled helperText="To use another account, remove this exception and add a new one." />
          ) : (
            <Autocomplete
              options={accounts.data ?? []}
              getOptionLabel={(a: Account) => a.name ?? a.id}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              filterOptions={(x) => x}
              loading={accounts.isFetching}
              onInputChange={(_, v) => setTerm(v)}
              onChange={(_, a) => setAccount(a ? { id: a.id, name: a.name ?? a.id } : null)}
              noOptionsText={
                term.trim().length < 3 ? "Type at least 3 letters" : accounts.error ? "Couldn't search Salesforce. Try again." : "No matching accounts"
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  size="small"
                  label="Account"
                  error={Boolean(errors.account)}
                  helperText={errors.account || "The Salesforce account that pays Choreo Labs: the customer on a direct deal, or the partner on a partner deal."}
                />
              )}
            />
          )}
          <TextField
            size="small"
            label="Up to Net (days)"
            value={days}
            onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))}
            error={Boolean(errors.days)}
            helperText={errors.days || `Above Net ${limitDays}, the limit for everyone. Above this, the CFO approves as usual.`}
            slotProps={{ htmlInput: { inputMode: "numeric" } }}
          />
          <TextField
            size="small"
            type="date"
            label="Valid until (optional)"
            value={validUntil}
            onChange={(e) => setValidUntil(e.target.value)}
            helperText="The contract's last day. Leave empty for no end date."
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            size="small"
            label="Reference"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            helperText="The contract that allows these payment terms. Shown to Deal Desk on the quote."
            slotProps={{ htmlInput: { maxLength: 255 } }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!ready}
          onClick={() =>
            account &&
            onSave({ accountId: account.id, accountName: account.name, maxDays: n, validUntil: validUntil || null, reference: reference.trim() })
          }
        >
          {initial ? "Save" : "Add"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
