import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

export function readPublishedBlogFiles(directory) {
  let filenames;
  try {
    filenames = fs.readdirSync(directory);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }

  return filenames
    .filter((filename) => filename.endsWith(".md"))
    .map((filename) => {
      const filePath = path.join(directory, filename);
      const markdown = matter(fs.readFileSync(filePath, "utf8"));
      return { slug: filename.slice(0, -3), filePath, markdown };
    })
    .filter(({ markdown }) => markdown.data.draft !== true);
}
