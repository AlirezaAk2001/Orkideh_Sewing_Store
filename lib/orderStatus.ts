// آماده‌سازی و ارسال دو مرحلهٔ متفاوت یک سفارش جاری‌اند. در فیلترها و آمار هر دو در گروه «جاری» می‌مانند.
export const ACTIVE_ORDER_STATUSES = ["processing", "shipped"];
export const PAID_STATUSES = [...ACTIVE_ORDER_STATUSES, "delivered"];

export const isActiveOrder = (status: string) => ACTIVE_ORDER_STATUSES.includes(status);
export const orderGroup = (status: string) => isActiveOrder(status) ? "processing" : status;
