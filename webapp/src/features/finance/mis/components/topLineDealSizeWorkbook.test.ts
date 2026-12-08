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


import { describe, expect, it } from "vitest";
import { rowsAfterCaption } from "../export/misCsv";
import { MIS_NUMBER_FORMATS } from "../export/misWorkbook";
import { MEASURE_FIELD, summarizeDealSize } from "./topLineDealSize";
import { dealSizeTableModel } from "./topLineDealSizeTable";
import { dealSizeExportHeading, dealSizeWorkbook } from "./topLineDealSizeWorkbook";

const summary = summarizeDealSize(
  [{ id: "a", arrGrandTotal: 60_000, employeeCount: "11-50" }, { id: "b", arrGrandTotal: 20_000, employeeCount: "10001+" }],
  [],
  { category: "Exit", measureField: MEASURE_FIELD.ALL_BU },
);
const table = dealSizeTableModel(summary);
const workbook = dealSizeWorkbook({
  periods: [{ label: "2026 Q3", table }, { label: "2025 FY", table: undefined }, { label: "2024 FY", table }],
  category: "Exit",
});

describe("dealSizeWorkbook", () => {
  it("writes a sheet per period that loaded, and none for one that did not", () => {
    expect(workbook.sheets.map((sheet) => sheet.name)).toEqual(["2026 Q3", "2024 FY"]);
  });

  const body = rowsAfterCaption(workbook.sheets[0].rows);
  const find = (label: string, nth = 0) => body.filter((row) => row.cells[0].value === label)[nth];

  it("opens with a caption and a blank row, then the employee buckets and Total", () => {
    expect(workbook.sheets[0].rows[1].cells.length).toBe(0);
    expect(body[0].cells.map((c) => c.value)).toEqual([
      "Customer size by no. employees", "Unknown", "11-50", "51-200", "201-500", "501-1000", "1001-5000", "5001-10000", "10001+", "Total",
    ]);
  });

  it("keeps dollars as numbers in a currency format and counts as counts", () => {
    expect(find("ARR: >$50k <$100K")?.cells[2]).toEqual({ value: 60_000, numFmt: MIS_NUMBER_FORMATS.CURRENCY });
    expect(find("ARR: >$50k <$100K", 1)?.cells[2]).toEqual({ value: 1, numFmt: MIS_NUMBER_FORMATS.COUNT });
  });

  it("writes shares as fractions and bolds each Total", () => {
    expect(find("%")?.cells[8]).toEqual({ value: 0.25, numFmt: MIS_NUMBER_FORMATS.PERCENTAGE });
    expect(find("Total")?.bold).toBe(true);
  });
});

describe("dealSizeExportHeading", () => {
  it("names the category, the periods and the filters", () => {
    const heading = dealSizeExportHeading({ periods: [{ label: "2026 Q3" }, { label: "2025 FY" }], category: "New", filters: ["Region: Global"] });
    expect(heading.title).toBe("Deal Size VS Customer Size");
    expect(heading.lines.join("\n")).toContain("2026 Q3, 2025 FY");
  });
});
