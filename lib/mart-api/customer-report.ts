/**
 * Admin customer report. Staff only, through the BFF.
 *
 * `GET /api/v1/admin/customers/report?phone=`
 * `POST /api/v1/admin/customers/report/courier-check?phone=`
 *
 * While the orders-desk stand-in is on (including `NEXT_PUBLIC_ORDERS_DESK_MOCK=1`),
 * these calls use `lib/mart-mock/orders-desk`. A live error, including a route
 * that is not deployed yet, is shown and is not replaced by the mock.
 * This module does not send analytics.
 */

import { mapCourierCheck, mapCustomerReport, type CourierCheck, type CustomerReport } from "@/lib/admin/customer-report";
import { normalizeBdPhone } from "@/lib/admin/orders-desk";
import { ordersDeskUsesMock } from "@/lib/mart-api/orders-desk";
import { MartApiError, authorizedFetch, readError } from "@/lib/mart-api/products";
import { mockCustomerReport, mockRefreshCourierCheck } from "@/lib/mart-mock/orders-desk";

export const CUSTOMER_REPORT_API = "/api/v1/admin/customers/report";
export const CUSTOMER_COURIER_CHECK_API = "/api/v1/admin/customers/report/courier-check";

const REPORT_FALLBACK = "Could not load this customer report. The API may not be deployed yet.";
const CHECK_FALLBACK = "Could not refresh the courier check. The API may not be deployed yet.";

function normalizedPhone(phone: string) {
  const normalized = normalizeBdPhone(phone);
  if (!normalized) throw new MartApiError("Enter an 11-digit Bangladesh mobile number.");
  return normalized;
}

export async function getCustomerReport(phone: string): Promise<CustomerReport> {
  const normalized = normalizedPhone(phone);
  if (await ordersDeskUsesMock()) return mockCustomerReport(normalized);
  const response = await authorizedFetch(`${CUSTOMER_REPORT_API}?phone=${encodeURIComponent(normalized)}`);
  if (!response.ok) throw new MartApiError(await readError(response, REPORT_FALLBACK));
  try {
    return mapCustomerReport(await response.json(), normalized);
  } catch {
    throw new MartApiError(REPORT_FALLBACK);
  }
}

export async function refreshCustomerCourierCheck(phone: string): Promise<CourierCheck> {
  const normalized = normalizedPhone(phone);
  if (await ordersDeskUsesMock()) return mockRefreshCourierCheck(normalized);
  const response = await authorizedFetch(`${CUSTOMER_COURIER_CHECK_API}?phone=${encodeURIComponent(normalized)}`, {
    method: "POST",
  });
  if (!response.ok) throw new MartApiError(await readError(response, CHECK_FALLBACK));
  try {
    return mapCourierCheck(await response.json());
  } catch {
    throw new MartApiError(CHECK_FALLBACK);
  }
}
