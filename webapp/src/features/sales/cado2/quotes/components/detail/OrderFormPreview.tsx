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

import { useState, type JSX, type ReactNode } from "react";
import { Button, Stack, Typography } from "@wso2/oxygen-ui";
import { EyeIcon, FileTextIcon } from "@wso2/oxygen-ui-icons-react";
import { useDocumentFiles } from "@features/sales/cado2/quotes/api/useQuoteApi";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import SectionCard from "@features/sales/cado2/components/section-card/SectionCard";

/** The saved version to preview; null when there is none (a save that failed says why itself). */
export type PreviewTarget = () => Promise<{ quoteId: number; version: number } | null>;

/**
 * The order form preview before it is issued (D190): watermarked "PREVIEW —
 * NOT FOR CUSTOMER", never stored, of the saved version. Anyone who can open
 * the quote can preview it, from the draft until the order form is issued.
 */
export default function OrderFormPreview({
  target,
  note,
  children,
  disabled = false,
}: {
  /** Which saved version to preview; on the Review step it saves the draft first. */
  target: PreviewTarget;
  /** What the preview shows, above the button (`previewNote` on the quote page). */
  note: ReactNode;
  /** Shown under the button, e.g. the supporting documents. */
  children?: ReactNode;
  /** The page is busy, e.g. the wizard is saving: the preview waits. */
  disabled?: boolean;
}): JSX.Element {
  return (
    <SectionCard title="Order Form" icon={<FileTextIcon size={18} />}>
      <OrderFormPreviewBody target={target} note={note} disabled={disabled} />
      {children}
    </SectionCard>
  );
}

/**
 * The preview's note and button, without the card: for a card that holds
 * more, e.g. the supporting documents, whatever the card shows (DocumentsPanel).
 */
export function OrderFormPreviewBody({
  target,
  note,
  disabled = false,
}: {
  target: PreviewTarget;
  note: ReactNode;
  disabled?: boolean;
}): JSX.Element {
  const files = useDocumentFiles();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const open = async () => {
    // Opened now, filled once the PDF arrives, so a pop-up blocker doesn't stop it.
    const tab = window.open("", "_blank");
    // No way back to the app from the tab ("noopener" would return no tab to fill).
    if (tab) tab.opener = null;
    setBusy(true);
    setError(null);
    try {
      const t = await target();
      if (!t) {
        tab?.close();
        return;
      }
      const blob = await files.preview(t.quoteId, t.version);
      const url = URL.createObjectURL(blob);
      if (tab) tab.location.href = url;
      else {
        const a = document.createElement("a");
        a.href = url;
        a.download = `PREVIEW-v${t.version}.pdf`;
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      tab?.close();
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {error ? (
        <ErrorNotice error={error} sx={{ mb: 1.5 }}>
          Couldn&apos;t open the preview.
        </ErrorNotice>
      ) : null}
      <Stack spacing={1.5}>
        <Typography variant="body2" color="text.secondary">
          {note}
        </Typography>
        <Button variant="outlined" startIcon={<EyeIcon size={16} />} onClick={() => void open()} disabled={busy || disabled}>
          {busy ? "Preparing preview…" : "Preview PDF"}
        </Button>
      </Stack>
    </>
  );
}
