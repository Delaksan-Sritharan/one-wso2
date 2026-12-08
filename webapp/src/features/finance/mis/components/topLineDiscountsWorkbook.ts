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


import { MIS_NUMBER_FORMATS, misSheetName, type MisWorkbookRow, type MisWorkbookSpec } from "../export/misWorkbook";
import type { MisPdfHeading } from "../export/misPdf";
import { MIS_SCALES } from "../util/misViewVocabulary";
import type { DiscountPeriod } from "./topLineDiscounts";
import type { DiscountRow, DiscountsTableModel } from "./topLineDiscountsTable";

// What Discounts Provided writes to CSV, Excel and PDF. Every section is written in
// full, Software and Cloud included, whether or not the screen has them unfolded: a
// file is not the place for a fold. Numbers stay numbers.

const numFmtFor = (row: DiscountRow, columnKind: "period" | "yoy"): string =>
  columnKind === "yoy" || row.key === "percent" ? MIS_NUMBER_FORMATS.PERCENTAGE : MIS_NUMBER_FORMATS.CURRENCY;

export function discountsWorkbook(input: {
  /** The model with every group unfolded. */
  columns: DiscountsTableModel["columns"];
  blocks: DiscountsTableModel["blocks"];
  filters: readonly string[];
}): MisWorkbookSpec {
  const { columns, blocks, filters } = input;
  const rows: MisWorkbookRow[] = [
    { cells: [{ value: `Bookings and discount in USD, by segment. ${filters.join(" · ")}` }] },
    { cells: [] },
    { bold: true, cells: [{ value: "Segment" }, ...columns.map((column) => ({ value: column.label }))] },
    ...blocks.flatMap((block): MisWorkbookRow[] => [
      { bold: true, cells: [{ value: block.label }] },
      ...block.rows.map((row) => ({
        cells: [
          { value: block.nested ? `  ${row.label}` : row.label },
          ...row.cells.map((cell, index) => ({ value: cell.value, numFmt: numFmtFor(row, columns[index].kind) })),
        ],
      })),
    ]),
  ];
  return {
    sheets: [{ name: misSheetName("Discounts Provided"), columns: [{ width: 28 }, ...columns.map(() => ({ width: 14 }))], rows }],
  };
}

export function discountsExportHeading(input: {
  periods: readonly DiscountPeriod[];
  filters: readonly string[];
}): Pick<MisPdfHeading, "title" | "lines" | "scale"> {
  return {
    title: "Discounts Provided",
    lines: [
      "Bookings and discount in USD '000, by segment",
      `Periods: ${input.periods.map((period) => period.label).join(", ")}`,
      input.filters.join(" · "),
    ],
    scale: MIS_SCALES.THOUSANDS,
  };
}
