import { PrismaClient } from "@prisma/client";
import { seedDatabaseUrl } from "../lib/databaseUrl.mts";

const prisma = new PrismaClient({ datasourceUrl: seedDatabaseUrl() });

async function main() {
  await prisma.setting.upsert({
    where: { key: "logo_url" },
    update: { value: "/image/orkideh-logo.svg" },
    create: { key: "logo_url", value: "/image/orkideh-logo.svg", updated_at: new Date(), background_image: "/image/orkideh-logo.svg" }
  });
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());
