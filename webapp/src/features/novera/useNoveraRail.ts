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

// Novera as an app in the side rail, like Legal or People Ops. Its rows are not
// fixed in the registry (constants/perspectives.ts): they are this account's
// saved chats, so they are built here from the history and handed to the rail
// (SideRail) while /novera is open.

import { useMemo } from "react";
import { useLocation } from "react-router";
import { MessagesSquareIcon, PlusIcon } from "@wso2/oxygen-ui-icons-react";
import type { PerspectiveSection } from "@constants/perspectives";
import { groupByDay, useNoveraHistory } from "./noveraHistory";

/** The Novera app's key and path in the perspective registry. */
export const NOVERA_PERSPECTIVE_KEY = "novera";
export const NOVERA_PATH = "/novera";

/** The rail row that starts a new chat. */
export const NOVERA_NEW_CHAT_ID = "novera-new-chat";

/** The rail row id for one saved chat. */
export const noveraChatRowId = (chatId: string): string => `novera-chat-${chatId}`;

/** The address of one saved chat (the page keeps the open chat in ?chat=). */
export const noveraChatPath = (chatId: string): string => `${NOVERA_PATH}?chat=${encodeURIComponent(chatId)}`;

export interface NoveraRail {
  /** New chat, then the saved chats grouped by day (Today, Yesterday…), newest first. */
  sections: PerspectiveSection[];
  /** The row for the open chat, or New chat when none is open. */
  activeItem: string;
  /** The day groups, open unless the user closes one. */
  groupIds: string[];
}

/** The Novera app's rail rows, from this account's saved chats. */
export function useNoveraRail(): NoveraRail {
  const { chats } = useNoveraHistory();
  const location = useLocation();
  const openChat = new URLSearchParams(location.search).get("chat");

  const { sections, groupIds } = useMemo(() => {
    const newestFirst = [...chats].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    const days = groupByDay(newestFirst).map(
      (day): PerspectiveSection => ({
        id: `novera-day-${day.label.toLowerCase().replace(/\s+/g, "-")}`,
        label: day.label,
        icon: MessagesSquareIcon,
        alwaysGroup: true,
        children: day.chats.map((c) => ({
          id: noveraChatRowId(c.id),
          label: c.title,
          path: noveraChatPath(c.id),
        })),
      }),
    );
    return {
      sections: [{ id: NOVERA_NEW_CHAT_ID, label: "New chat", icon: PlusIcon, path: NOVERA_PATH }, ...days],
      groupIds: days.map((d) => d.id),
    };
  }, [chats]);

  const known = openChat !== null && chats.some((c) => c.id === openChat);
  return { sections, groupIds, activeItem: known ? noveraChatRowId(openChat) : NOVERA_NEW_CHAT_ID };
}
