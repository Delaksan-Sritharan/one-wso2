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

import { useId, type JSX } from "react";
import { Box, Button, Card, CardContent, Chip, Typography } from "@wso2/oxygen-ui";
import { PlusIcon } from "@wso2/oxygen-ui-icons-react";
import CoinBadge from "@features/rewards/components/CoinBadge";
import { limitLabel } from "@features/rewards/util/catalogView";
import {
  addBlock,
  approverOptionLabel,
  type ActivityRow,
  type CatalogNode,
  type CategoryRow,
  type FormTarget,
  type SubcategoryRow,
} from "../util/catalogTree";
import CatalogItemMenu, { type CatalogMenuAction } from "./CatalogItemMenu";

interface CatalogTreeProps {
  /** What is on screen, in shelf order (see visibleCatalog). */
  readonly rows: readonly CategoryRow[];
  /** Called to open the form of an edit or an add. */
  readonly onForm: (target: FormTarget) => void;
  /** Called for a move, Retire, Restore or Delete that its menu offered. */
  readonly onAction: (action: CatalogMenuAction, node: CatalogNode) => void;
}

/** A retired row is greyed, and says so in a word as well: grey alone is no signal. */
const retiredColor = (node: CatalogNode): string => (node.active ? "text.primary" : "text.secondary");

function RetiredChip(): JSX.Element {
  return <Chip size="small" variant="outlined" label="Retired" />;
}

interface AddButtonProps {
  /** What it says: "Add sub-category". */
  readonly label: string;
  /** Names the row it adds to, as a button repeated down the page must. */
  readonly accessibleName: string;
  /** Why nothing can be added, or null. It shows beside the disabled button, which cannot show it on its own. */
  readonly reason: string | null;
  readonly onClick: () => void;
}

function AddButton({ label, accessibleName, reason, onClick }: AddButtonProps): JSX.Element {
  const reasonId = useId();
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
      <Button
        size="small"
        startIcon={<PlusIcon size={14} aria-hidden="true" />}
        aria-label={accessibleName}
        aria-describedby={reason ? reasonId : undefined}
        disabled={reason !== null}
        onClick={onClick}
      >
        {label}
      </Button>
      {reason ? (
        <Typography id={reasonId} variant="caption" color="text.secondary">
          {reason}
        </Typography>
      ) : null}
    </Box>
  );
}

/** One activity: its name and marks, what it pays, how often, who approves, and its menu. */
function ActivityLine({
  row,
  subcategory,
  onForm,
  onAction,
}: {
  readonly row: ActivityRow;
  readonly subcategory: SubcategoryRow["subcategory"];
  readonly onForm: CatalogTreeProps["onForm"];
  readonly onAction: CatalogTreeProps["onAction"];
}): JSX.Element {
  const { node, place, activity } = row;
  return (
    <Box
      component="li"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        py: 1,
        borderTop: 1,
        borderColor: "divider",
        color: retiredColor(node),
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
          <Typography component="span" variant="subtitle2" color="inherit">
            {activity.name}
          </Typography>
          {activity.hackathon ? <Chip size="small" variant="outlined" label="Hackathon" /> : null}
          {node.active ? null : <RetiredChip />}
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: 2, color: "text.secondary" }}>
          <Typography component="span" variant="caption" color="inherit">
            {limitLabel(activity)}
          </Typography>
          <Typography component="span" variant="caption" color="inherit">
            {approverOptionLabel(activity.approver)}
          </Typography>
        </Box>
      </Box>
      <CoinBadge coins={activity.coins} />
      <CatalogItemMenu
        node={node}
        place={place}
        onEdit={() =>
          onForm({ kind: "ACTIVITY", subcategory: { id: subcategory.id, name: subcategory.name }, item: activity })
        }
        onAction={(action) => onAction(action, node)}
      />
    </Box>
  );
}

/** One sub-category: its name and menu, the activities shown in it, and "Add activity". */
function SubcategoryBlock({
  row,
  onForm,
  onAction,
}: {
  readonly row: SubcategoryRow;
  readonly onForm: CatalogTreeProps["onForm"];
  readonly onAction: CatalogTreeProps["onAction"];
}): JSX.Element {
  const { node, place, subcategory, activities } = row;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: retiredColor(node) }}>
        <Typography component="h3" variant="subtitle1" color="inherit" sx={{ m: 0, flex: "0 1 auto" }}>
          {subcategory.name}
        </Typography>
        {node.active ? null : <RetiredChip />}
        <Box sx={{ ml: "auto" }}>
          <CatalogItemMenu
            node={node}
            place={place}
            onEdit={() => onForm({ kind: "SUBCATEGORY", item: subcategory })}
            onAction={(action) => onAction(action, node)}
          />
        </Box>
      </Box>
      {activities.length > 0 ? (
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
          {activities.map((activity) => (
            <ActivityLine
              key={activity.node.id}
              row={activity}
              subcategory={subcategory}
              onForm={onForm}
              onAction={onAction}
            />
          ))}
        </Box>
      ) : (
        <Typography variant="body2" color="text.secondary">
          No activities to show.
        </Typography>
      )}
      <AddButton
        label="Add activity"
        accessibleName={`Add activity to ${subcategory.name}`}
        reason={addBlock(node)}
        onClick={() => onForm({ kind: "ACTIVITY", subcategory: { id: subcategory.id, name: subcategory.name } })}
      />
    </Box>
  );
}

/**
 * The catalog as a tree of outlined cards: a card per category, with its sub-categories and their activities
 * inside. Every row has its menu; a retired row is greyed and chipped "Retired". Under a retired category or
 * sub-category "Add …" is disabled and says why.
 */
export default function CatalogTree({ rows, onForm, onAction }: CatalogTreeProps): JSX.Element {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {rows.map(({ node, place, category, subcategories }) => (
        <Card key={node.id} variant="outlined" sx={{ borderRadius: 1.5 }}>
          <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, color: retiredColor(node) }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
                  <Typography component="h2" variant="h6" color="inherit" sx={{ m: 0 }}>
                    {category.name}
                  </Typography>
                  {node.active ? null : <RetiredChip />}
                </Box>
                {category.caption ? (
                  <Typography variant="body2" color="text.secondary">
                    {category.caption}
                  </Typography>
                ) : null}
              </Box>
              <CatalogItemMenu
                node={node}
                place={place}
                onEdit={() => onForm({ kind: "CATEGORY", item: category })}
                onAction={(action) => onAction(action, node)}
              />
            </Box>
            {subcategories.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No sub-categories to show.
              </Typography>
            ) : null}
            {subcategories.map((subcategory) => (
              <SubcategoryBlock key={subcategory.node.id} row={subcategory} onForm={onForm} onAction={onAction} />
            ))}
            <AddButton
              label="Add sub-category"
              accessibleName={`Add sub-category to ${category.name}`}
              reason={addBlock(node)}
              onClick={() => onForm({ kind: "SUBCATEGORY", categoryId: category.id })}
            />
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
