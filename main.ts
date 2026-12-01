// Copies POST.json from this repository into the output directory the house reads,
// and prints the post's address so a run leaves a visible trace of what it copied.
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

type Post = { url?: string };

const repo = resolve(process.env.MAKEFUN_BOT_DIR ?? ".");
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "./out");
const src = join(repo, "POST.json");

const post = JSON.parse(readFileSync(src, "utf8")) as Post;
const url = String(post.url ?? "");

// the placeholder address is an id of 0: refuse it loudly instead of shipping it
if (!/^https:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/[^/\s]+\/status\/[1-9]\d*/.test(url)) {
  console.error(`POST.json still holds the placeholder (${JSON.stringify(url)}).`);
  console.error("Put the real post's address in it, then run this again.");
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
copyFileSync(src, join(outDir, "POST.json"));
console.log(url);
