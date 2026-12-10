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

import { useEffect, useRef, useState } from "react";
import { Link as RouterLink } from "react-router";
import {
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  IconButton,
  InputBase,
  Link,
  TextField,
  Tooltip,
  Typography,
} from "@wso2/oxygen-ui";
import { GlobeIcon, ImageIcon, XIcon } from "@wso2/oxygen-ui-icons-react";
import { dialogPaperSx } from "@components/confirmation-dialog/dialogPaperSx";
import { AMPLIFY_MY_POINTS_PATH } from "@constants/perspectives";
import { useAmplifyMe, useMyOwnPosts, usePointValues } from "../api/useAmplifyData";
import { useAmplifyPeople } from "../api/useAmplifyPeople";
import { useWriteOwnPost } from "../api/useWriteOwnPost";
import {
  DEFAULT_OWN_POST_RULES,
  PHOTO_ALT_MAX_LENGTH,
  PHOTO_TYPES,
  ownPostAwards,
  ownPostProblem,
  photoProblem,
  postLength,
  postsLeftThisWeek,
} from "../util/ownPosts";
import { ClosableDialogTitle } from "./ShareDialog";
import { amplifyRadiusSx } from "../util/radius";

/** Under the composer: whose name the post goes out under. */
export const POSTS_AS_YOU_NOTE = "Amplify posts this on your LinkedIn, as you, for everyone to see.";

/** Under the box: how hashtags work. */
export const HASHTAG_HINT = "A #tag becomes a LinkedIn hashtag.";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "")).toUpperCase() || "?";
}

/** A local preview URL for a chosen photo, or null where the browser can't make one (tests). */
function previewOf(file: File): string | null {
  return typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : null;
}

function release(url: string | null) {
  if (url && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(url);
}

/**
 * "Write a post", laid out like LinkedIn's composer: the employee's avatar and name, a borderless box that grows
 * with the text, one optional photo (JPEG or PNG up to 5 MB, with alt text), and the PO team's rules as chips. Amplify
 * uploads the photo to LinkedIn when the employee posts (POST /own-posts/photos), then queues the post with the
 * photo's id (POST /own-posts); its points come once LinkedIn has it, with no review. Post stays off until the text
 * meets the rules; amplify-api still decides.
 *
 * Each draft carries one request id, kept across retries until a post succeeds, so a retry after a lost answer
 * replays the first post instead of posting twice. The toasts come from `useWriteOwnPost`, so they show even if the
 * dialog is gone by the time LinkedIn's answer comes.
 */
export default function WriteOwnPostDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const write = useWriteOwnPost();
  const mine = useMyOwnPosts();
  const me = useAmplifyMe().data?.employee;
  const people = useAmplifyPeople();
  const awards = ownPostAwards(usePointValues().data);
  const [text, setText] = useState("");
  const [touched, setTouched] = useState(false);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [photo, setPhoto] = useState<File | null>(null);
  // The preview URL is made when the photo is chosen and released when it is removed, replaced or the dialog goes,
  // never in an effect: StrictMode re-runs effects, which would revoke a URL the preview still shows.
  const [preview, setPreview] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);
  const showPreview = (url: string | null) => {
    release(previewRef.current);
    previewRef.current = url;
    setPreview(url);
  };
  useEffect(() => () => release(previewRef.current), []);
  const [altText, setAltText] = useState("");
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const rules = mine.data?.rules ?? DEFAULT_OWN_POST_RULES;
  const left = postsLeftThisWeek(rules);
  const problem = ownPostProblem(text, rules);
  const busy = write.isPending;
  const altTooLong = [...altText.trim()].length > PHOTO_ALT_MAX_LENGTH;
  const canPost = problem === null && left !== 0 && !busy && !altTooLong;
  const length = postLength(text);
  const person = me ? people.get(me.email.toLowerCase()) : undefined;
  const name = person?.name || me?.displayName || "You";

  const clearPhoto = () => {
    showPreview(null);
    setPhoto(null);
    setAltText("");
    if (fileInput.current) fileInput.current.value = "";
  };

  // A new draft gets a new request id; a retry of the same draft keeps it.
  const close = () => {
    setText("");
    setTouched(false);
    setPhotoError(null);
    clearPhoto();
    setRequestId(crypto.randomUUID());
    onClose();
  };

  const choose = (file: File | undefined) => {
    if (!file) return;
    const why = photoProblem(file);
    setPhotoError(why);
    if (why) {
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    showPreview(previewOf(file));
    setPhoto(file);
  };

  const post = () => {
    if (!canPost) return;
    const alt = altText.trim();
    write.mutate(
      { text: text.trim(), requestId, ...(photo ? { photo: { file: photo, ...(alt ? { altText: alt } : {}) } } : {}) },
      { onSuccess: close },
    );
  };

  const chips: string[] = [];
  if (rules.minLength > 0) chips.push(`At least ${rules.minLength} characters`);
  if (rules.requiredText) chips.push(`Include ${rules.requiredText}`);
  if (left !== null) chips.push(`${left} of ${rules.weeklyLimit} posts left this week`);

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : close}
      maxWidth="sm"
      fullWidth
      slotProps={{ paper: { sx: { ...dialogPaperSx, ...amplifyRadiusSx } } }}
    >
      <ClosableDialogTitle onClose={close} disabled={busy}>
        Write a post
      </ClosableDialogTitle>
      <DialogContent>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <Avatar src={person?.photoUrl ?? undefined} alt="" sx={{ width: 48, height: 48 }}>
              {initials(name)}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 700 }} noWrap>
                {name}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                Post to LinkedIn · <GlobeIcon size={12} aria-hidden="true" /> Anyone
              </Typography>
            </Box>
          </Box>

          <InputBase
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => setTouched(true)}
            placeholder="What do you want to talk about?"
            multiline
            minRows={4}
            maxRows={16}
            fullWidth
            required
            disabled={busy}
            error={touched && problem !== null}
            inputProps={{ "aria-label": "Your post", "aria-describedby": "own-post-text-help" }}
            sx={{ fontSize: 17, lineHeight: 1.5, alignItems: "flex-start", py: 0.5 }}
          />

          {photo && (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <Box
                sx={{
                  position: "relative",
                  borderRadius: 2,
                  overflow: "hidden",
                  border: "1px solid",
                  borderColor: "divider",
                  bgcolor: "action.hover",
                  minHeight: 64,
                }}
              >
                {preview && (
                  <Box
                    component="img"
                    src={preview}
                    alt={altText.trim() || "Your photo"}
                    sx={{ display: "block", width: "100%", maxHeight: 320, objectFit: "contain" }}
                  />
                )}
                {!preview && (
                  <Typography variant="body2" sx={{ p: 2 }}>
                    {photo.name}
                  </Typography>
                )}
                <IconButton
                  aria-label="Remove photo"
                  onClick={clearPhoto}
                  disabled={busy}
                  size="small"
                  sx={{ position: "absolute", top: 8, right: 8, bgcolor: "background.paper", "&:hover": { bgcolor: "background.paper" } }}
                >
                  <XIcon size={16} />
                </IconButton>
              </Box>
              <TextField
                size="small"
                label="Add alt text"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                disabled={busy}
                error={altTooLong}
                helperText={altTooLong ? `At most ${PHOTO_ALT_MAX_LENGTH} characters.` : "Describe the photo for people who can't see it."}
                fullWidth
              />
            </Box>
          )}

          {photoError && (
            <Typography variant="body2" color="error" role="alert">
              {photoError}
            </Typography>
          )}

          <Box id="own-post-text-help" sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2 }}>
            {touched && problem ? (
              <Typography variant="body2" color="error">
                {problem}
              </Typography>
            ) : (
              <Typography variant="caption" color="text.secondary">
                {HASHTAG_HINT}
              </Typography>
            )}
            <Typography
              variant="caption"
              color={length > rules.maxLength ? "error" : "text.secondary"}
              sx={{ flexShrink: 0 }}
              aria-label={`${length} of ${rules.maxLength} characters`}
            >
              {length} / {rules.maxLength}
            </Typography>
          </Box>

          {chips.length > 0 && (
            <Box component="ul" aria-label="Post rules" sx={{ listStyle: "none", p: 0, m: 0, display: "flex", flexWrap: "wrap", gap: 0.75 }}>
              {chips.map((c) => (
                <Box component="li" key={c}>
                  <Chip size="small" variant="outlined" label={c} color={left === 0 && c.includes("left") ? "error" : "default"} />
                </Box>
              ))}
            </Box>
          )}

          <Typography variant="body2" color="text.secondary">
            {POSTS_AS_YOU_NOTE} You get{" "}
            <Box component="strong" sx={{ color: "text.primary" }}>
              +{awards.approved}
            </Box>{" "}
            once it&apos;s posted; the points show in{" "}
            {busy ? (
              "My points & Coins"
            ) : (
              <Link component={RouterLink} to={AMPLIFY_MY_POINTS_PATH} onClick={close}>
                My points &amp; Coins
              </Link>
            )}
            .
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1, justifyContent: "space-between", borderTop: "1px solid", borderColor: "divider", pt: 1.5 }}>
        <Box>
          <input
            ref={fileInput}
            type="file"
            accept={PHOTO_TYPES.join(",")}
            hidden
            data-testid="own-post-photo-input"
            onChange={(e) => choose(e.target.files?.[0])}
          />
          <Tooltip title={photo ? "One photo per post" : "Add a photo (JPEG or PNG, up to 5 MB)"}>
            <span>
              <Button
                color="inherit"
                startIcon={<ImageIcon size={18} />}
                onClick={() => fileInput.current?.click()}
                disabled={busy || photo !== null}
              >
                Add a photo
              </Button>
            </span>
          </Tooltip>
        </Box>
        <Box sx={{ display: "flex", gap: 1 }}>
          <Button onClick={close} disabled={busy} color="inherit">
            Cancel
          </Button>
          <Button variant="contained" onClick={post} disabled={!canPost} sx={{ borderRadius: 999, px: 3 }}>
            {busy ? "Posting…" : "Post"}
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
}
