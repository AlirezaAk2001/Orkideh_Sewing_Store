## دیتابیس فروشگاه و انتشار

در ریشهٔ پروژه با Node.js 22.19 و PostgreSQL 17 کار کنید. فایل‌های محیطی، پوشه‌های آپلود و نسخه‌های پشتیبان خصوصی‌اند و در Git ثبت نمی‌شوند.

| محیط | اجرا | متغیر اتصال | نام دیتابیس | مسیر آپلود محلی |
|---|---|---|---|---|
| توسعه | `npm run dev` | `DATABASE_URL` در `.env` | `orkideh_store` | `uploads` |
| تمرین انتشار | `npm run build` و سپس `npm start` | `PRODUCTION_DATABASE_URL` در `.env.production.local` | `orkideh_prod` | `uploads-production` |

هر دو اتصال از اسکیمای `public` استفاده می‌کنند. نبودن آدرس مقصد یا نام اشتباه دیتابیس باعث توقف اتصال می‌شود. در فایل محلی انتشار، `UPLOAD_DIR=uploads-production` و یک `JWT_SECRET` مستقل تنظیم کنید. برای جلوگیری از اشتراک نشست و کش مرورگر با نسخهٔ توسعه، اجرای محلی انتشار را با `npm start -- -p 3100` انجام دهید.

### آماده‌سازی یک‌باره

دیتابیس محلی انتشار قبلاً آماده شده است. فقط برای ساخت مجدد روی مقصد کاملاً خالی، پس از بررسی محتوای همهٔ محصولات، دسته‌ها و بنرها، `npm run db:prepare` را اجرا کنید. این فرمان migrationها را روی مقصد اجرا می‌کند و تنها مدیر تأییدشده با رمز، کل کاتالوگ و بنرها را با شناسه‌های قبلی انتقال می‌دهد. فقط فایل‌های آپلودشدهٔ مرتبط از `uploads` یا `DEV_UPLOAD_DIR` کپی می‌شوند. مسیر مقصد باید خالی باشد. پاسخ‌های خودکار migration قدیمی در همین راه‌اندازی اولیه کنار گذاشته می‌شوند. اگر فرایند قطع شد، پیش از تلاش مجدد وضعیت مقصد و فایل‌ها را بررسی کنید.

از این به بعد تغییرات محصولات و موجودی در دو محیط همگام نمی‌شوند. پیش از انتشار قیمت و موجودی را در نسخهٔ آماده‌شده بازبینی کنید.

### اولین انتقال به Ubuntu

1. پیش از باز کردن سایت، در دیتابیس آماده‌شده وجود یک مدیر و نبودن سفارش و کاربر آزمایشی را دوباره بررسی کنید. فقط از `orkideh_prod` با `pg_dump -Fc --no-owner --no-acl -d orkideh_prod -f orkideh_prod.dump` خروجی بگیرید. کاربر و میزبان PostgreSQL را با `-U` و `-h` مشخص کنید. این فایل حاوی هش رمز مدیر است. آن را بیرون از مسیر عمومی سایت نگه دارید.
2. روی سرور، نقش اختصاصی فروشگاه و دیتابیس خالی `orkideh_prod` متعلق به آن بسازید. فایل پشتیبان و محتوای `uploads-production` را با SSH انتقال دهید. با نقش مالک، `pg_restore --exit-on-error --single-transaction --no-owner --no-acl -d orkideh_prod orkideh_prod.dump` را فقط روی مقصد خالی اجرا کنید. کاربران و اطلاعات توسعه روی سرور لازم نیستند.
3. روی سرور `PRODUCTION_DATABASE_URL` را برای همین دیتابیس و `UPLOAD_DIR` را برای پوشهٔ پایدار فایل‌های منتقل‌شده تنظیم کنید. یک `JWT_SECRET` جدید، آدرس واقعی سایت و تنظیمات سرویس‌های عملیاتی را جداگانه تنظیم کنید. فایل‌های محیطی ویندوز را کپی نکنید. برای ارتقا پس از پشتیبان‌گیری فقط `npm run db:migrate:prod` را با Prisma نصب‌شده اجرا کنید. از اجرای seed، reset و راه‌اندازی مجدد روی دیتابیس فعال خودداری کنید.
4. خروجی انتشار را در محیط لینوکسی سازگار با سرور بسازید. برای اجرای برنامه با `next start` از خروجی ساخت، فایل‌های عمومی و وابستگی‌های همان محیط استفاده کنید. فایل‌های توسعه، سورس نمونه‌ها، پوشهٔ `.next/dev` و کش ساخت را منتقل نکنید. پیش از انتشار، ورود مدیر و آمار واقعی را بررسی کنید.

## TypeScript

The Next.js app uses TypeScript 5.9. The seed script runs directly with Node.js and needs built-in TypeScript support (tested with Node.js 22.19).

- `npm run typecheck` generates the Next.js route types and checks the application and service worker.
- `npm run lint` checks the TypeScript and React source files.
- `npm run dev` and `npm run build` compile `public/sw.ts` to `public/sw.js` before Next.js starts. Run `npm run build:sw` after editing the worker while the dev server is running.
- `npm run seed:banners` is restricted to the development database.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
