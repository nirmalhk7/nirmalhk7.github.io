
import React from "react";
import LatestBlogSection from "@/components/Blog/latestBlogSection";
import BlogListSection from "@/components/Blog/blogListSection";
import Link from "next/link";
import { PageHero, PageSection, editorialStyles as styles } from "@/components/Site/Editorial";
import { GetStaticProps } from "next";
import { loadBlogMarkdownFiles } from "@/util/loadMarkdown";
import { DefaultPageProps } from "./_app";
import type { BlogFrontmatterInterface, BlogMiniInterface } from "@/interfaces/blog";
import blogWallpaper from "@/assets/images/datacenter.jpg";
import { openGraphImage } from "@/util/openGraph";

interface BlogPageProps extends DefaultPageProps {
  blogs: BlogMiniInterface[];
  blogsMiniInformation: BlogMiniInterface[];
}

const Blog = ({ blogs, blogsMiniInformation }: BlogPageProps) => {
  const latestBlog = blogs[0];
  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": "The Blue Green Manual",
    "description": "Practical articles by Nirmal Khedkar about production engineering, homelabs, Kubernetes, GitOps, infrastructure reliability, and software systems.",
    "url": "https://nirmalhk7.com/blog",
    "hasPart": blogsMiniInformation.map((blog) => ({
      "@type": "BlogPosting",
      "@id": `https://nirmalhk7.com/blog/${blog.slug}#article`,
      "headline": blog.frontmatter?.title || "",
      "description": blog.excerpt || blog.frontmatter?.description || "",
      "url": `https://nirmalhk7.com/blog/${blog.slug}`,
      "datePublished": blog.frontmatter?.date || "",
      "author": {
        "@type": "Person",
        "@id": "https://nirmalhk7.com/#person",
        "url": "https://nirmalhk7.com",
        "name": "Nirmal Khedkar",
      },
    })),
  };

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
    ],
  };

  return (
    <main className={styles.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <PageHero
        eyebrow="Writing / The Blue Green Manual"
        title="The Blue Green Manual"
        description="Named after the blue-green deployment process. A place for my notes on backend systems, infrastructure, homelabs, and the decisions behind them."
        image={blogWallpaper}
        imageAlt="Rows of servers in a data center"
      >
        {latestBlog && <Link href="#blog-first">Explore the writing <span aria-hidden="true">↓</span></Link>}
      </PageHero>
      {latestBlog ? (
        <>
          <LatestBlogSection {...latestBlog} />
          <BlogListSection blogItems={blogsMiniInformation} />
        </>
      ) : (
        <PageSection><p>No articles have been published yet.</p></PageSection>
      )}
    </main>
  );
};

function listFrontmatter({ title, category, date, img }: BlogFrontmatterInterface): BlogMiniInterface["frontmatter"] {
  return {
    title,
    ...(category !== undefined && { category }),
    ...(date !== undefined && { date }),
    ...(img !== undefined && { img }),
  };
}

export const getStaticProps: GetStaticProps<BlogPageProps> = async () => {
  const blogDetail = loadBlogMarkdownFiles({ getContent: false, getExcerpt: true });

  const miniBlogInformation = blogDetail.map(({ frontmatter, slug, excerpt }) => ({
    frontmatter: listFrontmatter(frontmatter),
    slug,
    excerpt: frontmatter.description || excerpt || "",
  }));
  const blogs = blogDetail.slice(0, 1).map(({ frontmatter, slug, excerpt }) => ({
    frontmatter: listFrontmatter(frontmatter),
    slug,
    excerpt,
  }));
  return {
    props: {
      blogs,
      blogsMiniInformation: miniBlogInformation,
      pageMetadata: {
        enableWrap: true,
        seoMetadata: {
          title: "The Blue Green Manual",
          description:
            "Practical articles by Nirmal Khedkar about production engineering, homelabs, Kubernetes, GitOps, infrastructure reliability, and software systems.",
          canonical: "https://nirmalhk7.com/blog",
          openGraph: {
            type: "website",
            url: `https://nirmalhk7.com/blog`,
            images: [openGraphImage("The Blue Green Manual", "The Blue Green Manual. Systems, homelabs, and lessons learned.", "writing")],
          },
        },
      },
    },
  };
};
export default Blog;
