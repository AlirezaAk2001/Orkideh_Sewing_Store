import prisma from "@/lib/prisma";
import {
  DEFAULT_MAINTENANCE_INFO,
  MAINTENANCE_INFO_KEY,
  MAINTENANCE_SETTING_KEY,
  parseMaintenanceInfo,
  type MaintenanceInfo,
} from "@/lib/maintenance-shared";

export { DEFAULT_MAINTENANCE_INFO, MAINTENANCE_INFO_KEY, MAINTENANCE_SETTING_KEY, parseMaintenanceInfo };
export type { MaintenanceInfo };

// اگر هنوز ردیفی در دیتابیس نباشد، متغیر محیطی MAINTENANCE_MODE مقدار اولیه است (فقط با راه‌اندازی دوبارهٔ سرور عوض می‌شود)
function envDefault() {
  return process.env.MAINTENANCE_MODE === "true";
}

// چند ثانیه کش: پروکسی در هر درخواست مقدار را می‌خواند؛ این کش از کوئری پشت‌سرهم جلوگیری می‌کند
const CACHE_MS = 2000;
let cache: { value: boolean; at: number } | null = null;

// داشبورد باید وضعیت و زمان واقعی آخرین تغییر را ببیند، حتی اگر کش پروکسی هنوز معتبر باشد.
export async function getAdminMaintenance() {
  const rows = await prisma.setting.findMany({
    where: { key: { in: [MAINTENANCE_SETTING_KEY, MAINTENANCE_INFO_KEY] } },
    select: { key: true, value: true, updated_at: true },
    orderBy: { updated_at: "desc" },
  });
  const mode = rows.find(row => row.key === MAINTENANCE_SETTING_KEY);
  const details = rows.find(row => row.key === MAINTENANCE_INFO_KEY);
  const info = details ? parseMaintenanceInfo(JSON.parse(details.value)) : DEFAULT_MAINTENANCE_INFO;
  if (!info || (mode && mode.value !== "true" && mode.value !== "false")) {
    throw new Error("Invalid maintenance settings");
  }
  return {
    on: mode ? mode.value === "true" : envDefault(),
    info,
    updatedAt: rows[0]?.updated_at.toISOString() ?? null,
  };
}

export async function isMaintenanceOn({ strict = false } = {}): Promise<boolean> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  let value = envDefault();
  try {
    const row = await prisma.setting.findUnique({ where: { key: MAINTENANCE_SETTING_KEY } });
    if (row) value = row.value === "true";
  } catch (error) {
    // پاسخ جایگزین هنگام قطع دیتابیس به معنای پایان تعمیرات نیست و نباید کش شود.
    if (strict) throw error;
    console.error("خواندن حالت به‌روزرسانی از دیتابیس ناموفق بود:", error?.message ?? error);
    return value;
  }
  cache = { value, at: Date.now() };
  return value;
}

export async function setMaintenanceOn(on: boolean): Promise<boolean> {
  const value = on ? "true" : "false";
  await prisma.setting.upsert({
    where: { key: MAINTENANCE_SETTING_KEY },
    update: { value, updated_at: new Date() },
    create: { key: MAINTENANCE_SETTING_KEY, value, updated_at: new Date() },
  });
  cache = { value: on, at: Date.now() };
  return on;
}

export async function getMaintenanceInfo({ strict = false } = {}): Promise<MaintenanceInfo> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: MAINTENANCE_INFO_KEY } });
    if (row?.value) {
      const parsed = parseMaintenanceInfo(JSON.parse(row.value));
      if (parsed) return parsed;
    }
  } catch (error) {
    if (strict) throw error;
    console.error("خواندن اطلاعات صفحهٔ به‌روزرسانی از دیتابیس ناموفق بود:", error?.message ?? error);
  }
  return DEFAULT_MAINTENANCE_INFO;
}

export async function setMaintenanceInfo(info: MaintenanceInfo): Promise<MaintenanceInfo> {
  const value = JSON.stringify(info);
  await prisma.setting.upsert({
    where: { key: MAINTENANCE_INFO_KEY },
    update: { value, updated_at: new Date() },
    create: { key: MAINTENANCE_INFO_KEY, value, updated_at: new Date() },
  });
  return info;
}
