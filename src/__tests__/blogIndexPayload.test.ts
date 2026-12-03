import { getStaticProps } from "@/pages/blog";
import { loadBlogMarkdownFiles } from "@/util/loadMarkdown";

test("publishes the complete archive with only the fields used on the index", async () => {
  const result = await getStaticProps({});
  if (!("props" in result)) throw new Error("Missing blog index props");
  const { blogs, blogsMiniInformation } = await result.props;
  const source = loadBlogMarkdownFiles();
  const [latest] = source;
  expect(blogs).toHaveLength(1);
  expect(blogs[0].slug).toBe(latest.slug);
  expect(blogs[0].excerpt).toBe(latest.excerpt);
  expect(blogsMiniInformation.map(({ slug }) => slug)).toEqual(source.map(({ slug }) => slug));

  for (const [post, raw] of [
    [blogs[0], latest] as const,
    ...blogsMiniInformation.map((entry, index) => [entry, source[index]] as const),
  ]) {
    expect(Object.keys(post).sort()).toEqual(["excerpt", "frontmatter", "slug"]);
    expect(post.frontmatter).toEqual({
      title: raw.frontmatter.title,
      category: raw.frontmatter.category,
      date: raw.frontmatter.date,
      img: raw.frontmatter.img,
    });
  }
  expect(blogsMiniInformation.map(({ excerpt }) => excerpt)).toEqual(
    source.map(({ frontmatter, excerpt }) => frontmatter.description || excerpt || "")
  );
});
