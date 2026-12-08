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

import { useState, type JSX } from "react";
import { Alert, Box, Button, FormControlLabel, Skeleton, Switch, Typography } from "@wso2/oxygen-ui";
import { PlusIcon } from "@wso2/oxygen-ui-icons-react";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { useDocumentTitle } from "@hooks/useDocumentTitle";
import { useUrlViewState } from "@hooks/useUrlViewState";
import { messageFor } from "@features/rewards/util/rewardsError";
import { useAdminCatalog } from "../api/useAdminCatalog";
import { useCatalogAction } from "../api/useCatalogMutations";
import ActivityFormDialog from "../components/ActivityFormDialog";
import CatalogConfirmDialog, { type CatalogConfirmAction } from "../components/CatalogConfirmDialog";
import CatalogGroupFormDialog from "../components/CatalogGroupFormDialog";
import type { CatalogMenuAction } from "../components/CatalogItemMenu";
import CatalogTabs from "../components/CatalogTabs";
import CatalogTree from "../components/CatalogTree";
import { catalogMessageFor } from "../util/catalogForm";
import { catalogViewCodec, visibleCatalog, type CatalogNode, type FormTarget } from "../util/catalogTree";

/** A retire, restore or delete waiting for the manager's answer. */
interface Asked {
  readonly action: CatalogConfirmAction;
  readonly node: CatalogNode;
}

/** The form of an add or an edit. Each branch passes its kind as a literal, which the group dialog's props need. */
function FormDialog({ target, onClose }: { readonly target: FormTarget; readonly onClose: () => void }): JSX.Element {
  switch (target.kind) {
    case "CATEGORY":
      return <CatalogGroupFormDialog kind="CATEGORY" item={target.item} onClose={onClose} />;
    case "SUBCATEGORY":
      return target.item ? (
        <CatalogGroupFormDialog kind="SUBCATEGORY" item={target.item} onClose={onClose} />
      ) : (
        <CatalogGroupFormDialog kind="SUBCATEGORY" categoryId={target.categoryId} onClose={onClose} />
      );
    case "ACTIVITY":
      return <ActivityFormDialog subcategory={target.subcategory} activity={target.item} onClose={onClose} />;
  }
}

/**
 * `/people-ops/rewards/catalog`: the tree of categories, sub-categories and activities, for Catalog Managers. Each
 * row has a menu: edit, move up or down, retire, restore, delete, and the item's history. Retired rows are listed
 * only under "Show retired" (`?retired=1`). A move runs at once and a refusal shows in an alert above the tree; a
 * retire, restore or delete asks first, in a dialog.
 */
export default function CatalogPage(): JSX.Element {
  useDocumentTitle("Catalog · Rewards");
  const catalog = useAdminCatalog();
  const { view, setView } = useUrlViewState(catalogViewCodec);
  const move = useCatalogAction();
  const [form, setForm] = useState<FormTarget | null>(null);
  const [asked, setAsked] = useState<Asked | null>(null);

  const openForm = (target: FormTarget) => {
    move.reset();
    setForm(target);
  };
  const act = (action: CatalogMenuAction, node: CatalogNode) => {
    if (action === "up" || action === "down") {
      move.mutate({ kind: node.kind, id: node.id, action });
      return;
    }
    move.reset();
    setAsked({ action, node });
  };

  const data = catalog.data;
  let body: JSX.Element;
  if (catalog.isPending) {
    body = <Loading />;
  } else if (!data) {
    body = (
      <ErrorNotice onRetry={() => void catalog.refetch()} retrying={catalog.isFetching}>
        Couldn&apos;t load the catalog. {messageFor(catalog.error)}
      </ErrorNotice>
    );
  } else {
    const rows = visibleCatalog(data.categories, view.showRetired);
    body = (
      <>
        {catalog.isError ? (
          <ErrorNotice onRetry={() => void catalog.refetch()} retrying={catalog.isFetching}>
            Couldn&apos;t refresh the catalog. {messageFor(catalog.error)}
          </ErrorNotice>
        ) : null}
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
          <FormControlLabel
            control={
              <Switch
                checked={view.showRetired}
                onChange={(e) => setView({ showRetired: e.target.checked })}
                slotProps={{ input: { role: "switch" } }}
              />
            }
            label="Show retired"
          />
          <Button
            variant="contained"
            startIcon={<PlusIcon size={16} aria-hidden="true" />}
            onClick={() => openForm({ kind: "CATEGORY" })}
          >
            New category
          </Button>
        </Box>
        {move.isError ? (
          <Alert severity="error" onClose={() => move.reset()}>
            {catalogMessageFor(move.error)}
          </Alert>
        ) : null}
        {data.categories.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
            There are no categories yet.
          </Typography>
        ) : rows.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
            Every category is retired. Turn on Show retired to see them.
          </Typography>
        ) : (
          <CatalogTree rows={rows} onForm={openForm} onAction={act} />
        )}
      </>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
      <Box>
        <Typography variant="overline" color="text.secondary" component="p" sx={{ lineHeight: 1.5, m: 0 }}>
          Rewards
        </Typography>
        <Typography component="h1" variant="h5" sx={{ mb: 0.5, mt: 0 }}>
          Catalog
        </Typography>
      </Box>
      <CatalogTabs current="activities" />
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: "64ch", m: 0 }}>
        Changes are live: employees see them within 5 minutes. Claims already sent keep the coins and names they were
        sent with.
      </Typography>
      {body}
      {form ? <FormDialog target={form} onClose={() => setForm(null)} /> : null}
      {asked ? <CatalogConfirmDialog action={asked.action} node={asked.node} onClose={() => setAsked(null)} /> : null}
    </Box>
  );
}

/** Placeholders shaped like a few categories. */
function Loading(): JSX.Element {
  return (
    <Box
      role="status"
      aria-busy="true"
      aria-label="Loading the catalog"
      sx={{ display: "flex", flexDirection: "column", gap: 2 }}
    >
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} variant="rounded" height={96} />
      ))}
    </Box>
  );
}
