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

/** The first hour of the day that is afternoon. */
const AFTERNOON_STARTS_AT_HOUR = 12;
/** The first hour of the day that is evening. */
const EVENING_STARTS_AT_HOUR = 17;

/**
 * The dashboard's greeting for a moment of the day, in the viewer's own time zone.
 *
 * @param now - The moment to greet at.
 * @param givenName - The viewer's given name; the greeting has no name when it is blank or missing.
 */
export function salesGreeting(now: Date, givenName?: string): string {
  const hour = now.getHours();
  const part = hour < AFTERNOON_STARTS_AT_HOUR ? "morning" : hour < EVENING_STARTS_AT_HOUR ? "afternoon" : "evening";
  const name = givenName?.trim();
  return name ? `Good ${part}, ${name}` : `Good ${part}`;
}

/** A date as the dashboard shows it under the greeting, for example "Monday, 7 December 2026". */
export function salesDashboardDate(now: Date): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    .format(now)
    .replace(",", "");
}
