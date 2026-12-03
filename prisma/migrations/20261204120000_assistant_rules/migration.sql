-- Orki answers without an AI service (rule-based engine in lib/assistant/rules.js):
-- "AssistantFaq" holds the ready answers the admin writes in the panel. It is seeded with a few general sewing-machine tips,
-- only when the table is empty; the admin can edit or delete them.
-- "SupportChat"."misses" counts consecutive customer messages Orki had no answer for (this also opens "connect to seller").
-- "SupportMessage"."unanswered" marks those customer messages, so the admin can write answers for them.
-- Only adds a table and two columns with defaults; existing tables and data are untouched.

-- AlterTable
ALTER TABLE "public"."SupportChat" ADD COLUMN IF NOT EXISTS "misses" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "public"."SupportMessage" ADD COLUMN IF NOT EXISTS "unanswered" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SupportMessage_unanswered_id_idx" ON "public"."SupportMessage"("unanswered", "id");

-- CreateTable
CREATE TABLE IF NOT EXISTS "public"."AssistantFaq" (
    "id" SERIAL NOT NULL,
    "question" TEXT NOT NULL,
    "keywords" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "hits" INTEGER NOT NULL DEFAULT 0,
    "lastHitAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssistantFaq_pkey" PRIMARY KEY ("id")
);

-- Seed: general sewing-machine tips (only into an empty table)
INSERT INTO "public"."AssistantFaq" ("question", "keywords", "answer", "updatedAt")
SELECT v.question, v.keywords, v.answer, CURRENT_TIMESTAMP
FROM (VALUES
  (
    'کشش نخ را چطور تنظیم کنم؟',
    'کشش نخ، تنظیم کشش، نخ شل است، نخ سفت است، حلقه زیر پارچه، نخ ماسوره رو میاد، نخ ماسوره بالا میاد',
    'برای تنظیم **کشش نخ رو** (پیچ عددی روی بدنهٔ چرخ):
- اگر زیر پارچه نخ حلقه‌حلقه می‌شود، کشش نخ رو کم است؛ عدد را کمی بیشتر کنید.
- اگر نخ ماسوره روی پارچه دیده می‌شود، کشش نخ رو زیاد است؛ عدد را کمی کمتر کنید.
- برای بیشتر پارچه‌های معمولی، عددهای وسط (حدود ۴) مناسب است.
پیش از تغییر کشش، یک بار نخ‌کشی را از اول و با **پایهٔ پرس بالا** انجام دهید؛ بیشتر مشکل‌های کشش از نخ‌کشی است.'
  ),
  (
    'برای هر پارچه چه سوزنی مناسب است؟',
    'نمره سوزن، شماره سوزن، سوزن مناسب، چه سوزنی، کدام سوزن، کدوم سوزن، سوزن جین، سوزن پارچه کشی',
    'انتخاب سوزن به جنس پارچه بستگی دارد:
- پارچه‌های نازک (حریر، ساتن): نمرهٔ ۶۰ تا ۷۰
- پارچه‌های معمولی (نخی، کتان): نمرهٔ ۸۰ تا ۹۰
- پارچه‌های ضخیم (جین، برزنت): نمرهٔ ۱۰۰ تا ۱۱۰
- پارچه‌های کشی و بافتنی: سوزن **سرگرد (Ball Point یا Stretch)**
سوزن را هر وقت کج یا کُند شد، یا بعد از چند پروژه، عوض کنید؛ سوزن کهنه بخیه را می‌پراند و نخ را پاره می‌کند.'
  ),
  (
    'چرخ خیاطی را چطور روغن‌کاری و تمیز کنم؟',
    'روغن کاری، روغنکاری، روغن زدن، روغن بزنم، تمیز کردن چرخ، تمیزکاری، نگهداری چرخ، سرویس چرخ، پرز',
    'برای نگهداری چرخ:
- پیش از هر کاری چرخ را **خاموش و از برق جدا** کنید.
- پرز و خرده‌نخ زیر صفحهٔ سوزن و جای ماسوره را با یک برس کوچک تمیز کنید.
- فقط **روغن مخصوص چرخ خیاطی** بزنید، یکی دو قطره و فقط جاهایی که دفترچهٔ چرخ نشان داده. بعضی چرخ‌های خانگی جدید روغن‌کاری نمی‌خواهند؛ دفترچه را ببینید.
- بعد از روغن‌کاری چند خط روی یک تکه پارچهٔ اضافه بدوزید تا روغن اضافه روی کار اصلی نریزد.'
  ),
  (
    'چرا نخ پاره می‌شود یا زیر پارچه گره می‌خورد؟',
    'نخ پاره، پاره شدن نخ، نخ پاره میشه، نخ پاره می شود، گره میخوره، گره می خوره، گره خوردن نخ، نخ گره، کلاف شدن نخ، نخ قفل میکنه',
    'بیشتر وقت‌ها یکی از این‌هاست:
- **نخ‌کشی نادرست:** نخ رو را با پایهٔ پرس بالا و از اول، طبق شماره‌های روی بدنه دوباره رد کنید. گره‌خوردن نخ زیر پارچه معمولاً یعنی نخ رو درست از بین صفحه‌های کشش رد نشده است.
- **سوزن:** کج، کُند یا برعکس نصب شده باشد؛ سوزن نو بگذارید و تا ته جا بیندازید.
- **ماسوره:** درست در جایش ننشسته یا نخ آن نامرتب پیچیده شده است.
- **نخ کهنه یا بی‌کیفیت** هم زیاد پاره می‌شود.
اگر با این‌ها درست نشد، با فروشگاه تماس بگیرید.'
  ),
  (
    'چرا چرخ بخیه را جا می‌اندازد؟',
    'بخیه نمیزنه، بخیه نمی زند، بخیه جا میندازه، بخیه جا می اندازد، بخیه میپره، بخیه می پرد، پرش بخیه، پریدن بخیه',
    'پریدن بخیه بیشتر وقت‌ها از سوزن است:
- سوزن را عوض کنید؛ سوزنی که کمی کج یا کُند شده باشد هم بخیه را می‌پراند.
- نمرهٔ سوزن با پارچه جور باشد؛ برای پارچه‌های کشی سوزن سرگرد بگذارید.
- سوزن تا ته و از سمت درست نصب شده باشد (در بیشتر چرخ‌های خانگی، سمت تخت ته سوزن رو به عقب است).
- نخ‌کشی را یک بار از اول انجام دهید.
اگر باز هم بخیه پرید، شاید تنظیم ماکو لازم باشد؛ برای آن با فروشگاه تماس بگیرید.'
  )
) AS v(question, keywords, answer)
WHERE NOT EXISTS (SELECT 1 FROM "public"."AssistantFaq");
