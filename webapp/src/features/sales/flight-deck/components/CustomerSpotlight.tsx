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

import { useRef, useState } from "react";
import { Box, Card, Chip, IconButton, Skeleton, Stack, Typography } from "@wso2/oxygen-ui";
import { ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon } from "@wso2/oxygen-ui-icons-react";
import { FLIGHT } from "../flight/art";
import { SectionTitle } from "../flight/kit";
import { riseIn } from "../flight/motion";
import { useTestimonials } from "../api/useFlightDeckHome";
import type { FlightDeckTestimonial } from "../api/flightDeckTypes";
import { initialsOf, siteOf } from "../util/spotlight";

const SPOTLIGHT_MAX = 12;

function Logo({ t }: { t: FlightDeckTestimonial }) {
  // The address that failed, so a new logo address for the same customer is tried.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(t.logoUrl?.trim()) && failedUrl !== t.logoUrl;
  return (
    <Box sx={{ position: "relative", height: 130, display: "grid", placeItems: "center", overflow: "hidden", background: "linear-gradient(135deg, #fff5f0 0%, #ffe8d9 50%, #ffd4b8 100%)" }}>
      {showImage ? (
        <>
          {/* A blurred copy fills the box, and the sharp picture sits on top whole, so no logo is cropped or stretched. */}
          <Box component="img" src={t.logoUrl} alt="" aria-hidden loading="lazy" referrerPolicy="no-referrer" sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: "blur(14px)", transform: "scale(1.15)", opacity: 0.55 }} />
          <Box component="img" src={t.logoUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedUrl(t.logoUrl ?? null)} sx={{ position: "relative", maxWidth: "100%", maxHeight: "100%", objectFit: "contain", p: 1.5, boxSizing: "border-box" }} />
        </>
      ) : (
        <Box aria-hidden sx={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.02em", color: FLIGHT.flare }}>{initialsOf(t.name)}</Box>
      )}
      {!showImage && <Box aria-hidden sx={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 28, background: "linear-gradient(to top, rgba(255,255,255,.9), transparent)" }} />}
    </Box>
  );
}

/** `reserveSubtitle`: some card in the row has a subtitle, so every card keeps its place, and the names and links line up across the row. */
export function SpotlightCard({ t, index, reserveSubtitle = false }: { t: FlightDeckTestimonial; index: number; reserveSubtitle?: boolean }) {
  const href = siteOf(t);
  const label = t.linkLabel?.trim() || "Visit Website";
  const shareable = Boolean(t.isShareable);
  // A subtitle of only spaces is none, as the row counts it.
  const subTitle = t.subTitle?.trim();
  return (
    <Card variant="outlined" sx={{ position: "relative", display: "flex", flexDirection: "column", width: 240, height: "100%", ...riseIn(index), transition: "transform 200ms ease", "&:hover": { transform: "translateY(-3px)" } }}>
      {/* The tag has its own dark backing, so its colours are fixed light ones: the theme's darker ones would be hard to read on it in light mode. */}
      <Chip label={shareable ? "Can share externally" : "Internal only"} size="small" variant="outlined" color={shareable ? "success" : "error"} sx={{ position: "absolute", top: 8, left: 8, zIndex: 3, height: 22, borderRadius: "10px", bgcolor: "rgba(5, 10, 28, 0.82)", backdropFilter: "blur(4px)", fontSize: "0.625rem", fontWeight: 700, pointerEvents: "none", ...(shareable ? { color: "#86efac", borderColor: "#4ade80" } : { color: "#fca5a5", borderColor: "#f87171" }) }} />
      <Logo t={t} />
      <Stack sx={{ flex: 1, alignItems: "center", textAlign: "center", px: 1.5, py: 1.25, gap: 0.25 }}>
        <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", lineHeight: 1.3, overflowWrap: "anywhere" }}>{t.name}</Typography>
        {(subTitle || reserveSubtitle) && <Typography variant="caption" color="text.secondary" sx={{ minHeight: "1.5em", overflowWrap: "anywhere" }}>{subTitle}</Typography>}
        {href && (
          // The link sits at the bottom in a slot of two lines, so the first line of every link starts at the same height whether it takes one line or two.
          <Box sx={{ mt: "auto", pt: 0.5, minHeight: "2.9em", display: "flex", alignItems: "flex-start", justifyContent: "center" }}>
            <Box component="a" href={href} target="_blank" rel="noopener noreferrer" aria-label={`${t.name}: ${label} (opens in a new tab)`} sx={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 0.5, color: FLIGHT.flare, fontSize: "0.78rem", fontWeight: 600, lineHeight: 1.35, textDecoration: "none", overflowWrap: "anywhere", "&:hover": { textDecoration: "underline" } }}>
              {label}
              <ExternalLinkIcon size={13} aria-hidden />
            </Box>
          </Box>
        )}
      </Stack>
    </Card>
  );
}

export function SpotlightFrame({ onScroll, children }: { onScroll: (direction: number) => void; children: React.ReactNode }) {
  return (
    <Box component="section" aria-labelledby="home-spotlight" sx={{ mb: 5 }}>
      <SectionTitle
        id="home-spotlight"
        title="Customer Spotlight"
        sub="Trusted by the world’s most demanding enterprises"
        action={
          <Stack direction="row" spacing={1}>
            <IconButton aria-label="Scroll customers back" onClick={() => onScroll(-1)} sx={{ border: 1, borderColor: "divider", bgcolor: "background.paper" }}><ChevronLeftIcon size={18} /></IconButton>
            <IconButton aria-label="Scroll customers on" onClick={() => onScroll(1)} sx={{ bgcolor: "light-dark(#0D1A33, #E2E8F0)", color: "light-dark(#fff, #0D1A33)", "&:hover": { bgcolor: "light-dark(#1C2C4A, #fff)" } }}><ChevronRightIcon size={18} /></IconButton>
          </Stack>
        }
      />
      {children}
    </Box>
  );
}

export function SpotlightRow({ list, rowRef }: { list: readonly FlightDeckTestimonial[]; rowRef?: React.Ref<HTMLDivElement> }) {
  const reserveSubtitle = list.some((t) => Boolean(t.subTitle?.trim()));
  return (
    <Box ref={rowRef} role="list" aria-label="Customer Spotlight" sx={{ display: "flex", gap: 2, overflowX: "auto", scrollSnapType: "x mandatory", pb: 1.5, pt: 0.5, px: 0.5, mx: -0.5, "& > *": { scrollSnapAlign: "start", flexShrink: 0 } }}>
      {list.map((t, i) => <Box key={t.id} role="listitem" sx={{ display: "flex" }}><SpotlightCard t={t} index={i} reserveSubtitle={reserveSubtitle} /></Box>)}
    </Box>
  );
}

export default function CustomerSpotlight() {
  const { data, isPending } = useTestimonials();
  const row = useRef<HTMLDivElement>(null);
  const list = (data ?? []).slice(0, SPOTLIGHT_MAX);
  if (!isPending && list.length === 0) return null;
  const scroll = (dir: number) => row.current?.scrollBy({ left: dir * 520, behavior: "smooth" });
  return (
    <SpotlightFrame onScroll={scroll}>
      {isPending ? (
        <Box aria-busy="true" aria-label="Loading customers" sx={{ display: "flex", gap: 2, overflow: "hidden" }}>
          {[0, 1, 2, 3, 4].map((k) => <Skeleton key={k} variant="rectangular" width={240} height={215} sx={{ flexShrink: 0, borderRadius: "20px" }} />)}
        </Box>
      ) : (
        <SpotlightRow list={list} rowRef={row} />
      )}
    </SpotlightFrame>
  );
}
