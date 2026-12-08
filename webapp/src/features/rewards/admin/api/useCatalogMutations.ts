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

import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { HttpError, authedDelete, authedPost, authedPut } from "@api/http";
import { rewardsServiceUrls, type RewardsCatalogSegment } from "@config/apiConfig";
import { useRewardsBasis } from "@features/rewards/api/rewardsBasis";
import type {
  RewardsActivityInput,
  RewardsAdminActivity,
  RewardsAdminCategory,
  RewardsAdminSubcategory,
  RewardsCatalogKind,
  RewardsCategoryInput,
  RewardsSubcategoryInput,
} from "@features/rewards/api/rewardsTypes";

/** The path segment of each kind of item in the backend's admin routes. */
export const CATALOG_SEGMENT: Readonly<Record<RewardsCatalogKind, RewardsCatalogSegment>> = {
  CATEGORY: "categories",
  SUBCATEGORY: "subcategories",
  ACTIVITY: "activities",
};

/**
 * Whether a refused write means the tree is not what the manager was shown: any 409 (the version moved on, or the
 * item's place in the tree did: a child, a retired parent, a claim that used it) or a 404 (it was deleted). Any
 * other refusal, a 400 for a field included, leaves the catalog as it was.
 */
function isStaleWrite(err: unknown): boolean {
  return err instanceof HttpError && (err.status === 404 || err.status === 409);
}

/**
 * The shape of every catalog write: send it with the access token, never retry it, and read the catalog again
 * when it succeeded or was refused as stale.
 *
 * It is never retried by itself: the manager decides again, on what they now see. It is never paused for a lost
 * connection either, as a paused delete would go out on reconnect after the manager had moved on: offline, it
 * fails like any lost request.
 *
 * The tree, the history and M1's catalog (the claim form's) are marked stale, so what the write changed is read
 * again wherever it is shown, and the mutation settles once they have been, so a page never shows the old tree
 * beside the answer. Nothing else is touched. The answer to a write holds no children, so it seeds nothing.
 * Refetching does not fail the write: a read that fails shows on the page that asked for it.
 */
function useCatalogWrite<D, V>(send: (vars: V, token: string) => Promise<D>): UseMutationResult<D, Error, V> {
  const { getToken, key } = useRewardsBasis();
  const client = useQueryClient();
  const refresh = async (): Promise<void> => {
    await Promise.all([
      client.invalidateQueries({ queryKey: key("admin", "catalog") }),
      client.invalidateQueries({ queryKey: key("admin", "catalog-audit") }),
      client.invalidateQueries({ queryKey: key("catalog") }),
    ]);
  };
  return useMutation<D, Error, V>({
    networkMode: "always",
    retry: false,
    mutationFn: async (vars) => send(vars, await getToken()),
    onSuccess: refresh,
    onError: (err) => (isStaleWrite(err) ? refresh() : undefined),
  });
}

/** Add a category (no `id`), or replace one's fields (the `id` and the `version` the manager read). */
export interface SaveCategory {
  readonly id?: string;
  readonly version?: number;
  readonly input: RewardsCategoryInput;
}

/**
 * Add a category at the end of the shelf (POST /admin/categories), or replace the name and caption of one (PUT
 * /admin/categories/{id}, which names the version the manager read: another write since is 409
 * `version_conflict`). The answer is the category, with no children; the tree is read again.
 */
export function useSaveCategory(): UseMutationResult<RewardsAdminCategory | null, Error, SaveCategory> {
  return useCatalogWrite<RewardsAdminCategory | null, SaveCategory>(({ id, version, input }, token) =>
    id === undefined
      ? authedPost<RewardsAdminCategory>(rewardsServiceUrls.adminCategories, token, input)
      : authedPut<RewardsAdminCategory>(rewardsServiceUrls.adminCatalogItem("categories", id), token, {
          version,
          ...input,
        }),
  );
}

/** Add a sub-category under `categoryId` (no `id`), or replace one's name. A sub-category never changes parent. */
export interface SaveSubcategory {
  readonly id?: string;
  readonly categoryId?: string;
  readonly version?: number;
  readonly input: RewardsSubcategoryInput;
}

/**
 * Add a sub-category at the end of its category (POST /admin/subcategories, naming the category), or replace the
 * name of one (PUT /admin/subcategories/{id}, with the version the manager read). The answer is the sub-category,
 * with no children.
 */
export function useSaveSubcategory(): UseMutationResult<RewardsAdminSubcategory | null, Error, SaveSubcategory> {
  return useCatalogWrite<RewardsAdminSubcategory | null, SaveSubcategory>(
    ({ id, categoryId, version, input }, token) =>
      id === undefined
        ? authedPost<RewardsAdminSubcategory>(rewardsServiceUrls.adminSubcategories, token, { categoryId, ...input })
        : authedPut<RewardsAdminSubcategory>(rewardsServiceUrls.adminCatalogItem("subcategories", id), token, {
            version,
            ...input,
          }),
  );
}

/** Add an activity under `subcategoryId` (no `id`), or replace every field of one. An activity never changes parent. */
export interface SaveActivity {
  readonly id?: string;
  readonly subcategoryId?: string;
  readonly version?: number;
  readonly input: RewardsActivityInput;
}

/**
 * Add an activity at the end of its sub-category (POST /admin/activities, naming the sub-category), or replace
 * every field of one (PUT /admin/activities/{id}, with the version the manager read). Both always send every field
 * of the input: the backend refuses a body that leaves one out, and an edit has no partial update. The answer is
 * the activity as it is now.
 */
export function useSaveActivity(): UseMutationResult<RewardsAdminActivity | null, Error, SaveActivity> {
  return useCatalogWrite<RewardsAdminActivity | null, SaveActivity>(
    ({ id, subcategoryId, version, input }, token) =>
      id === undefined
        ? authedPost<RewardsAdminActivity>(rewardsServiceUrls.adminActivities, token, { subcategoryId, ...input })
        : authedPut<RewardsAdminActivity>(rewardsServiceUrls.adminCatalogItem("activities", id), token, {
            version,
            ...input,
          }),
  );
}

/**
 * One action on an existing item. A move names no version: it changes the item's place, which an edit does not
 * carry, so it never meets `version_conflict`. Retiring, restoring and deleting name the version the manager read.
 */
export type CatalogAction =
  | { readonly kind: RewardsCatalogKind; readonly id: string; readonly action: "up" | "down" }
  | {
      readonly kind: RewardsCatalogKind;
      readonly id: string;
      readonly version: number;
      readonly action: "retire" | "restore" | "delete";
    };

/**
 * Move an item up or down among its siblings (POST …/move with the direction), take it off the claim form (POST
 * …/retirement), put it back (POST …/restoration), or remove it for good (DELETE, the version in the query as a
 * DELETE has no body). Every one answers 204.
 */
export function useCatalogAction(): UseMutationResult<void, Error, CatalogAction> {
  return useCatalogWrite<void, CatalogAction>(async (a, token) => {
    const segment = CATALOG_SEGMENT[a.kind];
    switch (a.action) {
      case "up":
      case "down":
        await authedPost<unknown>(rewardsServiceUrls.adminCatalogMove(segment, a.id), token, { direction: a.action });
        return;
      case "retire":
        await authedPost<unknown>(rewardsServiceUrls.adminCatalogRetirement(segment, a.id), token, {
          version: a.version,
        });
        return;
      case "restore":
        await authedPost<unknown>(rewardsServiceUrls.adminCatalogRestoration(segment, a.id), token, {
          version: a.version,
        });
        return;
      case "delete":
        await authedDelete(`${rewardsServiceUrls.adminCatalogItem(segment, a.id)}?version=${a.version}`, token);
        return;
    }
  });
}
