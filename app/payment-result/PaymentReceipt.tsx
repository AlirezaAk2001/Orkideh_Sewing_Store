import Link from "next/link";
import { ArrowLeft, CalendarDays, FlaskConical, Hash, LayoutDashboard, ReceiptText, ShoppingBag, Sparkle, Truck } from "lucide-react";
import BrandMark from "@/app/components/BrandMark";
import SuccessMark from "@/app/components/SuccessMark";
import CopyButton from "@/app/admin/orders/_ui/CopyButton";
import { dateTimeFa, fa, faDigits, toman } from "@/app/profile/_ui/format";
import { costLabel } from "@/lib/shipping";
import { STORE } from "@/lib/contact";

type Receipt = Pick<import("@prisma/client").Order, "paymentTrackId" | "totalPrice" | "shippingMethod" | "shippingCost"> & {
  orderId: number;
  createdAt: string;
  itemCount: number;
  testMode: boolean;
};

type ReceiptRowProps = {
  icon: import("lucide-react").LucideIcon;
  label: string;
  code?: string | number;
  children?: React.ReactNode;
};

function ReceiptRow({ icon: Icon, label, code, children }: ReceiptRowProps) {
  return (
    <div className="pay-row">
      <dt>
        <Icon size={17} aria-hidden="true" />
        {label}
      </dt>
      <dd>
        {code ? (
          <>
            <bdi dir="ltr">{faDigits(code)}</bdi>
            <CopyButton value={String(code)} what={label} />
          </>
        ) : children}
      </dd>
    </div>
  );
}

export default function PaymentReceipt({ receipt }: { receipt: Receipt }) {
  const { orderId, paymentTrackId, totalPrice, itemCount, createdAt, shippingMethod, shippingCost, testMode } = receipt;

  return (
    <article aria-label="رسید پرداخت" className="pay-receipt">
      <header className="pay-head">
        <div className="pay-brand">
          <BrandMark px={36} className="size-9" />
          <span>{STORE.name}</span>
        </div>
        {testMode && (
          <span className="pay-test"><FlaskConical size={14} aria-hidden="true" />آزمایشی</span>
        )}
      </header>

      <div className="pay-success">
        <div className="pay-mark" aria-hidden="true">
          <SuccessMark />
          <span className="pay-orbit">
            <Sparkle size={18} />
            <Sparkle size={13} />
          </span>
        </div>
        <h1 aria-live="polite">پرداخت موفق بود</h1>
        <p>سفارش شما ثبت شد. از خریدتان سپاسگزاریم.</p>
      </div>

      <div className="pay-total">
        <span>مبلغ پرداخت‌شده</span>
        <strong>{fa(totalPrice)} <small>تومان</small></strong>
      </div>

      <div className="pay-seam" aria-hidden="true" />
      <dl className="pay-details">
        <ReceiptRow icon={Hash} label="کد پیگیری سفارش" code={orderId} />
        <ReceiptRow icon={ReceiptText} label="کد پیگیری پرداخت" code={paymentTrackId} />
        <ReceiptRow icon={CalendarDays} label="زمان ثبت سفارش">
          <time dateTime={createdAt}>{dateTimeFa(createdAt)}</time>
        </ReceiptRow>
        <ReceiptRow icon={ShoppingBag} label={`جمع کالاها (${fa(itemCount)} عدد)`}>
          {toman(totalPrice - shippingCost)}
        </ReceiptRow>
        {shippingMethod && (
          <ReceiptRow icon={Truck} label="ارسال">
            <span>{shippingMethod} · {costLabel(shippingCost, fa)}</span>
          </ReceiptRow>
        )}
      </dl>

      <Link href="/profile?paid=1" replace className="pay-dashboard">
        <LayoutDashboard size={19} aria-hidden="true" />
        رفتن به داشبورد
        <ArrowLeft size={19} aria-hidden="true" />
      </Link>
    </article>
  );
}
