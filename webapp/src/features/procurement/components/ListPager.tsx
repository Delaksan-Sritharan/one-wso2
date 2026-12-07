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

import { TablePagination } from "@wso2/oxygen-ui";

/** The numbers of rows a page can hold, which the person picks from. */
const PAGE_SIZES = [15, 25, 50];

/**
 * Previous and Next for a list that does not know its length: Next is on only while the list goes on.
 *
 * @param itemCount - How many rows the open page holds
 * @param hasMore - Whether the list goes on after the open page
 * @param busy - Whether another page is loading, which keeps the buttons off
 */
export default function ListPager({
  page,
  pageSize,
  itemCount,
  hasMore,
  busy = false,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageSize: number;
  itemCount: number;
  hasMore: boolean;
  busy?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  // The length is unknown, so the count is the least that keeps the open page in range and turns Next on or off.
  const count = hasMore ? (page + 1) * pageSize + 1 : page * pageSize + Math.max(itemCount, 1);
  const first = page * pageSize + 1;
  return (
    <TablePagination
      component="div"
      count={count}
      page={page}
      rowsPerPage={pageSize}
      rowsPerPageOptions={PAGE_SIZES}
      labelRowsPerPage="Rows per page"
      labelDisplayedRows={() => (itemCount === 0 ? "0–0" : `${first}–${first + itemCount - 1}`)}
      slotProps={{ actions: { previousButton: { disabled: busy || page === 0 }, nextButton: { disabled: busy || !hasMore } } }}
      onPageChange={(_, next) => onPageChange(next)}
      onRowsPerPageChange={(event) => onPageSizeChange(Number(event.target.value))}
    />
  );
}
