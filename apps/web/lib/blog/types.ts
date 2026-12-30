export interface BlogPost {
  slug: string;
  title: string;
  description: string;
  publishedAt: string; // ISO date string
  updatedAt?: string; // Substantial revisions only
  readingTimeMinutes: number;
  category: string;
  ctaTools: { name: string; href: string }[];
  content: string; // Markdown content
}
