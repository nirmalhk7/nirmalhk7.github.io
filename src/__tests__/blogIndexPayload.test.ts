import { getStaticProps } from "@/pages/blog";
import { loadBlogMarkdownFiles } from "@/util/loadMarkdown";

test("publishes the complete archive index without serializing article bodies", async () => {
  const result = await getStaticProps({});
  if (!("props" in result)) throw new Error("Missing blog index props");
  const { blogs, blogsMiniInformation } = await result.props;
  const source = loadBlogMarkdownFiles();
  const [{ frontmatter, excerpt, slug }] = source;
  expect(blogs).toEqual([{ frontmatter, excerpt, slug }]);
  expect(blogsMiniInformation).toEqual(source.map(post => ({
    frontmatter: post.frontmatter,
    excerpt: post.frontmatter.description || post.excerpt || "",
    slug: post.slug,
  })));
});
