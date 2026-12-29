import { build as esbuild } from "esbuild";
import { build as viteBuild } from "vite";
import { cp, rm, readFile, copyFile, writeFile } from "fs/promises";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { poseRuntimePath } from "../client/src/lib/local-pose";

const require = createRequire(import.meta.url);

// server deps to bundle to reduce openat(2) syscalls
// which helps cold start times
const allowlist = [
  "@google/generative-ai",
  "axios",
  "connect-pg-simple",
  "cors",
  "date-fns",
  "drizzle-orm",
  "drizzle-zod",
  "express",
  "express-rate-limit",
  "express-session",
  "jsonwebtoken",
  "memorystore",
  "multer",
  "nanoid",
  "nodemailer",
  "openai",
  "passport",
  "passport-local",
  "pg",
  "stripe",
  "uuid",
  "ws",
  "xlsx",
  "zod",
  "zod-validation-error",
];

async function buildAll() {
  await rm("dist", { recursive: true, force: true });

  console.log("building client...");
  await viteBuild();
  // Give the service worker a new public cache when the compiled shell changes.
  const html = await readFile("dist/public/index.html");
  const shellVersion = createHash("sha256").update(html).digest("hex").slice(0, 12);
  const workerPath = "dist/public/sw.js";
  const worker = await readFile(workerPath, "utf8");
  await writeFile(workerPath, worker.replace("dw-cache-v3", `dw-cache-v3-${shellVersion}`));


  const visionWasm = join(dirname(require.resolve("@mediapipe/tasks-vision")), "wasm");
  const visionAssets = join("dist/public", poseRuntimePath);
  await cp(visionWasm, visionAssets, { recursive: true });
  if (process.env.DWAI_POSE_MODEL_PATH) {
    await copyFile(process.env.DWAI_POSE_MODEL_PATH, join(visionAssets, "pose.task"));
  }

  console.log("building server...");
  const pkg = JSON.parse(await readFile("package.json", "utf-8"));
  const allDeps = [
    ...Object.keys(pkg.dependencies || {}),
    ...Object.keys(pkg.devDependencies || {}),
  ];
  const externals = allDeps.filter((dep) => !allowlist.includes(dep));

  await esbuild({
    entryPoints: ["server/index.ts"],
    platform: "node",
    bundle: true,
    format: "cjs",
    outfile: "dist/index.cjs",
    define: {
      "process.env.NODE_ENV": '"production"',
    },
    minify: true,
    external: externals,
    logLevel: "info",
  });
  // connect-pg-simple resolves table.sql relative to its runtime __dirname.
  // Bundling moves that directory to dist; preserve the package's SQL asset
  // so the first authenticated session can create its table in a fresh DB.
  await copyFile(join(dirname(require.resolve("connect-pg-simple")), "table.sql"), "dist/table.sql");
}

buildAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
