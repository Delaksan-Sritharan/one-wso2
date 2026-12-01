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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations

import type { RegionRule } from "../api/budgetApi";

const norm = (s: string | undefined): string => (s ?? "").trim().toLowerCase();

/** The first rule on region and sub region, then on region alone, then the first prefix rule (a region ending in *). Mirrors the backend so the form suggests what a trip would get. */
function match(rules: readonly RegionRule[], region: string, sub: string): { code: string } | undefined {
  if (!region) return undefined;
  const code = (r: RegionRule) => ({ code: r.lineCode ?? "" });
  if (sub) {
    const r = rules.find((x) => x.subRegion && norm(x.subRegion) === sub && norm(x.region) === region);
    if (r) return code(r);
  }
  const exact = rules.find((x) => !x.subRegion && norm(x.region) === region);
  if (exact) return code(exact);
  const prefixed = rules.find((x) => {
    const p = norm(x.region);
    return p.length > 1 && p.endsWith("*") && region.startsWith(p.slice(0, -1)) && (!x.subRegion || (sub !== "" && norm(x.subRegion) === sub));
  });
  return prefixed ? code(prefixed) : undefined;
}

/** The code of the Sales line of a funding region and sub region, "" when no rule gives one. */
export function regionLineCode(rules: readonly RegionRule[], region: string, subRegion: string): string {
  const r = norm(region);
  const s = norm(subRegion);
  // Sub region names are also region rows, so a match works whichever column holds the name.
  return match(rules, r, s)?.code ?? (s ? match(rules, s, "")?.code : undefined) ?? "";
}
