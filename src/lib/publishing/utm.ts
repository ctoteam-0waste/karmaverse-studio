import type { ContentPiece } from "../schemas";

/**
 * Website click tracking: links to our own sites in post text get UTM tags,
 * so Google Analytics shows which platform and which post sent each visitor.
 *
 * utm_source   = platform (instagram, facebook, youtube, linkedin, x)
 * utm_medium   = social
 * utm_campaign = video series or content pillar
 * utm_content  = the post's id in the studio (matched back on the Results page)
 *
 * Play Store links get the same tags in the `referrer` parameter, which Play
 * Console reports as install sources.
 */

export const OWN_HOSTS = /(^|\.)(karmaverse\.earth|0waste\.co\.in)$/i;

type Piece = Pick<ContentPiece, "id" | "platform" | "pillarId"> & { series?: string | null };

export function utmParams(piece: Piece, campaign?: string): Record<string, string> {
  return {
    utm_source: piece.platform,
    utm_medium: "social",
    utm_campaign: (campaign ?? piece.series ?? piece.pillarId ?? "post") || "post",
    utm_content: piece.id,
  };
}

function tagOne(raw: string, piece: Piece): string {
  // Keep trailing punctuation outside the link ("…karmaverse.earth." or "(karmaverse.earth)").
  const trail = raw.match(/[.,;:!?)\]]+$/)?.[0] ?? "";
  const link = trail ? raw.slice(0, -trail.length) : raw;
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return raw;
  }
  const params = utmParams(piece);
  if (OWN_HOSTS.test(url.hostname)) {
    if ([...url.searchParams.keys()].some((k) => k.startsWith("utm_"))) return raw;
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    return url.toString() + trail;
  }
  if (url.hostname === "play.google.com" && url.pathname.startsWith("/store/apps/details") && !url.searchParams.has("referrer")) {
    url.searchParams.set("referrer", new URLSearchParams(params).toString());
    return url.toString() + trail;
  }
  return raw;
}

/** Adds UTM tags to links to our own sites (and the Play Store) in a post's text. */
export function tagLinks(text: string, piece: Piece): string {
  return text.replace(/https?:\/\/[^\s<>"']+/g, (raw) => tagOne(raw, piece));
}

/**
 * One smart link for the app: karmaverse.earth/app opens the App Store on an
 * iPhone, Google Play on Android and the website anywhere else. It passes its
 * UTM tags on (to Play's install referrer and to the website).
 */
export const APP_LINK = "https://karmaverse.earth/app";
const APP_LINK_RE = /karmaverse\.earth\/app\b/i;
/** Old "where to get the app" lines, replaced by the smart link. */
const OLD_STORE_LINE = /\b(app store|google play|play store)\b/i;
const VIDEO_FORMATS = new Set(["reel", "short", "long-video"]);

export function isVideoPiece(piece: Pick<ContentPiece, "format" | "mediaUrls">): boolean {
  return VIDEO_FORMATS.has(piece.format) || /\.(mp4|mov|m4v|webm)(\?|#|$)/i.test(piece.mediaUrls[0] ?? "");
}

/**
 * Video posts always end with the app link (before a closing hashtag block).
 * Lines that list the stores by name are swapped for it. Instagram captions
 * can't hold clickable links, so there it is the short, untagged form.
 */
export function withAppLink(text: string, piece: Pick<ContentPiece, "platform" | "format" | "mediaUrls">): string {
  if (!isVideoPiece(piece) || piece.format === "story" || APP_LINK_RE.test(text)) return text;
  const ig = piece.platform === "instagram";
  const line = ig ? "📲 Get KarmaVerse: karmaverse.earth/app (link in bio)" : `📲 Get KarmaVerse: ${APP_LINK}`;
  const lines = text.trimEnd().split("\n");
  const kept = lines.filter((l) => !OLD_STORE_LINE.test(l) && !(ig && /^\s*\W*\s*link in bio\W*$/i.test(l)));
  // Put it before a trailing block of hashtag-only lines.
  let at = kept.length;
  while (at > 0 && (/^\s*$/.test(kept[at - 1]!) || /^\s*(#\S+\s*)+$/.test(kept[at - 1]!))) at--;
  if (at === kept.length) return [...kept, "", line].join("\n").replace(/^\n+/, "");
  const head = kept.slice(0, at).join("\n").trimEnd();
  const tail = kept.slice(at).join("\n").trim();
  return [head, line, tail].filter(Boolean).join("\n\n");
}

/** The tagged link to put in the Instagram bio (or any profile link). */
export function bioLink(site: string, platform: string): string {
  const url = new URL(site);
  url.searchParams.set("utm_source", platform);
  url.searchParams.set("utm_medium", "social");
  url.searchParams.set("utm_campaign", "bio");
  return url.toString();
}
