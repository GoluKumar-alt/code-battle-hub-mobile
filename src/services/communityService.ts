import { z } from 'zod';

import { apiClient, ApiClientError } from '@/lib/apiClient';

export const COMMUNITY_CATEGORIES = [
  'all',
  'General',
  'Coding Help',
  'Hacking Battles',
  'Puzzles',
] as const;

export const POST_CATEGORIES = [
  'General',
  'Coding Help',
  'Hacking Battles',
  'Puzzles',
] as const;

export type CommunityCategoryFilter = (typeof COMMUNITY_CATEGORIES)[number];
export type PostCategory = (typeof POST_CATEGORIES)[number];
export type CommunitySort = 'latest' | 'popular';

export const communityReplySchema = z.object({
  id: z.string().min(1),
  author: z.string().default('@Learner'),
  text: z.string(),
  createdAt: z.string(),
});

export type CommunityReply = z.infer<typeof communityReplySchema>;

export const communityPostSchema = z.object({
  id: z.string().min(1),
  author: z.string().default('@Learner'),
  category: z.string().default('General'),
  title: z.string(),
  content: z.string(),
  createdAt: z.string(),
  likeCount: z.number().default(0),
  likedByMe: z.boolean().default(false),
  replyCount: z.number().default(0),
  canDelete: z.boolean().default(false),
  replies: z.array(communityReplySchema).default([]),
});

export type CommunityPost = z.infer<typeof communityPostSchema>;

const likeResponseSchema = z.object({
  id: z.string(),
  likeCount: z.number(),
  liked: z.boolean(),
});

const deleteResponseSchema = z.object({
  deleted: z.boolean(),
});

export const createPostFormSchema = z.object({
  category: z.enum(POST_CATEGORIES),
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters.')
    .max(120, 'Title must not exceed 120 characters.'),
  content: z
    .string()
    .trim()
    .min(5, 'Message must be at least 5 characters.')
    .max(2000, 'Message must not exceed 2,000 characters.'),
});

export const createReplyFormSchema = z.object({
  text: z
    .string()
    .trim()
    .min(2, 'Reply must be at least 2 characters.')
    .max(1000, 'Reply must not exceed 1,000 characters.'),
});

export const COMMUNITY_POSTS_QUERY_KEY = (
  category: CommunityCategoryFilter,
  sort: CommunitySort
) => ['community', 'posts', category, sort] as const;

export const COMMUNITY_ALL_POSTS_PREFIX = ['community', 'posts'] as const;

function parseOrThrow<T>(schema: z.ZodType<T>, raw: unknown, code: string): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiClientError(
      502,
      code,
      'Received an unexpected response format from the community service.'
    );
  }
  return parsed.data;
}

export async function fetchCommunityPosts(options: {
  category?: CommunityCategoryFilter;
  sort?: CommunitySort;
  limit?: number;
  offset?: number;
} = {}): Promise<CommunityPost[]> {
  const { category = 'all', sort = 'latest', limit = 50, offset = 0 } = options;
  const params = new URLSearchParams({
    category,
    sort,
    limit: String(limit),
    offset: String(offset),
  });
  const raw = await apiClient.get<unknown>(`/api/community/posts?${params.toString()}`);
  return parseOrThrow(z.array(communityPostSchema), raw, 'INVALID_COMMUNITY_POSTS_SCHEMA');
}

export async function createCommunityPost(input: {
  title: string;
  content: string;
  category: PostCategory;
}): Promise<CommunityPost> {
  const raw = await apiClient.post<unknown>('/api/community/posts', {
    title: input.title.trim(),
    content: input.content.trim(),
    category: input.category,
  });
  return parseOrThrow(communityPostSchema, raw, 'INVALID_CREATE_POST_SCHEMA');
}

export async function togglePostLike(postId: string): Promise<{
  id: string;
  likeCount: number;
  liked: boolean;
}> {
  const raw = await apiClient.post<unknown>(
    `/api/community/posts/${encodeURIComponent(postId)}/like`,
    {}
  );
  return parseOrThrow(likeResponseSchema, raw, 'INVALID_LIKE_SCHEMA');
}

export async function createPostReply(
  postId: string,
  text: string
): Promise<CommunityReply> {
  const raw = await apiClient.post<unknown>(
    `/api/community/posts/${encodeURIComponent(postId)}/reply`,
    { text: text.trim() }
  );
  return parseOrThrow(communityReplySchema, raw, 'INVALID_REPLY_SCHEMA');
}

export async function deleteCommunityPost(postId: string): Promise<void> {
  const raw = await apiClient.delete<unknown>(
    `/api/community/posts/${encodeURIComponent(postId)}`
  );
  parseOrThrow(deleteResponseSchema, raw, 'INVALID_DELETE_POST_SCHEMA');
}
