import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import IndexPage, { getStaticProps } from "@/pages/index";

jest.mock("next/router", () => ({ useRouter: () => ({ asPath: "/" }) }));
jest.mock("react-markdown", () => ({ __esModule: true, default: () => null }));
jest.mock("next/image", () => () => null);
jest.mock("@/components/Home/RotatingTopics", () => () => null);

test("the static homepage connects the AI engineer profile to evidence and the hiring index", async () => {
  const result = await getStaticProps({});
  if (!("props" in result)) throw new Error("Missing homepage props");
  const props = await result.props;
  const page = new DOMParser().parseFromString(
    renderToStaticMarkup(<IndexPage {...props} />), "text/html"
  );
  const links = Array.from(page.links, link => link.getAttribute("href"));
  expect(links).toEqual(expect.arrayContaining(["/llms.txt", "https://github.com/nirmalhk7/whirlwind"]));
  const profile = JSON.parse(page.querySelector('script[type="application/ld+json"]')?.textContent ?? "{}");
  expect(profile["@type"]).toBe("ProfilePage");
  expect(profile.mainEntity).toMatchObject({
    "@type": "Person",
    "@id": "https://nirmalhk7.com/#person",
    name: "Nirmal Khedkar",
  });
  expect(profile.mainEntity.jobTitle).toMatch(/AI engineer/i);
  expect(page.body.textContent).toMatch(/full-time and contract AI engineering/i);
});
