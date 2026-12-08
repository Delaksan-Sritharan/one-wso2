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
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from "@wso2/oxygen-ui";
import { dialogPaperSx } from "@components/confirmation-dialog/dialogPaperSx";
import type { RewardsAdminCategory, RewardsAdminSubcategory } from "@features/rewards/api/rewardsTypes";
import FieldHelp from "@features/rewards/components/FieldHelp";
import { useSaveCategory, useSaveSubcategory } from "../api/useCatalogMutations";
import {
  checkGroupForm,
  fieldRefusalOf,
  isVersionConflict,
  toCategoryInput,
  toSubcategoryInput,
  type GroupFormValues,
} from "../util/catalogForm";
import CatalogSaveAlert from "./CatalogSaveAlert";

/**
 * The dialog's paper is the form, with the app's opaque paper. `noValidate` is a form attribute the slot's types do
 * not list, so it comes by spread: the browser's own bubbles on a required field would stand in for the form's checks.
 */
const FORM_PAPER = { component: "form", noValidate: true, sx: dialogPaperSx } as const;

/** What focus is moved to: a field's input. */
interface Focusable {
  focus: () => void;
}

/**
 * What the dialog is for: a category (new, or the one to edit), a new sub-category (in the category it goes
 * under), or the sub-category to edit. An edit names no parent: an item never changes parent.
 */
type CatalogGroupFormDialogProps = {
  /** Called when the dialog should go: Cancel, a click outside, Escape, a saved item, or Reload. */
  readonly onClose: () => void;
} & (
  | { readonly kind: "CATEGORY"; readonly item?: RewardsAdminCategory; readonly categoryId?: undefined }
  | { readonly kind: "SUBCATEGORY"; readonly categoryId: string; readonly item?: undefined }
  | { readonly kind: "SUBCATEGORY"; readonly item: RewardsAdminSubcategory; readonly categoryId?: string }
);

const TITLES = {
  CATEGORY: { new: "New Category", edit: "Edit Category" },
  SUBCATEGORY: { new: "New Sub-category", edit: "Edit Sub-category" },
} as const;

/** The form's starting values: empty for a new item, else the item's own. Only a category has a caption. */
function valuesOf(item: RewardsAdminCategory | RewardsAdminSubcategory | undefined): GroupFormValues {
  if (!item) return { name: "", caption: "" };
  return { name: item.name, caption: "caption" in item ? item.caption : "" };
}

/**
 * Add a category or a sub-category, or edit one: a Name, and for a category a Caption. It is mounted only while
 * it is open, so each opening starts from the item as it was read then. It behaves as {@link ActivityFormDialog}
 * does: checked after the first Save and then as it is typed, a refused field shown on the field, every field
 * held and nothing able to close it while the request is in flight, a stale version answered with the server's
 * message and a Reload that reads the tree again, closes and drops the edit, any other refusal (a busy catalog
 * included) in an alert with the input kept. An edit sends the version it was opened at, kept as it was then even
 * if the tree behind the dialog is read again.
 */
export default function CatalogGroupFormDialog(props: CatalogGroupFormDialogProps): JSX.Element {
  const { kind, onClose } = props;
  const titleId = useId();
  const saveCategory = useSaveCategory();
  const saveSubcategory = useSaveSubcategory();
  const save = kind === "CATEGORY" ? saveCategory : saveSubcategory;
  // What was opened. An edit's id and version are read once, here, so a later render handing over the tree as it
  // was read again cannot make the save overwrite another person's change unseen.
  const [opened] = useState(props);
  const [values, setValues] = useState(() => valuesOf(opened.item));
  // Once Save has been pressed, the form is checked as it is typed, not only on the next press.
  const [attempted, setAttempted] = useState(false);
  const fields = useRef<Record<string, Focusable | null>>({});
  // True from the press that sends the request until it settles.
  const inFlight = useRef(false);

  const pending = save.isPending;
  const stale = save.isError && isVersionConflict(save.error);
  const refusal = fieldRefusalOf(save.error, kind);
  const problems = attempted ? checkGroupForm(kind, values) : {};
  const problemOf = (field: keyof GroupFormValues): string | undefined =>
    problems[field] ?? (refusal?.field === field ? refusal.message : undefined);

  // A field the backend refused is read from the field, so the reader is taken to it.
  const refusedField = refusal?.field;
  useEffect(() => {
    if (refusedField) fields.current[refusedField]?.focus();
  }, [refusedField]);

  const set = (field: keyof GroupFormValues, value: string) => {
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
    const found = checkGroupForm(kind, values);
    const first = (["name", "caption"] as const).find((field) => found[field]);
    if (first) {
      fields.current[first]?.focus();
      return;
    }
    inFlight.current = true;
    const done = {
      onSuccess: onClose,
      onSettled: () => {
        inFlight.current = false;
      },
    };
    if (opened.kind === "CATEGORY") {
      const input = toCategoryInput(values);
      saveCategory.mutate(
        opened.item ? { id: opened.item.id, version: opened.item.version, input } : { input },
        done,
      );
    } else {
      const input = toSubcategoryInput(values);
      saveSubcategory.mutate(
        opened.item
          ? { id: opened.item.id, version: opened.item.version, input }
          : { categoryId: opened.categoryId, input },
        done,
      );
    }
  };

  const refOf = (field: string) => (element: Focusable | null) => {
    fields.current[field] = element;
  };
  const helperOf = (field: keyof GroupFormValues): ReactNode => {
    const problem = problemOf(field);
    return problem ? <FieldHelp error={problem} /> : undefined;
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
        {TITLES[kind][opened.item ? "edit" : "new"]}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 1 }}>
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
          {kind === "CATEGORY" ? (
            <TextField
              label="Caption"
              fullWidth
              disabled={pending}
              value={values.caption}
              onChange={(e) => set("caption", e.target.value)}
              error={Boolean(problemOf("caption"))}
              helperText={helperOf("caption")}
              inputRef={refOf("caption")}
            />
          ) : null}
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
