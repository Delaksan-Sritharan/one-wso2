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

import type { ReactNode } from "react";
import { Box, Link, Typography } from "@wso2/oxygen-ui";

// Answer text is black (white in dark mode), matching the rest of the chat.
// The theme's text colour, readable on every One WSO2 theme and mode.
const BLACK = "text.primary";

type Block =
  | { kind: "p"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; items: string[] }
  | { kind: "h"; text: string };

const BULLET = /^\s*(?:[-*•]|•)\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;
const HEADING = /^\s*#{1,4}\s+(.*)$/;

// Splits Novera's plain-text answer into paragraphs, bullet and numbered
// lists, and headings. Novera is told to answer in clean bullet lists without
// markdown emphasis, but a stray "**bold**" or "### heading" is still shown
// tidily rather than as raw symbols.
function toBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) blocks.push({ kind: "p", text: para.join(" ") });
    para = [];
  };
  for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    const bullet = BULLET.exec(line);
    const numbered = NUMBERED.exec(line);
    const heading = HEADING.exec(line);
    if (!line.trim()) {
      flushPara();
    } else if (heading) {
      flushPara();
      blocks.push({ kind: "h", text: heading[1] });
    } else if (bullet || numbered) {
      flushPara();
      const kind = bullet ? "ul" : "ol";
      const item = (bullet ?? numbered)![1];
      const last = blocks[blocks.length - 1];
      if (last && last.kind === kind) last.items.push(item);
      else blocks.push({ kind, items: [item] });
    } else if (/^\s{2,}\S/.test(raw) && blocks.length && blocks[blocks.length - 1].kind !== "p" && !para.length) {
      // An indented line under a list item continues that item.
      const last = blocks[blocks.length - 1];
      if (last.kind === "ul" || last.kind === "ol") last.items[last.items.length - 1] += ` ${line.trim()}`;
      else para.push(line.trim());
    } else {
      para.push(line.trim());
    }
  }
  flushPara();
  return blocks;
}

// Only One WSO2 paths ("/me/leave"), never another site or a scheme.
const IN_APP_PATH = /^\/(?!\/)[A-Za-z0-9\-._~/?=&%]*$/;
const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

// "**bold**" → <strong>, and "[label](/path)" → an in-app link when
// `onOpenLink` is given and the target is a One WSO2 path. Everything else is
// plain text: no HTML is ever interpreted, so an answer can't inject markup,
// and a link to anywhere else stays plain text.
function inline(text: string, onOpenLink?: (path: string) => void): ReactNode[] {
  const out: ReactNode[] = [];
  let key = 0;
  const bold = (s: string) =>
    s.split(/(\*\*[^*]+\*\*)/g).forEach((part) => {
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) out.push(<strong key={key++}>{part.slice(2, -2)}</strong>);
      else if (part) out.push(part);
    });
  let last = 0;
  for (const m of text.matchAll(LINK)) {
    const [whole, label, target] = m;
    const at = m.index ?? 0;
    bold(text.slice(last, at));
    if (onOpenLink && IN_APP_PATH.test(target)) {
      out.push(
        <Link
          key={key++}
          component="button"
          type="button"
          onClick={() => onOpenLink(target)}
          sx={{ fontWeight: 600, verticalAlign: "baseline", font: "inherit", color: "primary.main" }}
        >
          {label}
        </Link>,
      );
    } else {
      out.push(label);
    }
    last = at + whole.length;
  }
  bold(text.slice(last));
  return out;
}

/** Renders a Novera answer with paragraphs, lists and headings. */
export default function RichAnswer({ text, onOpenLink }: { text: string; onOpenLink?: (path: string) => void }) {
  const blocks = toBlocks(text);
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1, "& ul, & ol": { m: 0, pl: 2.5 } }}>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case "h":
            return (
              <Typography key={i} variant="subtitle2" sx={{ fontWeight: 700, color: BLACK }}>
                {inline(b.text, onOpenLink)}
              </Typography>
            );
          case "ul":
          case "ol":
            return (
              <Box key={i} component={b.kind}>
                {b.items.map((item, j) => (
                  <Typography key={j} component="li" variant="body2" sx={{ mb: 0.5, lineHeight: 1.55, color: BLACK }}>
                    {inline(item, onOpenLink)}
                  </Typography>
                ))}
              </Box>
            );
          default:
            return (
              <Typography key={i} variant="body2" sx={{ lineHeight: 1.6, wordBreak: "break-word", color: BLACK }}>
                {inline(b.text, onOpenLink)}
              </Typography>
            );
        }
      })}
    </Box>
  );
}
