export interface BlogFrontmatterInterface {
  tags: string[];
  category: string[];
  title: string;
  img?: string;
  date?: string;
  draft?: boolean;
  description?: string;
}

export interface BlogMiniInterface {
  frontmatter?: Pick<BlogFrontmatterInterface, "title" | "description" | "date" | "img"> & Partial<Pick<BlogFrontmatterInterface, "category">>;
  excerpt: string | null | undefined;
  slug: string;
}

export interface BlogInterface extends BlogMiniInterface {
  frontmatter?: BlogFrontmatterInterface;
  content: string | null;
}
