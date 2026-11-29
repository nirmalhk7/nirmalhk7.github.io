import React from "react";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import Blog, { getStaticProps as getBlogProps } from "@/pages/blog";
import { getStaticProps as getHomeProps } from "@/pages/index";
import { getStaticPaths, getStaticProps as getArticleProps } from "@/pages/blog/[blogId]";
import type { GetStaticPropsResult, NextApiRequest, NextApiResponse } from "next";
import rss from "@/pages/api/rss";

jest.mock("react-markdown", () => ({ __esModule: true, default: () => null }));

const originalDirectory = process.cwd();
let fixture: string;

beforeEach(() => {
  fixture = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-blog-fixture-"));
  fs.mkdirSync(path.join(fixture, "content/blog"), { recursive: true });
  for (const name of ["yml", "projects"]) {
    fs.symlinkSync(path.join(originalDirectory, "content", name), path.join(fixture, "content", name));
  }
  process.chdir(fixture);
});

afterEach(() => {
  process.chdir(originalDirectory);
  fs.rmSync(fixture, { recursive: true, force: true });
});

function article(slug: string, date?: string) {
  fs.writeFileSync(path.join(fixture, "content/blog", slug + ".md"), [
    "---", "title: " + slug, ...(date ? ["date: " + date] : []), "---", "", "Article body",
  ].join("\n"));
}

async function pageProps<T>(result: GetStaticPropsResult<T>) {
  if (!("props" in result)) throw new Error("Expected static props");
  return result.props;
}

test("homepage selects the newest two posts by instant, breaking ties by reverse slug order", async () => {
  article("z-older", '"2026-11-21T01:00:00+02:00"');
  article("b-newest", '"2026-11-20T23:45:00Z"');
  article("a-newest", '"2026-11-20T23:45:00Z"');
  article("undated");
  const props = await pageProps(await getHomeProps({}));
  expect(props).toMatchObject({ recentPosts: [
    { slug: "b-newest", title: "b-newest" },
    { slug: "a-newest", title: "a-newest" },
  ] });
});

test("supports empty and single-post archives without broken featured links or images", async () => {
  const home = await pageProps(await getHomeProps({}));
  expect(home).toMatchObject({ recentPosts: [] });
  const blog = await pageProps(await getBlogProps({}));
  const { rerender } = render(<Blog {...blog} />);
  expect(screen.getByText("No articles have been published yet.")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Explore the writing/ })).not.toBeInTheDocument();

  article("v1.md.notes", "2026-11-20");
  const populated = await pageProps(await getBlogProps({}));
  rerender(<Blog {...populated} />);
  expect(screen.getByRole("link", { name: /Read the article/ })).toHaveAttribute("href", "/blog/v1.md.notes");
  expect(screen.queryByRole("img", { name: "v1.md.notes" })).not.toBeInTheDocument();
  expect(await pageProps(await getHomeProps({}))).toMatchObject({ recentPosts: [{ slug: "v1.md.notes" }] });
  expect((await getStaticPaths({})).paths).toEqual([{ params: { blogId: "v1.md.notes" } }]);
  const detail = await pageProps(await getArticleProps({ params: { blogId: "v1.md.notes" } }));
  expect(typeof detail.current.frontmatter?.date).toBe("string");
});

test("RSS preserves publication time, and does not assign today's date to undated posts", () => {
  article("time-zone", '"2026-11-21T01:00:00+02:00"');
  article("undated");
  const send = jest.fn();
  const response = { setHeader: jest.fn(), status: jest.fn(() => ({ send })) };

  rss({ method: "GET" } as NextApiRequest, response as unknown as NextApiResponse);

  const [dated, undated] = (send.mock.calls[0][0] as string).match(/<item>[\s\S]*?<\/item>/g) ?? [];
  expect(dated).toContain("<pubDate>Fri, 20 Nov 2026 23:00:00 GMT</pubDate>");
  expect(undated).toContain("undated");
  expect(undated).not.toContain("<pubDate>");
});

test("sitemap generation uses the file modification date when publication date is invalid", () => {
  article("invalid-date", '"not-a-date"');
  const file = path.join(fixture, "content/blog/invalid-date.md");
  const mtime = new Date("2026-10-01T00:00:00Z");
  fs.utimesSync(file, mtime, mtime);
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { buildSitemap } = require("../../scripts/generate-sitemap.mjs");
  const sitemap = buildSitemap({
    pagesDir: path.join(originalDirectory, "src/pages"),
    blogDir: path.join(fixture, "content/blog"),
  });
  expect(sitemap).toContain("<loc>https://nirmalhk7.com/blog/invalid-date</loc>\n    <lastmod>2026-10-01</lastmod>");
});
