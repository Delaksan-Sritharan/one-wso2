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

import type { JSX } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Box, TextField } from "@wso2/oxygen-ui";
import { useAccountOpportunities } from "@features/sales/cado2/quotes/api/useQuoteApi";
import {
  salesforceLegalName,
  type AddressValue,
  type DraftFormValues,
} from "@features/sales/cado2/quotes/form/draftForm";
import { useFieldIssue } from "./fieldIssues";

interface AddressFieldsProps {
  readonly name: "billTo" | "shipTo";
  readonly disabled?: boolean;
}

const FIELDS: readonly {
  key: keyof AddressValue;
  label: string;
  wide?: boolean;
  required?: boolean;
  /** Pre-filled from Salesforce's Invoiced to Legal Name (D189), editable (D192). */
  legalName?: boolean;
}[] = [
  { key: "companyName", label: "Legal entity", wide: true, required: true, legalName: true },
  { key: "addressLine1", label: "Address line 1", wide: true, required: true },
  { key: "addressLine2", label: "Address line 2", wide: true },
  { key: "city", label: "City", required: true },
  { key: "stateProvince", label: "State / province" },
  { key: "postalCode", label: "Postal code" },
  { key: "country", label: "Country", required: true },
  { key: "taxId", label: "Tax ID" },
];

/** Under an empty legal entity that Salesforce has none for, until the AM types one (D192). */
const NO_LEGAL_NAME = "Legal name isn't set in Salesforce.";

interface FieldProps {
  name: "billTo" | "shipTo";
  field: (typeof FIELDS)[number];
  disabled?: boolean;
}

function AddressField({ name, field, disabled }: FieldProps) {
  if (field.legalName) return <LegalEntityField name={name} field={field} disabled={disabled} />;
  return <TextAddressField name={name} field={field} disabled={disabled} />;
}

/** A plain address field; `hint` shows under it while it has no issue. */
function TextAddressField({ name, field, disabled, hint }: FieldProps & { hint?: (value: string) => string | undefined }) {
  const { control } = useFormContext<DraftFormValues>();
  const issue = useFieldIssue(`${name}.${field.key}`);
  return (
    <Box sx={{ gridColumn: field.wide ? "1 / -1" : undefined }}>
      <Controller
        name={`${name}.${field.key}`}
        control={control}
        render={({ field: input }) => {
          // An issue (Next, submit) wins over the hint.
          const warn = issue ? undefined : hint?.(String(input.value ?? ""));
          return (
            <TextField
              {...input}
              label={field.label}
              required={field.required}
              disabled={disabled}
              error={Boolean(issue)}
              helperText={issue || warn}
              size="small"
              fullWidth
              slotProps={warn ? { formHelperText: { sx: { color: "warning.main" } } } : undefined}
            />
          );
        }}
      />
    </Box>
  );
}

/**
 * The legal entity (D189, D192): editable, and while empty it says when
 * Salesforce has none. That is read from the opportunity (the Overview
 * step's cached list), so nothing is said until it's known; one the AM
 * emptied is just required, like the other fields.
 */
function LegalEntityField({ name, field, disabled }: FieldProps) {
  const [accountId, opportunityId, dealType] = useWatch<DraftFormValues, ["accountId", "opportunityId", "dealType"]>({
    name: ["accountId", "opportunityId", "dealType"],
  });
  const opportunities = useAccountOpportunities(accountId || null);
  const o = opportunities.data?.find((x) => x.id === opportunityId);
  const noneInSalesforce = salesforceLegalName(o, dealType, name) === "";
  return (
    <TextAddressField
      name={name}
      field={field}
      disabled={disabled}
      hint={(value) => (noneInSalesforce && !value.trim() ? NO_LEGAL_NAME : undefined)}
    />
  );
}

/**
 * An editable address, pre-filled from Salesforce where possible: its legal
 * entity from the Invoiced to Legal Name (D189), which the AM can change
 * (D192). Salesforce holds no tax ID field, so the tax ID is always typed in.
 */
export default function AddressFields({ name, disabled }: AddressFieldsProps): JSX.Element {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
        gap: 1.5,
      }}
    >
      {FIELDS.map((f) => (
        <AddressField key={f.key} name={name} field={f} disabled={disabled} />
      ))}
    </Box>
  );
}
