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

import type {
  ControlScope,
  ControlType,
  RequirementType,
} from "@features/security/grc/modules/audit/types/audit";

/** One CSV row, validated and normalised. Draft-only state (ids, push-back flags) is added by the page. */
export interface ParsedCsvControl {
  controlNumber: string;
  description: string;
  requirementType: RequirementType;
  controlType: ControlType;
  scope: ControlScope;
  evidenceRequirement: string;
  dueDate: string;
  /** Non-null for OE rows. */
  population: { description: string; dueDate: string; comments: string } | null;
}

// Required CSV columns. Optional: requirement_type, control_type, scope, due_date.
// A blank due_date / population_due_date is left "" here and defaulted to the
// audit period end by the import handler (which has that date in scope).
// Columns for auditor_poc, process_owner, team are not supported via CSV
// because they require database IDs — set them manually after upload.
const CSV_REQUIRED_COLS = ["control_number", "description", "evidence_requirement"];

/**
 * RFC 4180 tokenizer: handles quoted fields containing commas, newlines and
 * escaped quotes (""), CRLF/LF line endings and a leading UTF-8 BOM.
 * Fully blank records are dropped; `rowNumbers[i]` is the 1-based spreadsheet
 * row of `rows[i]`, so errors still point at the right row after blanks.
 */
export function tokenizeCSV(input: string): {
  rows: string[][];
  rowNumbers: number[];
  unclosedQuoteRow: number | null;
} {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  const rowNumbers: number[] = [];
  let recordNo = 1;
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  let quoteOpenedAtRow = 0;
  const endCell = () => { row.push(cell); cell = ""; };
  const endRow = () => {
    endCell();
    if (row.some((c) => c.trim() !== "")) { rows.push(row); rowNumbers.push(recordNo); }
    row = [];
    recordNo++;
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') { inQuotes = true; quoteOpenedAtRow = recordNo; }
    else if (ch === ",") endCell();
    else if (ch === "\n") endRow();
    else if (ch === "\r") { if (text[i + 1] === "\n") i++; endRow(); }
    else cell += ch;
  }
  // A quote still open at EOF would swallow every following record into one cell.
  if (inQuotes) return { rows, rowNumbers, unclosedQuoteRow: quoteOpenedAtRow };
  if (cell !== "" || row.length > 0) endRow();
  return { rows, rowNumbers, unclosedQuoteRow: null };
}

// "requirement_type (DESIGN/OE)" -> "requirement_type"; "Control Number" -> "control_number";
// "control_type," -> "control_type"
export function normalizeHeader(h: string): string {
  return h
    .replace(/\([^)]*\)/g, "")
    .toLowerCase()
    // Drop stray punctuation first ("control_type,", "Control Type (..).") so it
    // cannot leave a dangling separator behind.
    .replace(/[^a-z0-9_\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "_")
}

// Accept "Design", "NON-CONFIG", "non config", etc.
const normalizeEnum = (v: string) => v.trim().toUpperCase().replace(/[\s-]+/g, "_");

export function parseControlCsv(text: string): ParsedCsvControl[] | string {
  const { rows: records, rowNumbers, unclosedQuoteRow } = tokenizeCSV(text);
  if (unclosedQuoteRow !== null)
    return `Row ${unclosedQuoteRow}: a quoted cell is never closed. Add the missing closing quote and upload again.`;
  if (records.length < 2) return "CSV must have a header row and at least one data row.";
  const headers = records[0].map(normalizeHeader);
  const missing = CSV_REQUIRED_COLS.filter((c) => !headers.includes(c));
  if (missing.length > 0) return `Missing required columns: ${missing.join(", ")}`;

  const idx = (name: string) => headers.indexOf(name);
  const has = (name: string) => idx(name) >= 0;
  const validReq = (v: string): v is RequirementType => v === "DESIGN" || v === "OE";
  const validCtl = (v: string): v is ControlType => v === "CONFIG" || v === "NON_CONFIG";

  const rows: ParsedCsvControl[] = [];
  for (let i = 1; i < records.length; i++) {
    const cells = records[i].map((c) => c.trim());
    const cell = (name: string) => (has(name) ? (cells[idx(name)] ?? "") : "");

    const controlNumber = cell("control_number");
    const description = cell("description");
    if (!controlNumber || !description) continue;

    // A blank cell falls back to the default, same as an omitted column.
    const rawReq = normalizeEnum(cell("requirement_type")) || "DESIGN";
    const rawCtl = normalizeEnum(cell("control_type")) || "NON_CONFIG";
    // Scope is COMMON or PRODUCT_SPECIFIC; a product name (e.g. "Asgardeo")
    // means the control is specific to that product.
    const scopeCell = normalizeEnum(cell("scope"));
    const scope: ControlScope = scopeCell === "" || scopeCell === "COMMON" ? "COMMON" : "PRODUCT_SPECIFIC";

    if (!validReq(rawReq))
      return `Row ${rowNumbers[i]}: requirement_type must be DESIGN or OE, got "${cell("requirement_type")}"`;
    if (!validCtl(rawCtl))
      return `Row ${rowNumbers[i]}: control_type must be CONFIG or NON_CONFIG, got "${cell("control_type")}"`;

    rows.push({
      controlNumber,
      description,
      requirementType: rawReq,
      controlType: rawCtl,
      scope,
      evidenceRequirement: cell("evidence_requirement"),
      dueDate: cell("due_date"),
      population:
        rawReq === "OE"
          ? {
              description: cell("population_description"),
              dueDate: cell("population_due_date"),
              comments: cell("population_comments"),
            }
          : null,
    });
  }
  if (rows.length === 0) return "No valid rows found in CSV.";
  return rows;
}
