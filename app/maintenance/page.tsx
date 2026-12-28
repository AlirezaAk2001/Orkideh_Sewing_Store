import Maintenance from "@/app/components/Maintenance";
import { getMaintenanceInfo, isMaintenanceOn } from "@/lib/maintenance";

// مقدارهای صفحه از دیتابیس خوانده می‌شود تا مدیر بتواند از داشبورد عوضشان کند
export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  const [initialInfo, initialOn] = await Promise.all([getMaintenanceInfo(), isMaintenanceOn()]);
  return <Maintenance initialInfo={initialInfo} initialOn={initialOn} />;
}
