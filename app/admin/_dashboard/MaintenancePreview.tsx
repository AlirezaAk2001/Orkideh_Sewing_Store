"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Monitor, Smartphone, X } from "lucide-react";
import PulseDialog from "@/app/components/PulseDialog";
import { MaintenanceView } from "@/app/components/Maintenance";
import type { MaintenanceInfo } from "@/lib/maintenance-shared";

const sizes = {
  desktop: { width: 1280, height: 720, label: "دسکتاپ", icon: Monitor },
  mobile: { width: 390, height: 844, label: "موبایل", icon: Smartphone },
};
type Device = keyof typeof sizes;
const devices: Device[] = ["desktop", "mobile"];

// عرض واقعی قاب، media queryهای صفحهٔ فروشگاه را مستقل از ابعاد پنل اجرا می‌کند.
// پیش‌نویس به‌صورت props به React داده می‌شود و وارد HTML، آدرس یا دیتابیس نمی‌شود.
function PreviewFrame({ device, info }: { device: Device; info: MaintenanceInfo }) {
  const stage = useRef<HTMLDivElement>(null);
  const [body, setBody] = useState<HTMLElement | null>(null);
  const { width, height, label } = sizes[device];

  useLayoutEffect(() => {
    const node = stage.current;
    const resize = () => {
      const scale = Math.min(1, (node.clientWidth - 24) / width, (node.clientHeight - 24) / height);
      node.style.setProperty("--fit", String(Math.max(0, scale)));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    return () => observer.disconnect();
  }, [width, height]);

  return (
    <div className="mc-stage" ref={stage}>
      <iframe title={`پیش‌نمایش ${label}`} width={width} height={height} sandbox="allow-same-origin"
        srcDoc={'<!doctype html><html dir="rtl" lang="fa"><head><meta charset="utf-8"></head><body></body></html>'}
        onLoad={event => {
          const doc = event.currentTarget.contentDocument;
          if (!doc?.body) return;
          document.querySelectorAll('style, link[rel="stylesheet"]').forEach(node => {
            doc.head.appendChild(node.cloneNode(true));
          });
          setBody(doc.body);
        }} />
      {body && createPortal(
        <div onClickCapture={event => event.preventDefault()}>
          <MaintenanceView phase="working" info={info} />
        </div>, body
      )}
    </div>
  );
}

type Props = { info: MaintenanceInfo; dirty: boolean; onClose: () => void };

export default function MaintenancePreview({ info, dirty, onClose }: Props) {
  const [device, setDevice] = useState<Device>(() => window.innerWidth < 700 ? "mobile" : "desktop");
  return (
    <PulseDialog open dir="rtl" maxWidth={false} aria-labelledby="maintenance-preview-title"
      PaperProps={{ sx: { width: "min(1350px, 96vw)", height: "min(860px, 94dvh)", m: 1,
        maxHeight: "96dvh", maxWidth: "96vw", borderRadius: "22px" } }}>
      <header className="mc-preview-head">
        <div>
          <h2 className="font-bold text-gray-900" id="maintenance-preview-title">پیش‌نمایش صفحهٔ به‌روزرسانی</h2>
          <p className="mt-1 text-xs text-gray-500">{dirty ? "پیش‌نویس ذخیره‌نشده" : "تنظیمات ذخیره‌شده"} · فقط برای مشاهده</p>
        </div>
        <div className="mc-devices" role="group" aria-label="نوع نمایش">
          {devices.map(key => {
            const { icon: Icon, label } = sizes[key];
            return (
              <button type="button" key={key} aria-pressed={device === key} onClick={() => setDevice(key)}>
                <Icon size={17} />{label}
              </button>
            );
          })}
        </div>
        <button type="button" className="mc-btn" aria-label="بستن پیش‌نمایش" onClick={onClose}><X /></button>
      </header>
      <PreviewFrame device={device} info={info} />
    </PulseDialog>
  );
}
