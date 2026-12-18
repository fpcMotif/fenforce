export const LinkType = {
  Url: 'url',
  LinkedIn: 'linkedin',
  Twitter: 'twitter',
  Facebook: 'facebook',
  Instagram: 'instagram',
  TikTok: 'tiktok',
  Bluesky: 'bluesky',
} as const;

export type LinkType = (typeof LinkType)[keyof typeof LinkType];
