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
import { Box, Button, IconButton, Tooltip, Typography } from "@wso2/oxygen-ui";
import { MessageSquareIcon, PanelLeftIcon, PlusIcon, Trash2Icon } from "@wso2/oxygen-ui-icons-react";
import { groupByDay, type Chat } from "../noveraHistory";
import NoveraMark from "./NoveraMark";

const SIDEBAR_WIDTH = 272;

interface ChatHistoryProps {
  chats: readonly Chat[];
  currentId: string | null;
  /** The chat waiting for an answer; it can't be deleted until it arrives. */
  pendingChatId: string | null;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onDelete: (id: string) => void;
  onHide: () => void;
}

/**
 * The saved chats, grouped by day (Today, Yesterday…), with New chat. Beside
 * the conversation on wide screens; over it, at full width, on small ones.
 */
export default function ChatHistory({
  chats,
  currentId,
  pendingChatId,
  onSelect,
  onNewChat,
  onDelete,
  onHide,
}: ChatHistoryProps): JSX.Element {
  return (
    <Box
      component="nav"
      aria-label="Chat history"
      sx={{
        width: { xs: "100%", md: SIDEBAR_WIDTH },
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        borderRight: { xs: 0, md: 1 },
        borderColor: "divider",
        bgcolor: "background.default",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, px: 2, py: 1.75 }}>
        <NoveraMark size={24} />
        <Typography sx={{ flex: 1, fontWeight: 700, fontSize: 16 }}>Novera</Typography>
        <Tooltip title="Hide history">
          <IconButton size="small" aria-label="Hide chat history" onClick={onHide}>
            <PanelLeftIcon size={17} />
          </IconButton>
        </Tooltip>
      </Box>
      <Box sx={{ px: 1.5, pb: 1.5 }}>
        <Button
          fullWidth
          variant="outlined"
          startIcon={<PlusIcon size={16} />}
          onClick={onNewChat}
          sx={{ justifyContent: "flex-start", textTransform: "none", borderRadius: 1, bgcolor: "background.paper" }}
        >
          New chat
        </Button>
      </Box>
      <Box sx={{ flex: 1, overflowY: "auto", px: 1, pb: 2 }}>
        {chats.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ px: 1.25, py: 1 }}>
            Your chats will appear here.
          </Typography>
        ) : (
          groupByDay([...chats]).map((group) => (
            <Box key={group.label} sx={{ mb: 1.5 }}>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", px: 1.25, py: 0.5, fontWeight: 600 }}>
                {group.label}
              </Typography>
              {group.chats.map((c) => {
                const selected = c.id === currentId;
                return (
                  <Box
                    key={c.id}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      borderRadius: 1,
                      bgcolor: selected ? "action.selected" : "transparent",
                      "&:hover": { bgcolor: selected ? "action.selected" : "action.hover" },
                      "&:hover .chat-delete, &:focus-within .chat-delete": { opacity: 1 },
                    }}
                  >
                    <Box
                      component="button"
                      type="button"
                      aria-current={selected ? "true" : undefined}
                      onClick={() => onSelect(c.id)}
                      sx={{
                        flex: 1,
                        minWidth: 0,
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        px: 1.25,
                        py: 0.875,
                        border: 0,
                        bgcolor: "transparent",
                        color: "text.primary",
                        font: "inherit",
                        fontSize: 13.5,
                        textAlign: "left",
                        cursor: "pointer",
                        borderRadius: 1,
                        "&:focus-visible": { outline: 2, outlineStyle: "solid", outlineColor: "primary.main" },
                      }}
                    >
                      <MessageSquareIcon size={14} style={{ flexShrink: 0, opacity: 0.6 }} />
                      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {c.title}
                      </Box>
                    </Box>
                    <Tooltip title="Delete chat">
                      <IconButton
                        className="chat-delete"
                        size="small"
                        aria-label={`Delete chat: ${c.title}`}
                        disabled={pendingChatId === c.id}
                        onClick={() => onDelete(c.id)}
                        sx={{ opacity: 0, mr: 0.5, transition: "opacity .15s" }}
                      >
                        <Trash2Icon size={14} />
                      </IconButton>
                    </Tooltip>
                  </Box>
                );
              })}
            </Box>
          ))
        )}
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ px: 2, py: 1.25, borderTop: 1, borderColor: "divider" }}>
        Chats are kept in this browser only.
      </Typography>
    </Box>
  );
}
