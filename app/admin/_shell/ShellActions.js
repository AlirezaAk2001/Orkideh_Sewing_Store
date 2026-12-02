import { createContext, useContext } from "react";

// کارهای پوستهٔ پنل که صفحه‌ها هم لازمشان دارند (layout.jsx مقدار می‌دهد). requestLogout همان پنجرهٔ «خروج از حساب» سایدبار را باز می‌کند، تا خروج از هر جای پنل
// یک مسیر داشته باشد (layout وسط خروج، هدایت گارد ادمین به صفحهٔ ورود را نگه می‌دارد)
export const ShellActionsContext = createContext({ requestLogout: () => {} });

export const useShellActions = () => useContext(ShellActionsContext);
