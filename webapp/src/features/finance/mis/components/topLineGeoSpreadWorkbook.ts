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


import { MIS_NUMBER_FORMATS, misSheetName, type MisWorkbookSpec } from "../export/misWorkbook";
import type { MisPdfHeading } from "../export/misPdf";
import { MIS_SCALES } from "../util/misViewVocabulary";
import { SALES_MODEL_COLUMNS, type GeoSpreadSummary } from "./topLineGeoSpread";

// What Customer Geo Spread writes to CSV, Excel and PDF: one sheet per period that
// loaded, a row per sales model and a Global row. Numbers stay numbers.

export function geoSpreadWorkbook(input: {
  periods: readonly { label: string; summary: GeoSpreadSummary | undefined }[];
  region: string;
  /** What the totals cover: "Global", or the sales region the cut is narrowed to. */
  scope: string;
}): MisWorkbookSpec {
  const sheets = input.periods.flatMap(({ label, summary }) => {
    if (!summary) return [];
    return [
      {
        name: misSheetName(label),
        columns: [{ width: 32 }, { width: 12 }, { width: 16 }, { width: 18 }],
        rows: [
          { cells: [{ value: `${label}, ${input.region}: countries by the sales channels they earn ARR through, in USD.` }] },
          { cells: [] },
          { bold: true, cells: ["Sales model", "Countries", "ARR", `% of ${input.scope} ARR`].map((value) => ({ value })) },
          ...SALES_MODEL_COLUMNS.map(({ key, label: model }) => ({
            cells: [
              { value: model },
              { value: summary.byModel[key].countries, numFmt: MIS_NUMBER_FORMATS.COUNT },
              { value: summary.byModel[key].arr, numFmt: MIS_NUMBER_FORMATS.CURRENCY },
              { value: summary.byModel[key].share / 100, numFmt: MIS_NUMBER_FORMATS.PERCENTAGE },
            ],
          })),
          {
            bold: true,
            cells: [
              { value: input.scope },
              { value: summary.total.countries, numFmt: MIS_NUMBER_FORMATS.COUNT },
              { value: summary.total.arr, numFmt: MIS_NUMBER_FORMATS.CURRENCY },
              { value: summary.total.arr > 0 ? 1 : 0, numFmt: MIS_NUMBER_FORMATS.PERCENTAGE },
            ],
          },
        ],
      },
    ];
  });
  return { sheets };
}

export function geoSpreadExportHeading(input: {
  periods: readonly { label: string }[];
  region: string;
}): Pick<MisPdfHeading, "title" | "lines" | "scale"> {
  return {
    title: "Customer Geo Spread",
    lines: [
      "Countries by the sales channels they earn ARR through",
      `Periods: ${input.periods.map((period) => period.label).join(", ")}`,
      `Sales Region: ${input.region}`,
    ],
    scale: MIS_SCALES.UNITS,
  };
}
