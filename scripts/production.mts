import { execFileSync } from "node:child_process";
import { constants, copyFileSync, lstatSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { PrismaClient, Prisma } from "@prisma/client";
import { databaseUrl } from "../lib/databaseUrl.mts";

const targetUrl = databaseUrl(true);
const target = new PrismaClient({ datasourceUrl: targetUrl });

function migrate() {
  execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: targetUrl },
    stdio: "inherit",
  });
}

async function readStore() {
  const source = new PrismaClient({ datasourceUrl: databaseUrl(false) });
  try {
    const [admins, categories, products, banners] = await source.$transaction([
      source.user.findMany({ where: { is_admin: true }, take: 2 }),
      source.category.findMany(),
      source.product.findMany(),
      source.banner.findMany(),
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    const [admin] = admins;
    if (admins.length !== 1 || !admin.is_verified || !admin.password_hash) {
      throw new Error("Expected one verified administrator with a password.");
    }
    return { admin, categories, products, banners };
  } finally {
    await source.$disconnect();
  }
}

// Only copy files referenced by approved records. Never share a writable directory with development.
function copyMedia(store: Awaited<ReturnType<typeof readStore>>) {
  const refs = [
    store.admin.profileImageUrl,
    ...store.categories.map(c => c.image),
    ...store.products.flatMap(p => [p.image, ...p.images, p.video]),
    ...store.banners.map(b => b.img),
  ];
  const source = resolve(process.env.DEV_UPLOAD_DIR || "uploads");
  const dest = resolve(process.env.UPLOAD_DIR || "uploads-production");
  if (source === dest) throw new Error("Use a separate production upload directory.");
  const names = new Set<string>();
  for (const ref of refs) {
    if (!ref?.startsWith("/uploads/")) continue;
    const name = ref.slice("/uploads/".length);
    if (!/^[a-z0-9]{6,12}-[a-f0-9]{16}\.(jpg|png|webp|avif|mp4|webm)$/.test(name) ||
        !lstatSync(join(source, name)).isFile()) throw new Error("Invalid upload reference.");
    names.add(name);
  }
  mkdirSync(dest, { recursive: true });
  if (readdirSync(dest).length) throw new Error("Production upload directory must be empty.");
  for (const name of names) copyFileSync(join(source, name), join(dest, name), constants.COPYFILE_EXCL);
  return names.size;
}

async function prepare() {
  const [{ count }] = await target.$queryRaw<{ count: number }[]>`
    SELECT count(*)::int AS count FROM pg_tables WHERE schemaname = 'public'
  `;
  if (count !== 0) throw new Error("Destination is not empty. Refusing to overwrite an existing store.");
  const store = await readStore();
  const { admin, categories, products, banners } = store;
  const media = copyMedia(store);
  migrate();

  await target.$transaction(async tx => {
    // This historical migration seeds five FAQs even on a fresh install. Keep its checksum intact.
    const seed = readFileSync("prisma/migrations/20261204120000_assistant_rules/migration.sql", "utf8").replaceAll("\r\n", "\n");
    const faqs = await tx.assistantFaq.findMany();
    if (faqs.length !== 5 || faqs.some(f => f.hits || f.createdAt.getTime() !== f.updatedAt.getTime() ||
        ![f.question, f.keywords, f.answer].every(text => seed.includes(text.replaceAll("\r\n", "\n"))))) {
      throw new Error("Unexpected FAQ data. Import cancelled.");
    }
    await tx.assistantFaq.deleteMany({ where: { id: { in: faqs.map(f => f.id) } } });
    await tx.user.create({ data: admin });
    await tx.category.createMany({ data: categories });
    await tx.product.createMany({ data: products });
    await tx.banner.createMany({ data: banners });

    // Preserve IDs (including existing product links) without colliding on the next insert.
    for (const [table, rows] of [["User", [admin]], ["Category", categories], ["Product", products], ["Banner", banners]] as const) {
      if (!rows.length) continue;
      const last = rows.reduce((max, row) => Math.max(max, row.id), 0);
      await tx.$queryRaw`SELECT setval(pg_get_serial_sequence(${'"' + table + '"'}, 'id'), ${last}::bigint)`;
    }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  console.log({ admins: 1, categories: categories.length, products: products.length, banners: banners.length, media });
}

try {
  if (process.argv[2] === "prepare") {
    await prepare();
  } else if (process.argv[2] === "migrate") {
    if (!await target.user.count({ where: { is_admin: true, is_verified: true } })) {
      throw new Error("Restore the prepared store before applying upgrades.");
    }
    migrate();
  } else {
    throw new Error("Expected prepare or migrate.");
  }
} catch (error) {
  // Prisma diagnostics can contain the complete row, including the administrator's hash.
  console.error(error instanceof Error && error.constructor === Error ? error.message : "Database operation failed.", error?.code || "");
  process.exitCode = 1;
} finally {
  await target.$disconnect();
}
