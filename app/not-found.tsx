import Link from "next/link";
import { Package, Store } from "lucide-react";
import { HangingThread, StitchedCode } from "./_not-found/TagArt";
import SewingTools from "./_not-found/SewingTools";
import Scene from "./_not-found/Scene";
import "./not-found.css";

export default function NotFound() {
  return (
    <Scene>
      <SewingTools />
      <div className="n4-rig">
        <div className="n4-drop">
          <div className="n4-pendulum">
            <HangingThread />
            <article className="n4-card" aria-labelledby="n4-title">
              <div className="n4-binding" aria-hidden="true" />
              <StitchedCode />
              <h2 className="n4-title" id="n4-title">نخ این صفحه پاره شده است!</h2>
              <p className="n4-text">
                صفحه‌ای که دنبالش می‌گردید پیدا نشد.<br />
                شاید نشانی اشتباه باشد یا صفحه جابه‌جا شده باشد.
              </p>
              <div className="n4-actions">
                <Link href="/" className="n4-btn n4-home">
                  <span><Store size={19} aria-hidden="true" />بازگشت به فروشگاه</span>
                </Link>
                <Link href="/products" className="n4-btn n4-products">
                  <span><Package size={19} aria-hidden="true" />مشاهده محصولات</span>
                </Link>
              </div>
            </article>
          </div>
        </div>
        <p className="n4-foot">فروشگاه چرخ خیاطی ارکیده</p>
      </div>
    </Scene>
  );
}
