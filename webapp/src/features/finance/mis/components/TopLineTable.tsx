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

import type { ReactNode } from "react";
import { Box, ListingTable } from "@wso2/oxygen-ui";

// The scrolling shell every Top Line table sits in. A table wider than the space
// it gets scrolls sideways inside the shell, and a long one scrolls down inside
// it with its header pinned. The first column is pinned too, so a row can still
// be named at the far end of a wide table.
//
// Ported from the MIS app's `TopLineTable` onto Oxygen's `ListingTable`, as the
// ARR Dashboard's tables are (ADR 0003).

const MAX_BODY_HEIGHT = 560;

/** Pins a cell to the left edge. Use on the first cell of every row, with its z-index above the body. */
export const stickyFirstColumnSx = {
  position: "sticky",
  left: 0,
  zIndex: 1,
  backgroundColor: "background.paper",
} as const;

/** The narrowest a table can be before its figures are cut short: the label column plus room for each data column. */
export const tableMinWidth = (columnCount: number, columnWidth = 116, labelWidth = 240): number =>
  labelWidth + columnCount * columnWidth;

export default function TopLineTable({
  label,
  minWidth,
  children,
}: {
  /** Names the scroll region and the table for assistive technology. */
  label: string;
  minWidth: number;
  children: ReactNode;
}) {
  return (
    // Focusable so a keyboard user can scroll a region that has no focusable
    // content of its own while its rows are plain text.
    <Box
      role="region"
      aria-label={label}
      tabIndex={0}
      sx={{ overflow: "auto", maxHeight: MAX_BODY_HEIGHT, position: "relative" }}
    >
      <ListingTable
        density="compact"
        stickyHeader
        aria-label={label}
        style={{ minWidth }}
        sx={{ borderCollapse: "separate", borderSpacing: 0 }}
      >
        {children}
      </ListingTable>
    </Box>
  );
}
