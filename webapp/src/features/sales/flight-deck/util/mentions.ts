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


export interface PickedMention {
  name: string;
  email: string;
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The mentions still in the text: for each name, as many of the latest picks as the text has "@name" in it. Two people with the same
 * name are told apart by how many are left, so one removed from the text is not emailed, and two that remain both are.
 */
export function retainedMentions(text: string, picked: readonly PickedMention[]): PickedMention[] {
  const kept: PickedMention[] = [];
  for (const name of new Set(picked.map((m) => m.name))) {
    const found = (text.match(new RegExp(`@${escaped(name)}(?![A-Za-z])`, "g")) ?? []).length;
    if (found > 0) kept.push(...picked.filter((m) => m.name === name).slice(-found));
  }
  return kept;
}
