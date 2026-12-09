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

/** The instant a civil date ("2026-11-30") begins in this browser's time zone. */
function dayStart(civil: string): Date {
  const [year, month, day] = civil.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/**
 * A report's window as instants, from the start of the first day to the end of the last, both in the admin's own time
 * zone, so a day means the day they see. The backend keeps orders placed at or after `from` and before `to`.
 */
export function reportWindow(from: string, to: string): { readonly from: string; readonly to: string } {
  const end = dayStart(to);
  end.setDate(end.getDate() + 1);
  return { from: dayStart(from).toISOString(), to: end.toISOString() };
}

/** The first day of the month a civil date is in. */
export function monthStart(civil: string): string {
  return `${civil.slice(0, 8)}01`;
}
