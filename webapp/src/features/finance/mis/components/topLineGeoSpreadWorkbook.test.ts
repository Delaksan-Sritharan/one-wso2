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
import { summarizeGeoSpread } from "./topLineGeoSpread";
import { geoSpreadExportHeading, geoSpreadWorkbook } from "./topLineGeoSpreadWorkbook";

const summary = summarizeGeoSpread([
  { billingCountry: "Japan", partnerType: "Direct", arrGrandTotal: 250 },
  { billingCountry: "Brazil", partnerType: "Channel", arrGrandTotal: 250 },
  { billingCountry: "Germany", partnerType: "Direct", arrGrandTotal: 300 },
  { billingCountry: "Germany", partnerType: "Channel", arrGrandTotal: 200 },
]);
const workbook = geoSpreadWorkbook({
  periods: [{ label: "2026 Q3", summary }, { label: "2025 FY", summary: undefined }],
  region: "All Regions",
  scope: "Global",
});

describe("geoSpreadWorkbook", () => {
  it("writes a sheet for a period that loaded and none for one that did not", () => {
    expect(workbook.sheets.map((sheet) => sheet.name)).toEqual(["2026 Q3"]);
  });

  const body = rowsAfterCaption(workbook.sheets[0].rows);

  it("heads the columns and gives a row per sales model, in the sheet's order", () => {
    expect(body[0].cells.map((c) => c.value)).toEqual(["Sales model", "Countries", "ARR", "% of Global ARR"]);
    expect(body.slice(1, 4).map((row) => row.cells[0].value)).toEqual([
      "100% Direct sales", "Direct Sales + Partner sales", "100% Partner sales",
    ]);
  });

  it("keeps dollars and counts as numbers and shares as fractions", () => {
    expect(body[3].cells.slice(1)).toEqual([
      { value: 1, numFmt: MIS_NUMBER_FORMATS.COUNT },
      { value: 250, numFmt: MIS_NUMBER_FORMATS.CURRENCY },
      { value: 0.25, numFmt: MIS_NUMBER_FORMATS.PERCENTAGE },
    ]);
  });

  it("ends with a bold Global row", () => {
    expect(body.at(-1)?.bold).toBe(true);
    expect(body.at(-1)?.cells.map((c) => c.value)).toEqual(["Global", 3, 1000, 1]);
  });
});

describe("geoSpreadExportHeading", () => {
  it("names the periods and the region", () => {
    const heading = geoSpreadExportHeading({ periods: [{ label: "2026 Q3" }, { label: "2025 FY" }], region: "EMEA" });
    expect(heading.lines.join("\n")).toContain("2026 Q3, 2025 FY");
    expect(heading.lines.join("\n")).toContain("Sales Region: EMEA");
  });

  it("names the region, not Global, on the total row and share column of a region cut", () => {
    const apac = rowsAfterCaption(
      geoSpreadWorkbook({ periods: [{ label: "2026 Q3", summary }], region: "APAC", scope: "APAC" }).sheets[0].rows,
    );
    expect(apac[0].cells.at(-1)?.value).toBe("% of APAC ARR");
    expect(apac.at(-1)?.cells[0].value).toBe("APAC");
  });
});
