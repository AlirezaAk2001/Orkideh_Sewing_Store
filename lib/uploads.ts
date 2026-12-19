// تصویرهای آپلودشدهٔ ادمین (فقط سمت سرور). فایل‌ها در پوشهٔ UPLOAD_DIR (پیش‌فرض uploads/ کنار پروژه، بیرون از public) ذخیره می‌شوند
// و از مسیر /uploads/<نام> (app/uploads/[name]/route.js) سرو می‌شوند؛ نکست فایل‌هایی را که بعد از build به public اضافه شوند سرو نمی‌کند.
// این پوشه مثل دیتابیس باید پشتیبان‌گیری شود و روی سرور پایدار باشد (روی هاست‌های فقط‌خواندنی مثل ورسل کار نمی‌کند).

import fs from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import prisma from "@/lib/prisma";
import { UPLOADS_PREFIX } from "@/lib/productImages";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_FILES_PER_REQUEST = 10;

// نام فایل ذخیره‌شده همیشه از این الگو می‌آید؛ هر نام دیگری (مسیر بالا رفتن، پسوند اجرایی، ...) اصلاً به دیسک نمی‌رسد
const NAME_PATTERN = /^[a-z0-9]{6,12}-[a-f0-9]{16}\.(jpg|png|webp|avif|mp4|webm)$/;
const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", mp4: "video/mp4", webm: "video/webm" };

// turbopackIgnore: مسیر در زمان اجرا از env/cwd می‌آید؛ بدون این، Turbopack هنگام build کل پروژه را «ردیابی» و در خروجی سرور می‌گذارد
export const uploadDir = () =>
  process.env.UPLOAD_DIR ? path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR) : path.join(/*turbopackIgnore: true*/ process.cwd(), "uploads");
const filePath = (name) => path.join(/*turbopackIgnore: true*/ uploadDir(), name);

// نوع تصویر از خود بایت‌ها تشخیص داده می‌شود، نه از پسوند یا Content-Type که کاربر می‌فرستد. SVG عمداً پذیرفته نمی‌شود (می‌تواند اسکریپت داشته باشد)
export function detectImageType(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpg";
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buffer.toString("latin1", 0, 4) === "RIFF" && buffer.toString("latin1", 8, 12) === "WEBP") return "webp";
  if (buffer.toString("latin1", 4, 8) === "ftyp" && ["avif", "avis"].includes(buffer.toString("latin1", 8, 12))) return "avif";
  return null;
}

// اندازهٔ تصویر ({ width, height }) فقط از سرایند فایل (بدون رمزگشایی تصویر)؛ ناخوانا: null.
// برای جلوی «بمب رمزگشایی» است: فایلی چند صد کیلوبایتی می‌تواند ده‌ها هزار پیکسل عرض داشته باشد و مرورگر بیننده را سنگین کند
export function imageDimensions(buffer) {
  const type = detectImageType(buffer);
  try {
    if (type === "png") return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
    if (type === "webp") {
      const chunk = buffer.toString("latin1", 12, 16);
      if (chunk === "VP8 ") return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
      if (chunk === "VP8L") {
        const bits = buffer.readUInt32LE(21);
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
      }
      if (chunk === "VP8X") return { width: buffer.readUIntLE(24, 3) + 1, height: buffer.readUIntLE(27, 3) + 1 };
      return null;
    }
    if (type === "jpg") {
      let offset = 2;
      while (offset + 9 < buffer.length) {
        if (buffer[offset] !== 0xff) {
          offset += 1;
          continue;
        }
        const marker = buffer[offset + 1];
        if (marker === 0xff) {
          offset += 1;
          continue;
        }
        // SOF0..SOF15 (به‌جز DHT، JPG و DAC) اندازه را دارند
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
          return { width: buffer.readUInt16BE(offset + 7), height: buffer.readUInt16BE(offset + 5) };
        }
        if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) offset += 2;
        else offset += 2 + buffer.readUInt16BE(offset + 2);
      }
    }
  } catch {
    return null;
  }
  return null;
}

// نوع ویدیو هم از خود بایت‌ها: "mp4" یا "webm"، وگرنه null. MP4 باید سرایند ftyp با یکی از برندهای رایج MP4 داشته باشد (MOV و بقیه رد می‌شوند چون در همهٔ مرورگرها پخش نمی‌شوند)
// و WebM سرایند EBML با DocType «webm» (فایل Matroska عمومی .mkv رد می‌شود)
const MP4_BRANDS = ["isom", "iso2", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "dash", "mmp4", "msnv"];
export function detectVideoType(buffer) {
  if (!buffer || buffer.length < 16) return null;
  if (buffer.toString("latin1", 4, 8) === "ftyp" && MP4_BRANDS.includes(buffer.toString("latin1", 8, 12))) return "mp4";
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3 && buffer.toString("latin1", 0, Math.min(buffer.length, 64)).includes("webm")) return "webm";
  return null;
}

async function saveBuffer(buffer, ext) {
  const name = `${Date.now().toString(36)}-${crypto.randomBytes(8).toString("hex")}.${ext}`;
  await fs.mkdir(uploadDir(), { recursive: true });
  await fs.writeFile(filePath(name), buffer, { flag: "wx" });
  return { name, url: `${UPLOADS_PREFIX}${name}` };
}

// فایل را ذخیره می‌کند و { name, url } برمی‌گرداند؛ نوع نامعتبر: null
export async function saveUpload(buffer) {
  const ext = detectImageType(buffer);
  return ext ? saveBuffer(buffer, ext) : null;
}

// ویدیو را ذخیره می‌کند؛ نوع نامعتبر: null
export async function saveVideoUpload(buffer) {
  const ext = detectVideoType(buffer);
  return ext ? saveBuffer(buffer, ext) : null;
}

// { buffer, type } یا null (نام نامعتبر یا فایل نبود)
export async function readUpload(name) {
  if (typeof name !== "string" || !NAME_PATTERN.test(name)) return null;
  try {
    const buffer = await fs.readFile(filePath(name));
    return { buffer, type: TYPES[name.split(".").pop()] };
  } catch {
    return null;
  }
}

// ویدیو تکه‌تکه و با Range سرو می‌شود (برای جلو و عقب بردن و شروع سریع پخش؛ سافاری بدون Range اصلاً ویدیو را پخش نمی‌کند) و کل فایل در حافظه نمی‌آید.
// { size, type } یا null (نام نامعتبر، ویدیو نبودن، یا نبودن فایل)
export async function videoInfo(name) {
  if (typeof name !== "string" || !NAME_PATTERN.test(name) || !/\.(mp4|webm)$/.test(name)) return null;
  try {
    const stat = await fs.stat(filePath(name));
    return stat.isFile() ? { size: stat.size, type: TYPES[name.split(".").pop()] } : null;
  } catch {
    return null;
  }
}
// جریان خواندنی بایت‌های start تا end (هر دو شامل) از فایل (نام باید قبلاً با videoInfo تأیید شده باشد)
export const openVideo = (name, start, end) => createReadStream(filePath(name), { start, end });

const nameFromRef = (ref) => {
  if (typeof ref !== "string" || !ref.startsWith(UPLOADS_PREFIX)) return null;
  const name = ref.slice(UPLOADS_PREFIX.length);
  return NAME_PATTERN.test(name) ? name : null;
};

// بعد از ویرایش یا حذف محصول، دسته‌بندی، بنر یا آواتار کاربر: فایل‌های آپلودشده‌ای که دیگر هیچ‌کدام به آن‌ها اشاره نمی‌کند پاک می‌شوند
// تا دیسک پر از فایل بی‌صاحب نشود. خطا هیچ‌وقت ذخیرهٔ اصلی را خراب نمی‌کند؛ بدترین حالت یک فایل اضافه روی دیسک است.
export async function removeUnusedUploads(refs: Iterable<string>) {
  for (const ref of new Set(refs)) {
    const name = nameFromRef(ref);
    if (!name) continue;
    try {
      const [products, categories, banners, avatars] = await Promise.all([
        // ویدیو فقط در ستون video می‌ماند و تصویر فقط در image/images؛ جدا بودن شرط‌ها یعنی پاک‌سازی تصویرها به ستون video وابسته نیست
        prisma.product.count({ where: /\.(mp4|webm)$/.test(name) ? { video: ref } : { OR: [{ image: ref }, { images: { has: ref } }] } }),
        prisma.category.count({ where: { image: ref } }),
        prisma.banner.count({ where: { img: ref } }),
        prisma.user.count({ where: { profileImageUrl: ref } }),
      ]);
      if (!products && !categories && !banners && !avatars) await fs.unlink(filePath(name));
    } catch (error) {
      if (error?.code !== "ENOENT") console.warn("Could not remove unused upload:", name, error?.message);
    }
  }
}
