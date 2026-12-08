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

import { useEffect, useId, useRef, useState, type FormEvent, type JSX, type ReactNode } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormHelperText,
  MenuItem,
  Switch,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import { dialogPaperSx } from "@components/confirmation-dialog/dialogPaperSx";
import type { RewardsAdminActivity } from "@features/rewards/api/rewardsTypes";
import FieldHelp from "@features/rewards/components/FieldHelp";
import { useSaveActivity } from "../api/useCatalogMutations";
import {
  APPROVER_OPTIONS,
  activityFormValuesOf,
  checkActivityForm,
  fieldRefusalOf,
  isVersionConflict,
  toActivityInput,
  type ActivityFormValues,
} from "../util/catalogForm";
import CatalogSaveAlert from "./CatalogSaveAlert";

const HINT_HELP = "Shown to employees with the activity.";
const COINS_EDIT_HELP = "Claims already sent keep their coins.";
const YEARLY_LIMIT_HELP = "Blank for no limit.";
const LIMIT_WORDING_HELP = 'Replaces the wording, such as "Once".';
const HACKATHON_HELP =
  "Claims ask for the hackathon's name, and each hackathon can be claimed once across all hackathon activities.";

/** The form's fields that can be wrong, top to bottom: the first of them is where focus goes. */
const FIELD_ORDER = ["name", "hint", "coins", "maxPerYear", "limitText", "approver"] as const;

/**
 * The dialog's paper is the form, with the app's opaque paper. `noValidate` is a form attribute the slot's types do
 * not list, so it comes by spread: the browser's own bubbles on a required field would stand in for the form's checks.
 */
const FORM_PAPER = { component: "form", noValidate: true, sx: dialogPaperSx } as const;

/** What focus is moved to: a field's input, or the Approver select, which hands the focus to what it shows. */
interface Focusable {
  focus: () => void;
}

interface ActivityFormDialogProps {
  /** The sub-category a new activity goes into. Shown, so the manager knows where it will land. */
  readonly subcategory: { readonly id: string; readonly name: string };
  /** The activity to edit, as the manager read it, or undefined to add one. */
  readonly activity?: RewardsAdminActivity;
  /** Called when the dialog should go: Cancel, a click outside, Escape, a saved activity, or Reload. */
  readonly onClose: () => void;
}

/**
 * Add an activity to a sub-category, or edit one. It is mounted only while it is open, so each opening starts
 * from the activity as it was read then. The form is checked after the first Save, and again as it is typed;
 * a field the backend refuses shows the form's words on that field. While the request is in flight Save reads
 * "Saving…", every field is held, and nothing can close the dialog (Cancel, Escape and a click outside): that is
 * kept in a ref set the moment Save is pressed, as a second press or a click outside can come before the dialog
 * has drawn the first.
 *
 * A saved activity closes the dialog once the tree has been read again (the write settles after that). An edit
 * is checked against the version the manager opened it at, kept as it was then even if the tree behind the dialog
 * is read again: if another change got in first, the server's message shows with Reload, which reads the tree
 * again, closes the dialog and drops the edit. Save waits for it, since it would only send the same stale
 * version. Any other refusal, a busy catalog (503) included, shows in an alert with the form as it was typed.
 */
export default function ActivityFormDialog({ subcategory, activity, onClose }: ActivityFormDialogProps): JSX.Element {
  const titleId = useId();
  const hackathonHelpId = useId();
  const save = useSaveActivity();
  // What was opened. An edit's id and version are read once, here: the page may hand a later render the tree as it
  // was read again, with the other person's version, and sending that would overwrite their change unseen.
  const [opened] = useState(activity);
  const [values, setValues] = useState(() => activityFormValuesOf(activity));
  // Once Save has been pressed, the form is checked as it is typed, not only on the next press.
  const [attempted, setAttempted] = useState(false);
  const fields = useRef<Record<string, Focusable | null>>({});
  // True from the press that sends the request until it settles.
  const inFlight = useRef(false);

  const pending = save.isPending;
  const stale = save.isError && isVersionConflict(save.error);
  const refusal = fieldRefusalOf(save.error, "ACTIVITY");
  const problems = attempted ? checkActivityForm(values) : {};
  const problemOf = (field: keyof ActivityFormValues): string | undefined =>
    problems[field] ?? (refusal?.field === field ? refusal.message : undefined);

  // A field the backend refused is read from the field, so the reader is taken to it.
  const refusedField = refusal?.field;
  useEffect(() => {
    if (refusedField) fields.current[refusedField]?.focus();
  }, [refusedField]);

  const set = <K extends keyof ActivityFormValues>(field: K, value: ActivityFormValues[K]) => {
    setValues((v) => ({ ...v, [field]: value }));
    // A refusal of this very field is answered by editing it. Any other stays until the next Save.
    if (refusal?.field === field) save.reset();
  };

  // Cancel, Escape and a click outside all end here, so none of them can close the dialog on a request in flight.
  const close = () => {
    if (!inFlight.current) onClose();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current || stale) return;
    setAttempted(true);
    const found = checkActivityForm(values);
    const first = FIELD_ORDER.find((field) => found[field]);
    if (first) {
      fields.current[first]?.focus();
      return;
    }
    inFlight.current = true;
    const input = toActivityInput(values);
    save.mutate(
      opened ? { id: opened.id, version: opened.version, input } : { subcategoryId: subcategory.id, input },
      {
        onSuccess: onClose,
        onSettled: () => {
          inFlight.current = false;
        },
      },
    );
  };

  const refOf = (field: string) => (element: Focusable | null) => {
    fields.current[field] = element;
  };
  /** A field's helper: its help, which stays while a rule is broken, and the broken rule below it. */
  const helperOf = (field: keyof ActivityFormValues, help?: string): ReactNode => {
    const problem = problemOf(field);
    return help || problem ? <FieldHelp help={help} error={problem} /> : undefined;
  };

  return (
    <Dialog
      open
      onClose={close}
      maxWidth="sm"
      fullWidth
      aria-labelledby={titleId}
      slotProps={{ paper: { ...FORM_PAPER, onSubmit: submit } }}
    >
      <DialogTitle id={titleId} component="h2">
        {opened ? "Edit Activity" : "New Activity"}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Sub-category: {subcategory.name}
          </Typography>
          <TextField
            label="Name"
            required
            autoFocus
            fullWidth
            disabled={pending}
            value={values.name}
            onChange={(e) => set("name", e.target.value)}
            error={Boolean(problemOf("name"))}
            helperText={helperOf("name")}
            inputRef={refOf("name")}
          />
          <TextField
            label="Hint"
            multiline
            minRows={2}
            fullWidth
            disabled={pending}
            value={values.hint}
            onChange={(e) => set("hint", e.target.value)}
            error={Boolean(problemOf("hint"))}
            helperText={helperOf("hint", HINT_HELP)}
            inputRef={refOf("hint")}
          />
          <TextField
            label="Coins"
            required
            fullWidth
            disabled={pending}
            value={values.coins}
            onChange={(e) => set("coins", e.target.value)}
            error={Boolean(problemOf("coins"))}
            helperText={helperOf("coins", opened ? COINS_EDIT_HELP : undefined)}
            inputRef={refOf("coins")}
            slotProps={{ htmlInput: { inputMode: "numeric", autoComplete: "off" } }}
          />
          <TextField
            label="Yearly limit"
            fullWidth
            disabled={pending}
            value={values.maxPerYear}
            onChange={(e) => set("maxPerYear", e.target.value)}
            error={Boolean(problemOf("maxPerYear"))}
            helperText={helperOf("maxPerYear", YEARLY_LIMIT_HELP)}
            inputRef={refOf("maxPerYear")}
            slotProps={{ htmlInput: { inputMode: "numeric", autoComplete: "off" } }}
          />
          <TextField
            label="Limit wording"
            fullWidth
            disabled={pending}
            value={values.limitText}
            onChange={(e) => set("limitText", e.target.value)}
            error={Boolean(problemOf("limitText"))}
            helperText={helperOf("limitText", LIMIT_WORDING_HELP)}
            inputRef={refOf("limitText")}
          />
          <TextField
            select
            label="Approver"
            required
            fullWidth
            disabled={pending}
            value={values.approver}
            onChange={(e) => set("approver", APPROVER_OPTIONS.find((o) => o.value === e.target.value)?.value ?? "")}
            error={Boolean(problemOf("approver"))}
            helperText={helperOf("approver")}
            inputRef={refOf("approver")}
          >
            {APPROVER_OPTIONS.map((o) => (
              <MenuItem key={o.value} value={o.value}>
                {o.label}
              </MenuItem>
            ))}
          </TextField>
          <Box>
            <FormControlLabel
              label="Hackathon activity"
              control={
                <Switch
                  checked={values.hackathon}
                  disabled={pending}
                  onChange={(e) => set("hackathon", e.target.checked)}
                  slotProps={{ input: { role: "switch", "aria-describedby": hackathonHelpId } }}
                />
              }
            />
            <FormHelperText id={hackathonHelpId}>{HACKATHON_HELP}</FormHelperText>
          </Box>
          {save.isError && !refusal ? <CatalogSaveAlert error={save.error} onReloaded={onClose} /> : null}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={close} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" variant="contained" disabled={pending || stale}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
