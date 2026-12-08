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

/**
 * Keeps the rows of the page that was open while another page of the same list loads, and keeps none when the list
 * itself changed, so rows of one filter are never shown for another. Page and page size are the last two parts of a
 * list's key.
 *
 * @param key - The key of the list being asked for
 */
export const keepSameList =
  <T>(key: readonly unknown[]) =>
  (previous: T | undefined, previousQuery?: { queryKey: readonly unknown[] }): T | undefined =>
    previousQuery && JSON.stringify(previousQuery.queryKey.slice(0, -2)) === JSON.stringify(key.slice(0, -2))
      ? previous
      : undefined;
