import type { CSSProperties } from "react";
import { MapPin } from "lucide-react";
import type { SavedAddress } from "@/lib/context";
import { toPersianDigits } from "@/lib/format";
import { Ic } from "@/app/profile/_ui/icons";
import { MapBox } from "@/app/profile/_ui/parts";
import "@/app/profile/_ui/profile.css";
import EmptyState from "../../_list/EmptyState";
import { ErrorState, fa, useCustomers } from "./shared";

// کارت آدرس دقیقاً همان کارت پنل کاربری (app/profile/_ui/AddressesView) است: نقشه با سنجاق، عنوان با آیکون، آدرس و چیپ‌های کد پستی، پلاک و واحد.
// با یک آدرس، کارت تمام عرض ردیف را می‌گیرد (.solo در profile.css)
const titleIcon = (title: string | null) => (title === "محل کار" ? "briefcase" : title && title !== "خانه" ? "pin" : "home");

export default function Addresses({ id }: { id: number }) {
  const { data, error, reload } = useCustomers<SavedAddress[]>("/" + id + "?view=addresses");
  if (error) return <ErrorState error={error} reload={reload}/>;
  if (!data) return <p className="animate-pulse p-5 text-gray-500" role="status">در حال دریافت آدرس‌ها…</p>;
  if (!data.length) return <EmptyState icon={MapPin} title="هنوز آدرسی ثبت نشده است" hint={null}/>;
  const solo = data.length === 1;
  return <div className="pf cu-pf p-4">
    <div className="agrid">
      {data.map((a, i) => {
        const label = a.title || "آدرس " + fa(i + 1);
        return <article key={a.id} className={"tile acard" + (solo ? " solo" : "")} style={{ "--i": i } as CSSProperties}>
          <MapBox key={a.mapUrl || "art"} seed={i} src={a.mapUrl} />
          <div className="abody">
            <h3><Ic n={titleIcon(a.title)} />{label}</h3>
            <p>{toPersianDigits(a.address)}</p>
            <div className="achips">
              <span className="pc"><Ic n="mail" />{toPersianDigits(a.postalCode)}</span>
              {a.plate && <span className="pc plain"><Ic n="plate" />پلاک {toPersianDigits(a.plate)}</span>}
              {a.unit && <span className="pc plain"><Ic n="door" />واحد {toPersianDigits(a.unit)}</span>}
            </div>
          </div>
        </article>;
      })}
    </div>
  </div>;
}
