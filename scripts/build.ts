import { fileURLToPath } from "node:url";
import { buildProject, measureBundles } from "./bundle.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
if (process.argv.includes("--size")) {
  console.log("| Minify | Tree shaking | Bytes | Gzip bytes |");
  console.log("| --- | --- | ---: | ---: |");
  for (const { minify, treeShaking, bytes, gzip } of await measureBundles(root)) {
    console.log(`| ${minify} | ${treeShaking} | ${bytes} | ${gzip} |`);
  }
} else {
  await buildProject(root, process.argv.includes("--check"));
}
