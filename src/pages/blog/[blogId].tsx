import React from "react";
import dynamic from "next/dynamic";
import ReactMarkdown from "react-markdown";
import atomDark from "react-syntax-highlighter/dist/cjs/styles/prism/atom-dark";
import { BlogInterface } from "@/interfaces/blog";
import Link from "next/link";
import { GetStaticPaths, GetStaticProps, InferGetStaticPropsType } from "next";
import { loadBlogMarkdownFile, loadBlogMarkdownFiles } from "@/util/loadMarkdown";
import { DefaultPageProps } from "../_app";
import { PageHero, PageSection, editorialStyles as styles } from "@/components/Site/Editorial";
import Image from "next/image";
import BlogShare from "@/components/Blog/BlogShare";
import articleStyles from "@/components/Blog/article.styles";
import { openGraphImage } from "@/util/openGraph";
import { markdownHeadings } from "@/util/markdownHeadings";

const BLOG_SEO_TITLES: Record<string, string> = {
  homelab_architect: "Planning a Reliable Homelab Architecture",
  homelab_hypervisors: "Proxmox and Hypervisors for Homelabs",
};

const SyntaxHighlighter = dynamic(
  () => import("react-syntax-highlighter").then((mod) => mod.Prism),
  { ssr: false }
);

interface BlogTemplatePageProps extends DefaultPageProps {
  current: BlogInterface;
}

export const getStaticPaths: GetStaticPaths = async () => {
  const blogs = loadBlogMarkdownFiles({
    getContent: false,
    getExcerpt: false,
  });

  const paths = blogs.map((file) => {
    return {
      params: {
        blogId: file.slug,
      },
    };
  });

  return {
    paths,
    fallback: false, // false or "blocking"
  };
};

export const getStaticProps: GetStaticProps<BlogTemplatePageProps> = async (
  context
) => {
  const blogId = context.params?.blogId as string;
  const currentBlog = loadBlogMarkdownFile(blogId);
  if (currentBlog.frontmatter.draft === true) return { notFound: true };

  const { date, tags, title } = currentBlog.frontmatter;
  const description = currentBlog.frontmatter.description || "Notes from the work. The Blue Green Manual.";
  const seoTitle = BLOG_SEO_TITLES[blogId] || title;

  return {
    props: {
      current: currentBlog,
      pageMetadata: {
        enableWrap: true,
        seoMetadata: {
          title: seoTitle,
          description,
          canonical: `https://nirmalhk7.com/blog/${blogId}`,
          openGraph: {
            type: "article",
            url: `https://nirmalhk7.com/blog/${blogId}`,
            article: {
              ...(date ? { publishedTime: date } : {}),
              authors: ["Nirmal Khedkar"],
              ...(tags ? { tags } : {}),
            },
            images: [openGraphImage(seoTitle, description, "article")],
          },
        },
      },
    },
  };
};

const BlogTemplate = ({
  current,
}: InferGetStaticPropsType<typeof getStaticProps>) => {
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": "https://nirmalhk7.com",
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Blog",
        "item": "https://nirmalhk7.com/blog",
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": current.frontmatter?.title || "Post",
        "item": `https://nirmalhk7.com/blog/${current.slug}`,
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          "@id": `https://nirmalhk7.com/blog/${current.slug}#article`,
          mainEntityOfPage: `https://nirmalhk7.com/blog/${current.slug}`,
          headline: current.frontmatter?.title,
          description: current.frontmatter?.description,
          datePublished: current.frontmatter?.date || undefined,
          image: current.frontmatter?.img ? new URL(current.frontmatter.img, "https://nirmalhk7.com").href : undefined,
          author: {
            "@type": "Person",
            "@id": "https://nirmalhk7.com/#person",
            name: "Nirmal Khedkar",
            url: "https://nirmalhk7.com",
          },
        }).replace(/</g, "\\u003c"),
      }} />
      <main className={styles.page}>
        <PageHero
          variant="article"
          eyebrow="The Blue Green Manual / Article"
          title={current.frontmatter?.title || "Article"}
          description={current.frontmatter?.description}
          image={current.frontmatter?.img}
          imageAlt={`Cover image for ${current.frontmatter?.title || "this article"}`}
          compact
        >
          <Link href="/blog">← All writing</Link>
        </PageHero>
        <PageSection>
          <div className={articleStyles.articleColumn}>
            <div className={articleStyles.articleMeta}>
              <span>{current.frontmatter?.date}</span>
              <span>{current.frontmatter?.category?.join(" / ")}</span>
              <span>By Nirmal Khedkar</span>
            </div>
            <div data-analytics-exposure={current.slug} data-analytics-reading="true">
              <ReactMarkdown
                className={articleStyles.articleBody}
                components={{
                  ...markdownHeadings,
                  code({ inline, className, children, ...props }) {
                    const match = /language-(\w+)/.exec(className || "");
                    return !inline && match ? (
                      <SyntaxHighlighter
                        {...props}
                        // eslint-disable-next-line react/no-children-prop
                        children={String(children).replace(/\n$/, "")}
                        style={atomDark}
                        language={match[1]}
                        PreTag="div"
                      />
                    ) : <code {...props} className={className}>{children}</code>;
                  },
                  img({ src, alt }) {
                    return (
                      <span className={articleStyles.articleImage}>
                        <Image src={src || ""} alt={alt || "Article image"} fill sizes="(max-width: 767px) calc(100vw - 44px), 736px" />
                      </span>
                    );
                  },
                }}
              >
                {current.content || ""}
              </ReactMarkdown>
            </div>
            <div className={articleStyles.articleFooter}>
              <p>Share this article</p>
              <BlogShare slug={current.slug} title={current.frontmatter?.title || "Article"} />
              <ul className={styles.tagList} aria-label="Article tags">
                {current.frontmatter?.tags?.map((tag) => <li key={tag}>{tag}</li>)}
              </ul>
              <Link href="/blog" className={styles.textLink}>Read all writing <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
        </PageSection>
      </main>
    </>
  );
};

export default BlogTemplate;
