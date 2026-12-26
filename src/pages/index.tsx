import React from "react";
import path from "path";
import { GetStaticProps } from "next";
import HomePage from "@/components/Home/HomePage";
import {
  CourseInterface,
  MembershipInterface,
  ProfilesInterface,
  SkillsInterface,
  WorkExperienceInterface,
} from "@/interfaces";
import type { FeaturedProjectEntry, ProjectFrontmatterInterface } from "@/interfaces/projects";
import { DefaultPageProps } from "./_app";
import loadYaml from "@/util/loadYaml";
import { loadBlogMarkdownFiles, loadMarkdownFile } from "@/util/loadMarkdown";
import { selectedProjects } from "@/util/projectCuration";
import { openGraphImage } from "@/util/openGraph";

interface IndexPageProps extends DefaultPageProps {
  collegeCourses: CourseInterface[];
  onlineCourses: CourseInterface[];
  skills: SkillsInterface[];
  cv: ProfilesInterface[];
  membership: MembershipInterface[];
  workexperience: WorkExperienceInterface[];
  projects: FeaturedProjectEntry[];
  recentPosts: Array<{ slug: string; title: string }>;
}

const featuredProjectCopy: Record<string, string> = {
  atskit: "A Python toolkit that streams job listings from public applicant tracking system APIs.",
  "k8-autoscaler": "A Kubernetes autoscaler that uses historical traffic patterns to plan resource capacity.",
  scholarhub: "A research and collaboration portal for NIT students. Nirmal contributed all frontend work.",
  MedicalVR: "A browser project using HTML, JavaScript, and WebGL.",
};

export default function IndexPage({
  projects,
  recentPosts,
  workexperience,
  onlineCourses,
  collegeCourses,
  membership,
  skills,
  cv,
}: IndexPageProps) {
  const personSchema = {
    "@id": "https://nirmalhk7.com/#person",
    "@type": "Person",
    name: "Nirmal Khedkar",
    jobTitle: "AI Engineer",
    knowsAbout: ["AI agent orchestration", "Voice agents", "Backend infrastructure"],
    url: "https://nirmalhk7.com",
    alumniOf: [
      {
        "@type": "EducationalOrganization",
        name: "National Institute of Technology Karnataka, Surathkal",
      },
      {
        "@type": "EducationalOrganization",
        name: "University of Colorado Boulder",
      },
    ],
    sameAs: cv.map((profile) => profile.url).filter((url) => /^https?:\/\//.test(url)),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "ProfilePage",
          url: personSchema.url,
          mainEntity: personSchema,
        }).replace(/</g, "\\u003c") }}
      />
      <HomePage
        projects={projects}
        recentPosts={recentPosts}
        workexperience={workexperience}
        onlineCourses={onlineCourses}
        collegeCourses={collegeCourses}
        membership={membership}
        skills={skills}
        profiles={cv}
      />
    </>
  );
}

export const getStaticProps: GetStaticProps<IndexPageProps> = async () => {
  const contentDir = path.join(process.cwd(), "content", "yml");
  const featuredProjectSlugs = ["k8-autoscaler", "atskit", "scholarhub", "MedicalVR"];
  const projects = featuredProjectSlugs.map((slug) => {
    const projectPath = path.join(process.cwd(), "content", "projects", `${slug}.md`);
    try {
      loadMarkdownFile<ProjectFrontmatterInterface>(projectPath, slug, {
        getContent: false,
        getExcerpt: false,
      });
      return {
        slug,
        frontmatter: {
          title: selectedProjects[slug].title,
          tags: selectedProjects[slug].tags,
          summary: featuredProjectCopy[slug],
        },
      };
    } catch (error) {
      throw new Error(`Homepage featured project "${slug}" could not be loaded from ${projectPath}: ${String(error)}`);
    }
  });

  const allCourses = loadYaml<CourseInterface[]>(path.join(contentDir, "courses.yaml"));
  return {
    props: {
      collegeCourses: allCourses.filter((course) => !course.provider),
      onlineCourses: allCourses.filter((course) => course.provider),
      skills: loadYaml<SkillsInterface[]>(path.join(contentDir, "skills.yaml")),
      cv: loadYaml<ProfilesInterface[]>(path.join(contentDir, "profiles.yaml")),
      membership: loadYaml<MembershipInterface[]>(path.join(contentDir, "memberships.yaml")),
      workexperience: loadYaml<WorkExperienceInterface[]>(path.join(contentDir, "workexperiences.yaml")),
      projects,
      recentPosts: loadBlogMarkdownFiles({ getContent: false, getExcerpt: false }).slice(0, 2)
        .map(({ slug, frontmatter }) => ({ slug, title: frontmatter.title })),
      pageMetadata: {
        enableWrap: true,
        layoutVariant: "portfolio",
        seoMetadata: {
          title: "AI Engineer Specializing in Backend Systems",
          description: "Nirmal Khedkar builds AI agents and backend systems. Explore Whirlwind and his work at Visa and ZOLL. Open to full-time and contract AI engineering roles.",
          canonical: "https://nirmalhk7.com",
          openGraph: {
            type: "website",
            url: "https://nirmalhk7.com",
            images: [openGraphImage("I build AI agents and backend systems.", "Nirmal Khedkar | Whirlwind, Visa and ZOLL", "home")],
          },
        },
      },
    },
  };
};
