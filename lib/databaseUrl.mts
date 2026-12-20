// هر محیط فقط به دیتابیس خودش وصل می‌شود؛ نبودن تنظیمات مقصد نباید به اتصال به مبدأ منجر شود.
export function databaseUrl(production: boolean) {
  const key = production ? "PRODUCTION_DATABASE_URL" : "DATABASE_URL";
  const value = process.env[key];
  const name = production ? "orkideh_prod" : "orkideh_store";
  const url = value && URL.canParse(value) ? new URL(value) : null;
  if (!url || !["postgres:", "postgresql:"].includes(url.protocol) ||
      url.pathname !== "/" + name || url.searchParams.getAll("schema").some(s => s !== "public")) {
    throw new Error(`${key} must point to the PostgreSQL database ${name} (public schema).`);
  }
  return value;
}

export function seedDatabaseUrl() {
  if (process.env.NODE_ENV === "production") throw new Error("Development seeds are disabled in production.");
  return databaseUrl(false);
}
