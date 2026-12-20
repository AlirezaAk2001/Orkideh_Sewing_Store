"use client";

import PageLoader from "@/app/components/PageLoader";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { navigate } from "@/app/admin/_shell/pageTransition";
import toast from "react-hot-toast";
import { ImageIcon, PanelTop, Type } from "lucide-react";
import PageHeader from "@/app/admin/_shell/PageHeader";
import FormSection from "@/app/admin/_form/FormSection";
import { TextInput } from "@/app/admin/_form/Fields";
import SaveBar from "@/app/admin/_form/SaveBar";
import UnsavedGuard from "@/app/admin/_form/UnsavedGuard";
import ImagePreviewField from "@/app/admin/_form/ImagePreviewField";
import { useImagePreview } from "@/app/admin/_form/useImagePreview";
import BannerProductSelect from "@/app/admin/banners/BannerProductSelect";

export default function EditBannerPage() {
  const { id } = useParams();

  const [title,   setTitle]   = useState("");
  const [desc,    setDesc]    = useState("");
  const [link, setLink] = useState("/products");
  const preview = useImagePreview();
  const [loading,  setLoading]  = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [uploading, setUploading] = useState(false); // آپلود تصویر در جریان است: ذخیره قفل می‌ماند
  const [initialData, setInitialData] = useState({ title: "", desc: "", img: "", link: "/products" });
  const { init: initImage } = preview;

  const img = preview.value;

  // 📦 دریافت اطلاعات بنر
  useEffect(() => {
    const fetchBanner = async () => {
      try {
        const res = await fetch(`/api/admin/banners/${id}`);
        if (!res.ok) throw new Error("بنر پیدا نشد");
        const data = await res.json();
        setTitle(data.title || "");
        setDesc(data.desc   || "");
        initImage(data.img  || "");
        setLink(data.link || "/products");
        setInitialData({ title: data.title || "", desc: data.desc || "", img: data.img || "", link: data.link || "/products" });
      } catch {
        toast.error("خطا در دریافت اطلاعات بنر");
      } finally {
        setLoading(false);
      }
    };
    fetchBanner();
  }, [id, initImage]);

  const hasChanged =
    title !== initialData.title ||
    desc  !== initialData.desc  ||
    img   !== initialData.img ||
    link  !== initialData.link;

  // 💾 ذخیره تغییرات
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch(`/api/admin/banners/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ title, desc, img, link }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "خطا در ویرایش بنر");
      }
      toast.success("بنر با موفقیت ویرایش شد");
      navigate("/admin/banners"); // با گذار نرم به فهرست (_shell/pageTransition.ts)
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // ⏳ حالت لودینگ
  if (loading) {
    return (
      <PageLoader className="h-[100cqh]" label="در حال بارگذاری جزئیات بنر..." />
    );
  }

  const status = uploading ? "در حال آپلود تصویر؛ ذخیره بعد از پایان آپلود فعال می‌شود" : hasChanged ? "تغییرات ذخیره‌نشده دارید" : "تغییری اعمال نشده است";

  return (
    <>
      <PageHeader
        icon={<PanelTop className="h-[22px] w-[22px]" aria-hidden="true" />}
        title="ویرایش اطلاعات بنر"
        subtitle={initialData.title ? <>در حال ویرایش «<b>{initialData.title}</b>»</> : undefined}
      />

      <form onSubmit={handleSubmit} noValidate>
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
          <FormSection index={0} icon={Type} title="متن بنر" hint="روی تصویر بنر در صفحهٔ اصلی نشان داده می‌شود">
            <div className="grid gap-4">
              <TextInput label="عنوان" placeholder="مثال: چرخ خیاطی ۱" value={title} onChange={(e) => setTitle(e.target.value)} />
              <TextInput label="توضیحات" placeholder="مثال: هم‌اکنون با قیمت فوق‌العاده!" value={desc} onChange={(e) => setDesc(e.target.value)} />
              <BannerProductSelect title={title} value={link} onChange={setLink} disabled={isSaving} />
            </div>
          </FormSection>

          <FormSection index={1} icon={ImageIcon} title="تصویر بنر" hint="پیش‌نمایش با همان نسبت اسلایدر صفحهٔ اصلی" className="lg:sticky lg:top-0">
            <ImagePreviewField
              kind="banner"
              preview={preview}
              overlay={{ title, desc }}
              label="آدرس تصویر"
              placeholder="مثال: x.png"
              onBusyChange={setUploading}
              disabled={isSaving}
            />
          </FormSection>
        </div>

        <UnsavedGuard when={Boolean(hasChanged) && !isSaving} />
        <SaveBar label="ذخیرهٔ تغییرات" backHref="/admin/banners" saving={isSaving} disabled={uploading || !hasChanged} tone={uploading || hasChanged ? "dirty" : "idle"} status={status} />
      </form>
    </>
  );
}
