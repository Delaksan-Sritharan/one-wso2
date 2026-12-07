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

import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Card,
  Chip,
  Stack,
  TreeView,
  Typography,
} from "@wso2/oxygen-ui";
import { ChevronDownIcon, ChevronRightIcon } from "@wso2/oxygen-ui-icons-react";
import { groupSpecialRatingAllocations } from "../util/parSpecialRatingAllocation";
import type { ParSpecialRatingAllocation } from "../api/types";

// The lead's quotas, one row each: its name, how many teams share it, their head count and its Top 5% and Top 20%
// allocation, opening to a tree of the groups PAR admins put in it, by business unit, department, team and sub-team.
// The first is open. PAR admins' view, with search, is ParAllocationGroupsList.
export default function ParLeadQuotaGroups({ rows }: { rows: ParSpecialRatingAllocation[] }) {
  const groups = groupSpecialRatingAllocations(rows, "");
  // 1 and 0 is a small team's single slot, for either Top 5% or Top 20%.
  const oneSlot = (group: (typeof groups)[number]) => group.top5Quota === 1 && group.top20Quota === 0;

  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
        Each quota is shared by the teams listed under it.
      </Typography>
      <Card variant="outlined">
        {groups.map((group, index) => {
          const tree = quotaTree(group.departments);
          const summary = quotaSummary(tree.teamCount, tree.headCount);
          return (
            <Accordion key={group.quotaId} elevation={0} square disableGutters defaultExpanded={index === 0}>
              <AccordionSummary expandIcon={<ChevronDownIcon size={18} />}>
                <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1, width: "100%", pr: 1 }}>
                  {/* On a phone the chips move under the name instead of squeezing it. */}
                  <Box sx={{ flex: "1 1 160px", minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600, textTransform: "capitalize", wordBreak: "break-word" }}>
                      {group.quotaName}
                    </Typography>
                    {summary && (
                      <Typography variant="body2" color="text.secondary">
                        {summary}
                      </Typography>
                    )}
                  </Box>
                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                    {oneSlot(group) ? (
                      <QuotaChip label="Top 5% or 20% · 1" />
                    ) : (
                      <>
                        <QuotaChip label={`Top 5% · ${group.top5Quota}`} />
                        <QuotaChip label={`Top 20% · ${group.top20Quota}`} />
                      </>
                    )}
                  </Box>
                </Box>
              </AccordionSummary>
              <AccordionDetails sx={{ pt: 0 }}>
                <Box
                  sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", columnGap: 1.5, mb: 0.5 }}
                >
                  <Typography variant="caption" color="text.secondary">
                    Business unit › Department › Team › Sub-team
                  </Typography>
                  {tree.headCount !== undefined && (
                    <Typography variant="caption" color="text.secondary" sx={{ ml: "auto" }}>
                      Head count
                    </Typography>
                  )}
                </Box>
                <TreeView.SimpleTreeView
                  aria-label={`Teams sharing ${group.quotaName}`}
                  defaultExpandedItems={tree.branchIds}
                  disableSelection
                  itemChildrenIndentation={0}
                  slots={{ expandIcon: ExpandIcon, collapseIcon: CollapseIcon }}
                  sx={TREE_SX}
                >
                  {tree.nodes.map((node) => (
                    <QuotaTreeItem key={node.id} node={node} />
                  ))}
                </TreeView.SimpleTreeView>
              </AccordionDetails>
            </Accordion>
          );
        })}
      </Card>
      {groups.some(oneSlot) && (
        <Typography variant="body2" color="text.secondary">
          A small team has one slot: one person can be placed in Top 5% or Top 20%, not one in each.
        </Typography>
      )}
    </Stack>
  );
}

interface QuotaTreeNode {
  id: string;
  label: string;
  // "No team" or "No sub-team": people without one in HR.
  empty: boolean;
  headCount?: number;
  children: QuotaTreeNode[];
}

// A quota's groups as a business unit > department > team > sub-team tree, each group ending a branch. A team that
// is a group itself and also has sub-team groups gets a "No sub-team" branch for its own people. Teams are the
// business unit / department / team branches: sub-teams don't add to the count and "No team" isn't one. The head
// count is left out when the backend doesn't send it.
function quotaTree(rows: ParSpecialRatingAllocation[]) {
  interface Draft {
    path: (string | null)[];
    label: string;
    empty: boolean;
    group: boolean;
    headCount?: number;
    children: Map<string, Draft>;
  }
  const root: Draft = { path: [], label: "", empty: false, group: false, children: new Map() };
  const child = (parent: Draft, name: string | null, emptyLabel = "") => {
    const key = name ?? "";
    let node = parent.children.get(key);
    if (!node) {
      node = {
        path: [...parent.path, name],
        label: name || emptyLabel,
        empty: !name,
        group: false,
        children: new Map(),
      };
      parent.children.set(key, node);
    }
    return node;
  };

  for (const row of rows) {
    const team = child(child(child(root, row.parBusinessUnit), row.parDepartment), row.parTeam, "No team");
    const group = row.parSubTeam ? child(team, row.parSubTeam) : team;
    group.group = true;
    // A backend from before head counts sends a team once per sub-team, with no count.
    if (row.parHeadCount !== undefined) group.headCount = (group.headCount ?? 0) + row.parHeadCount;
  }

  const branchIds: string[] = [];
  const toNode = (draft: Draft): QuotaTreeNode => {
    if (draft.group && draft.children.size > 0) {
      draft.children.set("\u0000", {
        ...draft,
        path: [...draft.path, null],
        label: "No sub-team",
        empty: true,
        children: new Map(),
      });
    }
    const children = [...draft.children.values()]
      .sort(
        (a, b) =>
          Number(a.empty) - Number(b.empty) || a.label.localeCompare(b.label, undefined, { sensitivity: "base" }),
      )
      .map(toNode);
    const id = JSON.stringify(draft.path);
    if (children.length > 0) branchIds.push(id);
    return { id, label: draft.label, empty: draft.empty, headCount: draft.headCount, children };
  };
  const nodes = [...toNode(root).children];
  const teamCount = nodes
    .flatMap((bu) => bu.children)
    .flatMap((department) => department.children)
    .filter((team) => !team.empty).length;
  const headCount = rows.every((row) => row.parHeadCount !== undefined)
    ? rows.reduce((sum, row) => sum + (row.parHeadCount ?? 0), 0)
    : undefined;
  return { nodes, branchIds, teamCount, headCount };
}

function quotaSummary(teamCount: number, headCount: number | undefined) {
  const parts: string[] = [];
  if (teamCount > 0) parts.push(teamCount === 1 ? "1 team" : `${teamCount} teams`);
  if (headCount !== undefined) parts.push(`Head count ${headCount}`);
  return parts.join(" · ");
}

function QuotaTreeItem({ node }: { node: QuotaTreeNode }) {
  const leaf = node.children.length === 0;
  return (
    <TreeView.TreeItem
      itemId={node.id}
      label={
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5 }}>
          <Typography
            component="span"
            variant="body2"
            color={node.empty ? "text.secondary" : "text.primary"}
            sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}
          >
            {node.label}
          </Typography>
          {leaf && node.headCount !== undefined && (
            <Typography
              component="span"
              variant="body2"
              color="text.secondary"
              sx={{ fontVariantNumeric: "tabular-nums" }}
            >
              {node.headCount}
            </Typography>
          )}
        </Box>
      }
      sx={leaf ? LEAF_SX : undefined}
    >
      {leaf ? undefined : node.children.map((child) => <QuotaTreeItem key={child.id} node={child} />)}
    </TreeView.TreeItem>
  );
}

const ExpandIcon = () => <ChevronRightIcon size={14} />;
const CollapseIcon = () => <ChevronDownIcon size={14} />;

// The tree lines up with the quota's name; each level hangs off a guide line under its parent's arrow, and long
// names wrap instead of being cut short, as the dialog is narrow.
const TREE_SX = {
  mx: -0.5,
  [`& .${TreeView.treeItemClasses.content}`]: { py: 0.375, px: 0.5, gap: 0.5, alignItems: "flex-start" },
  [`& .${TreeView.treeItemClasses.iconContainer}`]: { height: 20, alignItems: "center", color: "text.secondary" },
  [`& .${TreeView.treeItemClasses.groupTransition}`]: { ml: "11px", pl: "9px", borderLeft: 1, borderColor: "divider" },
} as const;

// A group ending a branch has nothing to open.
const LEAF_SX = {
  [`& > .${TreeView.treeItemClasses.content}`]: { cursor: "default", "&:hover": { bgcolor: "transparent" } },
} as const;

function QuotaChip({ label }: { label: string }) {
  return <Chip size="small" variant="outlined" color="primary" label={label} sx={{ fontWeight: 600 }} />;
}
