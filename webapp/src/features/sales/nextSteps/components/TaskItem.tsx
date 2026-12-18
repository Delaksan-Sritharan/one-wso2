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

import { Box, Checkbox, Chip, IconButton, Stack, Tooltip, Typography } from "@wso2/oxygen-ui";
import { BanIcon, PencilIcon, RotateCcwIcon } from "@wso2/oxygen-ui-icons-react";
import type { NextStepStatus, NextStepTask } from "../types";
import { formatDueDate, personName } from "../util/nextStepsFormat";

const ORIGIN_LABELS: Record<string, string> = { CALL: "From a call", RECOMMENDED: "Suggested by Echo" };

/**
 * One next step: done box, the action, who is responsible and by when, who it is with and
 * what to ask. Edit and cancel sit beside it for whoever may change it; a closed step can
 * be reopened.
 */
export default function TaskItem({
  task,
  busy,
  onStatus,
  onEdit,
}: {
  task: NextStepTask;
  /** A change to this step is in flight. */
  busy: boolean;
  onStatus: (status: NextStepStatus) => void;
  onEdit: () => void;
}) {
  const open = task.status === "OPEN";
  const locked = !task.canEdit || busy;
  return (
    <Box
      component="li"
      sx={{
        listStyle: "none",
        display: "flex",
        gap: 1,
        py: 1,
        borderTop: 1,
        borderColor: "divider",
        opacity: open ? 1 : 0.65,
      }}
    >
      <Checkbox
        size="small"
        checked={task.status === "DONE"}
        disabled={locked || task.status === "CANCELLED"}
        onChange={(event) => onStatus(event.target.checked ? "DONE" : "OPEN")}
        slotProps={{ input: { "aria-label": `Done: ${task.action}` } }}
        sx={{ p: 0.25, alignSelf: "flex-start" }}
      />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          variant="body2"
          sx={{
            fontWeight: 600,
            overflowWrap: "anywhere",
            textDecoration: task.status === "CANCELLED" ? "line-through" : undefined,
          }}
        >
          {task.action}
        </Typography>
        <Typography variant="caption" color="text.secondary" component="div">
          {personName(task.responsible)}
          {" · "}
          <Box
            component="span"
            sx={{ color: task.overdue ? "error.main" : undefined, fontWeight: task.overdue ? 600 : undefined }}
          >
            {task.overdue ? `Overdue, ${formatDueDate(task.dueDate)}` : formatDueDate(task.dueDate)}
          </Box>
          {task.status === "CANCELLED" && " · Cancelled"}
        </Typography>
        {task.stakeholders.length > 0 && (
          <Typography variant="caption" component="div" sx={{ mt: 0.25, overflowWrap: "anywhere" }}>
            With {task.stakeholders.map((s) => (s.title ? `${s.name} (${s.title})` : s.name)).join(", ")}
          </Typography>
        )}
        {task.askPoints.length > 0 && (
          <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.25 }} aria-label="What to ask">
            {task.askPoints.map((point) => (
              <Typography key={point.text} component="li" variant="caption" sx={{ overflowWrap: "anywhere" }}>
                {point.text}
              </Typography>
            ))}
          </Box>
        )}
        {ORIGIN_LABELS[task.origin] && (
          <Chip
            label={ORIGIN_LABELS[task.origin]}
            size="small"
            variant="outlined"
            sx={{ mt: 0.5, height: 18, fontSize: "0.65rem" }}
          />
        )}
      </Box>
      {task.canEdit && (
        <Stack direction="row" sx={{ alignItems: "flex-start" }}>
          {open ? (
            <>
              <Tooltip title="Edit">
                <span>
                  <IconButton size="small" aria-label={`Edit: ${task.action}`} disabled={busy} onClick={onEdit}>
                    <PencilIcon size={14} />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title="Cancel this step">
                <span>
                  <IconButton
                    size="small"
                    aria-label={`Cancel: ${task.action}`}
                    disabled={busy}
                    onClick={() => onStatus("CANCELLED")}
                  >
                    <BanIcon size={14} />
                  </IconButton>
                </span>
              </Tooltip>
            </>
          ) : (
            <Tooltip title="Reopen">
              <span>
                <IconButton
                  size="small"
                  aria-label={`Reopen: ${task.action}`}
                  disabled={busy}
                  onClick={() => onStatus("OPEN")}
                >
                  <RotateCcwIcon size={14} />
                </IconButton>
              </span>
            </Tooltip>
          )}
        </Stack>
      )}
    </Box>
  );
}
