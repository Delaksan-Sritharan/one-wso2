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

import type { JSX } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, Button } from "@wso2/oxygen-ui";
import { useRewardsBasis } from "@features/rewards/api/rewardsBasis";
import { catalogMessageFor, isVersionConflict } from "../util/catalogForm";

interface CatalogSaveAlertProps {
  /** What the write failed with. */
  readonly error: unknown;
  /** Called, just after the tree is read again, for a stale version's Reload: the dialog closes and the edit goes. */
  readonly onReloaded: () => void;
}

/**
 * A refused catalog write, in the words of {@link catalogMessageFor}. When the item changed since it was read (409
 * `version_conflict`) it carries a Reload button, which reads the tree again and hands over to `onReloaded`:
 * the unsaved edit is dropped, not merged, since it was made on a version that is gone. The write has already
 * marked the tree stale, so this is the second read, and the way to a third when the first failed.
 */
export default function CatalogSaveAlert({ error, onReloaded }: CatalogSaveAlertProps): JSX.Element {
  const client = useQueryClient();
  const { key } = useRewardsBasis();
  const reload = () => {
    void client.invalidateQueries({ queryKey: key("admin", "catalog") });
    onReloaded();
  };
  return (
    <Alert
      severity="error"
      action={
        isVersionConflict(error) ? (
          <Button color="inherit" size="small" onClick={reload}>
            Reload
          </Button>
        ) : undefined
      }
    >
      {catalogMessageFor(error)}
    </Alert>
  );
}
