// مانیفست وب‌اپ (نکست آن را در /manifest.webmanifest می‌سازد و پیوندش را در <head> همهٔ صفحه‌ها می‌گذارد). برای اعلان مرورگر در آیفون لازم است:
// سافاری فقط به سایتی که با «افزودن به صفحهٔ اصلی» نصب شده اجازهٔ اعلان می‌دهد. روی بقیهٔ مرورگرها هم سایت قابل نصب می‌شود
export default function manifest() {
  return {
    name: "فروشگاه چرخ خیاطی ارکیده",
    short_name: "ارکیده",
    description: "فروش و تعمیرات تخصصی چرخ خیاطی و لوازم جانبی",
    lang: "fa",
    dir: "rtl",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#db2777",
    icons: [
      { src: "/image/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      { src: "/image/orkideh-logo.png", sizes: "1024x1024", type: "image/png", purpose: "any" },
    ],
  };
}
