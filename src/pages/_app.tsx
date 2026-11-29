import React from "react";
import dynamic from "next/dynamic";
import { AnalyticsProvider } from "@/components/Analytics/AnalyticsProvider";

import "@/assets/css/tailwind.css";
import "@/assets/css/reveal.css";
import "@fortawesome/fontawesome-svg-core/styles.css";
import { config } from "@fortawesome/fontawesome-svg-core";

import type { AppProps, NextWebVitalsMetric } from "next/app";
import { DefaultSeo, NextSeo, NextSeoProps } from "next-seo";
import Navbar from "@/elements/navbar";
import portfolioStyles from "@/components/Home/portfolio.styles";
import { useAnalytics } from "@/hooks/useAnalytics";
import { trackWebVital } from "@/util/analytics";
import { AnimatePresence, LazyMotion, domAnimation, m, useReducedMotion } from "framer-motion";
import { useRouter } from "next/router";
import { openGraphImage } from "@/util/openGraph";

// Dynamic imports for performance
const FooterSection = dynamic(() => import("@/components/Footer/footerSection"));
const CommandPalette = dynamic(() => import("@/components/UI/CommandPalette"), { ssr: false });
const ContactBand = dynamic(() => import("@/components/Site/Editorial").then((module) => module.ContactBand));

config.autoAddCss = false;

export interface DefaultPageProps {
  pageMetadata: {
    enableWrap: boolean,
    layoutVariant?: "portfolio",
    seoMetadata: NextSeoProps
  }
}

interface CustomAppProps extends AppProps {
  pageProps: DefaultPageProps;
}

export default function App({ Component, pageProps }: CustomAppProps) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const isResume = router.pathname === "/resume";

  useAnalytics();

  return (
    <LazyMotion features={domAnimation}>
    <div className="min-h-screen">
      {!isResume && <CommandPalette />}
      <DefaultSeo
        defaultTitle="Nirmal Khedkar | Software Engineer"
        description="Nirmal Khedkar builds backend services, infrastructure, and products across the stack."
        openGraph={{
          type: "website",
          locale: "en_US",
          url: "https://nirmalhk7.com",
          siteName: "Nirmal Khedkar",
          images: [openGraphImage("Built for the real world.", "Product thinking. Engineering depth.", "home")],
        }}
        additionalMetaTags={[
          {
            name: "theme-color",
            content: "#f5f2eb",
          },
          {
            name: "msapplication-TileColor",
            content: "#000000",
          },
        ]}
        additionalLinkTags={[
          {
            rel: "icon",
            href: "/favicon.ico",
          },
          {
            rel: "apple-touch-icon",
            href: "/favicon.ico",
            sizes: "180x180",
          },
          { rel: "me", href: "https://fosstodon.org/@nirmalhk7" },
          {
            rel: "alternate",
            type: "application/rss+xml",
            href: "https://nirmalhk7.com/api/rss",
          },
          {
            rel: "manifest",
            href: "/manifest.json",
          },
        ]}
        twitter={{
          cardType: "summary_large_image",
          handle: "@nirmalhk7",
          site: "@nirmalhk7",
        }}
        titleTemplate="%s | Nirmal Khedkar"
      />
      <AnalyticsProvider hideBanner={isResume} />
      {pageProps.pageMetadata ? (
        <div key="page-content" className={portfolioStyles.shell}>
          {pageProps.pageMetadata.seoMetadata ? (
            <NextSeo {...pageProps.pageMetadata.seoMetadata} />
          ) : null}
          {pageProps.pageMetadata.enableWrap ? <Navbar variant="portfolio" /> : null}
          {renderPage({ Component, pageProps, router, shouldReduceMotion })}
        </div>
      ) : null}
    </div>
    </LazyMotion>
  );
}

interface PageLayoutProps extends Pick<CustomAppProps, "Component" | "pageProps"> {
  router: ReturnType<typeof useRouter>;
  shouldReduceMotion: boolean | null;
}

function renderPage({ Component, pageProps, router, shouldReduceMotion }: PageLayoutProps) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.div
        data-analytics-page={router.asPath.split("?")[0].split("#")[0]}
        key={router.pathname}
        initial={shouldReduceMotion ? { opacity: 0.8 } : { clipPath: "inset(0 0 0 100%)" }}
        animate={{ clipPath: "inset(0 0 0 0)", opacity: 1 }}
        exit={shouldReduceMotion ? { opacity: 0.8 } : { clipPath: "inset(0 100% 0 0)" }}
        transition={{ duration: shouldReduceMotion ? 0.1 : 0.34, ease: [0.76, 0, 0.24, 1] }}
      >
        <Component {...pageProps} />
        {pageProps.pageMetadata.enableWrap && router.pathname !== "/" ? <ContactBand /> : null}
        {pageProps.pageMetadata.enableWrap ? <FooterSection /> : null}
      </m.div>
    </AnimatePresence>
  );
}

export function reportWebVitals(metric: NextWebVitalsMetric) {
  trackWebVital(metric);
}
