import fs from "fs";
import path from "path";
import matter from "gray-matter";
import { readPublishedBlogFiles } from "../../scripts/publishedBlogFiles.mjs";
import { BlogFrontmatterInterface } from "@/interfaces/blog";
import { ProjectFrontmatterInterface } from "@/interfaces/projects";

interface LoadMarkdownOptions {
  getContent: boolean;
  getExcerpt: boolean;
}

const PROJECT_SYNC_MANIFEST = ".github-sync.json";

const parseMarkdownFile = (path: fs.PathLike) => {
  const readFile = fs.readFileSync(path, "utf-8");
  return matter(readFile);
};

const cleanExcerptText = (value: string) =>
  value
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\[(.*?)\]\((.*?)\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const extractExcerptFromContent = (content: string) => {
  const paragraphs = content
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  for (const paragraph of paragraphs) {
    if (/^#{1,6}\s+.+$/.test(paragraph) && !paragraph.includes("\n")) {
      continue;
    }

    const cleaned = cleanExcerptText(paragraph);
    if (cleaned) {
      return cleaned;
    }
  }

  return "";
};

export interface MarkdownObject<T = Record<string, unknown>> {
  frontmatter: T;
  content: string | null;
  excerpt: string | null;
  slug: string;
}

function toMarkdownObject<T>(
  { data: frontmatter, content, excerpt }: matter.GrayMatterFile<string>,
  slug: string,
  options: LoadMarkdownOptions
): MarkdownObject<T> {
  const frontmatterSummary = (frontmatter as { summary?: unknown }).summary;
  const resolvedExcerpt =
    typeof frontmatterSummary === "string" && frontmatterSummary.trim().length > 0
      ? frontmatterSummary.trim()
      : excerpt?.trim() || extractExcerptFromContent(content);

  const fileInfo: MarkdownObject<T> = {
    slug,
    frontmatter: frontmatter as T,
    content: null,
    excerpt: null
  };
  if (options.getContent === true) {
    fileInfo.content = content;
  }
  if (options.getExcerpt === true) {
    fileInfo.excerpt = resolvedExcerpt;
  }

  return fileInfo;
}

export const loadMarkdownFile = <T = Record<string, unknown>>(
  path: fs.PathLike,
  slug: string,
  options: LoadMarkdownOptions = { getContent: true, getExcerpt: true }
): MarkdownObject<T> => toMarkdownObject<T>(parseMarkdownFile(path), slug, options);

export const loadMarkdownFiles = <T = Record<string, unknown>>(
  path: fs.PathLike,
  options: LoadMarkdownOptions = { getContent: true, getExcerpt: true }
): MarkdownObject<T>[] => {
  const files = fs.readdirSync(path);
  return files
    .filter((file) => file.endsWith(".md"))
    .map((fileName) => {
      const slug = fileName.slice(0, -3);
      return loadMarkdownFile<T>(`${path}/${fileName}`, slug, options);
    });
};

const BLOG_DIR = "content/blog";
type RawBlogFrontmatter = Omit<BlogFrontmatterInterface, "date"> & { date?: string | Date };

function normalizeBlogDate(post: MarkdownObject<RawBlogFrontmatter>): MarkdownObject<BlogFrontmatterInterface> {
  const { date, ...frontmatter } = post.frontmatter;
  const timestamp = date instanceof Date ? date.getTime() : typeof date === "string" ? Date.parse(date) : NaN;
  return {
    ...post,
    frontmatter: Number.isFinite(timestamp)
      ? { ...post.frontmatter, date: typeof date === "string" ? date : new Date(timestamp).toISOString() }
      : frontmatter,
  };
}

export const loadBlogMarkdownFile = (slug: string) => normalizeBlogDate(
  loadMarkdownFile<RawBlogFrontmatter>(path.join(BLOG_DIR, slug + ".md"), slug, {
    getContent: true,
    getExcerpt: false,
  })
);

export const loadBlogMarkdownFiles = (
  options: LoadMarkdownOptions = { getContent: true, getExcerpt: true }
) => readPublishedBlogFiles(BLOG_DIR)
  .map(({ markdown, slug }) => normalizeBlogDate(toMarkdownObject<RawBlogFrontmatter>(markdown, slug, options)))
  .map(post => ({
    post,
    timestamp: post.frontmatter.date ? Date.parse(post.frontmatter.date) : -Infinity,
  }))
  .sort((left, right) => {
    if (left.timestamp !== right.timestamp) return right.timestamp - left.timestamp;
    if (left.post.slug === right.post.slug) return 0;
    return left.post.slug < right.post.slug ? 1 : -1;
  })
  .map(({ post }) => post);

export const loadProjectMarkdownFiles = (
  projectsDir: fs.PathLike,
  options: LoadMarkdownOptions = { getContent: true, getExcerpt: true }
): MarkdownObject<ProjectFrontmatterInterface>[] => {
  const projectPath = projectsDir.toString();
  const markdownFiles = loadMarkdownFiles<ProjectFrontmatterInterface>(projectPath, options);

  const syncManifestPath = path.join(projectPath, PROJECT_SYNC_MANIFEST);
  if (!fs.existsSync(syncManifestPath)) {
    return markdownFiles;
  }

  const generatedMarkdownFiles = markdownFiles.filter(
    (file) => file.frontmatter.source === "github"
  );

  return generatedMarkdownFiles.length > 0 ? generatedMarkdownFiles : markdownFiles;
};
