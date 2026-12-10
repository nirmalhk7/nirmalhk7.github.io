export interface ProjectFrontmatterInterface {
  title: string;
  tags?: string[];
  special?: boolean;
  summary?: string;
  url?: string;
  homepage?: string;
  source?: "github" | "manual";
  heroImage?: string;
  highlights?: string[];
}

export interface ProjectInterface {
  frontmatter: ProjectFrontmatterInterface;
  content: string | null;
  excerpt: string | null;
  slug: string;
}

export type FeaturedProjectEntry = {
  slug: string;
  frontmatter: Pick<ProjectFrontmatterInterface, 'title' | 'tags' | 'summary'>;
};

export type ProjectListEntry = FeaturedProjectEntry & {
  excerpt: string | null;
  contentHtml: string;
};
