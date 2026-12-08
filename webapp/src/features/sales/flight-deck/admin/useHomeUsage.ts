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


import { useQuery } from "@tanstack/react-query";
import { authedGet } from "@api/http";
import { httpRetry } from "@api/errors";
import { flightDeckServiceUrls } from "@config/apiConfig";
import { ROOT } from "../api/flightDeckClient";
import { useFlightDeckBasis } from "../api/useFlightDeckHome";

/** How long the check may take. It is a few quick lookups, so this is far more than it needs; the dialog is held until it ends, and a failed or timed-out try is read once more, so at most about twice this passes before the warning lets the admin go on. */
export const HOME_USAGE_TIMEOUT_MS = 10_000;

export type UsageTarget = { kind: "routeId" | "sectionId" | "contentId"; id: number };

/** What Home shows from a page, section or content, asked fresh each time a delete dialog opens. Off while `target` is null. `isPending` is true only while the check is really running. */
export function useHomeUsage(target: UsageTarget | null) {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  const query = useQuery<string[]>({
    queryKey: [ROOT, userSub, "home-usage", target?.kind, target?.id],
    enabled: ready && target !== null,
    staleTime: 0,
    gcTime: 0,
    retry: httpRetry,
    queryFn: async () => {
      const answer = await authedGet<{ items?: unknown }>(flightDeckServiceUrls.homeUsage((target as UsageTarget).kind, (target as UsageTarget).id), await getAccessToken(), undefined, { timeoutMs: HOME_USAGE_TIMEOUT_MS });
      return Array.isArray(answer?.items) ? answer.items.filter((x): x is string => typeof x === "string") : [];
    },
  });
  // A query that is switched off is also "pending", but nothing is being checked, so it must not hold the Delete button.
  return { ...query, isPending: query.isPending && query.fetchStatus !== "idle" };
}
