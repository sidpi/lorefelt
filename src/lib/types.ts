// Frozen API contract. Both the frontend and the backend build against this file;
// change it only in a lead-owned commit so parallel worktrees never disagree.

export type AuthorTier = "discord" | "guest";
export type DialogueStatus = "published" | "flagged" | "removed";
export type FeedSort = "top" | "trending" | "recent" | "discord";
export type ApiErrorCode =
  | "rate_limited"
  | "validation_failed"
  | "unauthorized"
  | "duplicate"
  | "turnstile_failed"
  | "not_found"
  | "server_error";

export const MAX_QUOTE_LENGTH = 1000;
export const MAX_REFLECTION_LENGTH = 2000;
export const MAX_TAGS = 5;

/** Feed weight and vote weight per author tier. */
export const TIER_WEIGHT: Record<AuthorTier, number> = { discord: 1, guest: 0.35 };
export const TIER_VOTE_WEIGHT: Record<AuthorTier, number> = { discord: 1, guest: 0.25 };

export interface Genre {
  id: number;
  slug: string;
  name: string;
}

export interface Tag {
  slug: string;
  name: string;
}

export interface GameSummary {
  id: number;
  slug: string;
  name: string;
  /** IGDB image id; render via `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/<id>.jpg` in a 3:4 box. */
  coverImageId: string | null;
  releaseYear: number | null;
  quoteCount: number;
}

export interface GameDetail extends GameSummary {
  igdbRating: number | null;
  genres: Genre[];
}

export interface DialogueAuthor {
  handle: string;
  username?: string | null;
  tier: AuthorTier;
  avatarUrl: string | null;
}

export interface Reflection {
  id: string;
  dialogueId: string;
  body: string;
  isOriginalPoster: boolean;
  isAuthor?: boolean;
  author: DialogueAuthor;
  createdAt: string;
}

export interface Dialogue {
  id: string;
  game: GameSummary;
  characterName: string | null;
  quoteText: string;
  contextNote: string | null;
  isSpoiler: boolean;
  isAuthor?: boolean;
  author: DialogueAuthor;
  tags: Tag[];
  voteCount: number;
  weightedScore: number;
  reflectionCount: number;
  hasVoted: boolean;
  isBookmarked: boolean;
  createdAt: string;
  /** Present when the poster added their own reflection at submit time. */
  opReflection: Reflection | null;
}

export interface DialogueDetail extends Dialogue {
  reflections: Reflection[];
  gameGenres: Genre[];
}

export interface DialogueListResponse {
  items: Dialogue[];
  nextCursor: string | null;
}

export interface FeedQuery {
  game?: string;
  genre?: string;
  tag?: string;
  sort?: FeedSort;
  spoilers?: "hide" | "show";
  cursor?: string;
}

export interface CreateDialogueRequest {
  gameId: number;
  characterName?: string;
  quoteText: string;
  contextNote?: string;
  isSpoiler: boolean;
  reflection?: string;
  tagSlugs: string[];
}

export interface CreateDialogueResponse {
  dialogue: Dialogue;
}

export interface VoteResponse {
  voteCount: number;
  weightedScore: number;
  hasVoted: boolean;
}

export interface BookmarkResponse {
  isBookmarked: boolean;
}

export interface ProfileStats {
  submittedCount: number;
  savedCount: number;
  reflectionCount: number;
}

export interface AccountSettings {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  displayNameCustomized: boolean;
  hideSpoilers: boolean;
}

export interface UpdateAccountRequest {
  displayName?: string;
  bio?: string | null;
  resetDisplayName?: boolean;
  hideSpoilers?: boolean;
}

export interface UpdateDialogueRequest {
  quoteText?: string;
  characterName?: string | null;
  contextNote?: string | null;
  isSpoiler?: boolean;
  tagSlugs?: string[];
}

export interface UpdateReflectionRequest {
  body: string;
}

export interface ProfileReflectionItem {
  id: string;
  dialogueId: string;
  body: string;
  isOriginalPoster: boolean;
  createdAt: string;
  quoteText: string;
  characterName: string | null;
  gameName: string;
  gameSlug: string;
}

export interface PublicProfileUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  createdAt: string;
}

export interface PublicProfileResponse {
  user: PublicProfileUser;
  stats: {
    submittedCount: number;
    reflectionCount: number;
  };
  items: Dialogue[];
  hasMore: boolean;
}

export interface ClaimGuestResponse {
  claimed: boolean;
  dialoguesClaimed: number;
  reflectionsClaimed: number;
  votesClaimed: number;
}

export interface GameSearchResponse {
  items: GameSummary[];
  /** false when the query was answered from the local D1 cache only. */
  liveLookup: boolean;
}

export interface GuestSessionRequest {
  displayName: string;
  turnstileToken: string;
  /** Must stay empty; bots fill it. */
  honeypot?: string;
}

export interface GuestSessionResponse {
  displayName: string;
  expiresAt: string;
}

export interface ApiError {
  error: string;
  code: ApiErrorCode;
  retryAfterSeconds?: number;
}

export const API_ROUTES = {
  feed: "/api/dialogues",
  dialogue: (id: string) => `/api/dialogues/${id}`,
  vote: (id: string) => `/api/dialogues/${id}/vote`,
  bookmark: (id: string) => `/api/dialogues/${id}/bookmark`,
  reflect: (id: string) => `/api/dialogues/${id}/reflections`,
  reflection: (dialogueId: string, reflectionId: string) =>
    `/api/dialogues/${dialogueId}/reflections/${reflectionId}`,
  gameSearch: "/api/games/search",
  game: (slug: string) => `/api/games/${encodeURIComponent(slug)}`,
  games: "/api/games",
  tags: "/api/tags",
  guestSession: "/api/guest/session",
  account: "/api/account",
  accountClaimGuest: "/api/account/claim-guest",
  accountExport: "/api/account/export",
  spoilerPreference: "/api/preferences/spoilers",
} as const;
