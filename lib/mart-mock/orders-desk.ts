/**
 * Stand-in for the orders desk until `GET /api/v1/admin/orders/overview` answers.
 * Used only when `mockFallbackAllowed()` is true. Totals here are a local
 * estimate; the live API remains the source of money, stock, and status.
 */

import {
  emptyCourierCheck,
  emptyStatusCounts,
  isCustomerReportStatus,
  type CourierCheck,
  type CourierRiskLevel,
  type CustomerReport,
  type CustomerReportOrder,
} from "@/lib/admin/customer-report";
import {
  ORDER_TRANSITIONS,
  normalizeBdPhone,
  paymentStatusOf,
  type AnyPaymentMethod,
  type CallStatus,
  type OfflineOrderInput,
  type OrderListQuery,
  type OrderOrigin,
} from "@/lib/admin/orders-desk";
import { invoiceIdFromNumber, joinFullAddress, printOrderFromApi } from "@/lib/admin/print-sheet";
import type { MartOrder, MartOrderItem, OrderActivity, OrderDirectory } from "@/lib/mart-api/orders";
import type { OrderStatus } from "@/lib/mart-mock/store";

const STORAGE_KEY = "implesia.admin.orders-desk.v1";

type DeskState = {
  orders: MartOrder[];
  keys: Record<string, string>;
};

function emptyState(): DeskState {
  const now = new Date().toISOString();
  const sample = orderRecord({
    number: "IM-DEMO0001",
    origin: "online",
    status: "new",
    customerName: "Demo Customer",
    phone: "01700000000",
    district: "Dhaka",
    area: "Gulshan",
    address: "House 1, Road 2, Gulshan",
    items: [line("Desk lamp", 1, 1200)],
    shipping: 80,
    paymentMethod: "cod",
    paidAmount: 0,
    createdAt: now,
  });
  return { orders: [sample], keys: {} };
}

function line(title: string, quantity: number, unitPrice: number): MartOrderItem {
  return {
    id: crypto.randomUUID(),
    productId: null,
    variantId: null,
    sku: "",
    title,
    slug: "",
    imageSrc: "",
    unitPrice,
    quantity,
    lineTotal: unitPrice * quantity,
    selection: [],
    regularPrice: unitPrice,
    basePercent: null,
    quantityPercent: null,
    totalPercent: null,
  };
}

function orderRecord(input: {
  number: string;
  origin: OrderOrigin;
  status: OrderStatus;
  customerName: string;
  phone: string;
  district: string;
  area: string;
  address: string;
  items: MartOrderItem[];
  shipping: number;
  paymentMethod: AnyPaymentMethod;
  paidAmount: number;
  createdAt: string;
  notes?: string;
  manualDiscount?: number;
  orderedAt?: string | null;
}): MartOrder {
  const subtotal = input.items.reduce((sum, item) => sum + item.lineTotal, 0);
  const manualDiscount = input.manualDiscount ?? 0;
  const total = Math.max(0, subtotal - manualDiscount) + input.shipping;
  const paidAmount = input.paidAmount;
  return {
    id: crypto.randomUUID(),
    number: input.number,
    source: input.origin === "offline" ? "direct" : "cart",
    origin: input.origin,
    status: input.status,
    callStatus: "not_called",
    paymentMethod: input.paymentMethod,
    paymentStatus: paymentStatusOf(paidAmount, total),
    advancePercent: null,
    advanceAmount: paidAmount,
    dueAmount: Math.max(0, total - paidAmount),
    paymentReference: "",
    anonymous: true,
    customerName: input.customerName,
    phone: input.phone,
    email: "",
    district: input.district,
    area: input.area,
    address: input.address,
    notes: input.notes ?? "",
    deliveryZone: "inside",
    subtotal,
    shipping: input.shipping,
    total,
    couponCode: null,
    couponDiscount: null,
    manualDiscount,
    paidAmount,
    courierName: "",
    trackingNumber: "",
    printedAt: null,
    orderedAt: input.orderedAt ?? null,
    items: input.items,
    createdAt: input.createdAt,
    customerHistory: null,
    duplicateWarning: false,
    activity: [],
    deliveredAt: null,
    returnedAt: null,
    analyticsEventId: null,
    nextStatuses: [...ORDER_TRANSITIONS[input.status]],
  };
}

function readState(): DeskState {
  if (typeof window === "undefined") return emptyState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = emptyState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as DeskState;
    if (!Array.isArray(parsed.orders)) return emptyState();
    return parsed;
  } catch {
    return emptyState();
  }
}

function writeState(state: DeskState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function refuse(message: string): never {
  const error = new Error(message);
  error.name = "OrdersDeskMockError";
  throw error;
}

function decorate(state: DeskState, order: MartOrder): MartOrder {
  const same = state.orders.filter((item) => item.phone === order.phone);
  const created = new Date(order.createdAt).getTime();
  const duplicateWarning = same.some((item) => {
    if (item.id === order.id) return false;
    const other = new Date(item.createdAt).getTime();
    return Math.abs(created - other) <= 24 * 60 * 60 * 1000;
  });
  return {
    ...order,
    nextStatuses: [...ORDER_TRANSITIONS[order.status]],
    duplicateWarning,
    customerHistory: {
      phone: order.phone,
      totalOrders: same.length,
      delivered: same.filter((item) => item.status === "delivered").length,
      returnedCancelled: same.filter((item) => item.status === "returned" || item.status === "cancelled").length,
    },
  };
}

function log(order: MartOrder, action: string, summary: string): MartOrder {
  const entry: OrderActivity = {
    id: crypto.randomUUID(),
    actorUserId: null,
    actorName: "Staff",
    action,
    summary,
    detail: {},
    createdAt: new Date().toISOString(),
  };
  return { ...order, activity: [entry, ...order.activity].slice(0, 100) };
}

function save(state: DeskState, order: MartOrder) {
  state.orders = state.orders.map((item) => (item.id === order.id ? order : item));
  writeState(state);
  return decorate(state, order);
}

export function mockOrdersOverview() {
  const state = readState();
  const orders = state.orders.map((order) => decorate(state, order));
  const counts = {
    new: 0,
    pending: 0,
    processing: 0,
    confirmed: 0,
    packed: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    returned: 0,
  };
  for (const order of orders) counts[order.status] += 1;
  const revenueOf = (rows: MartOrder[]) =>
    rows.reduce((sum, order) => sum + (order.status === "cancelled" || order.status === "returned" ? 0 : order.total), 0);
  const period = (rows: MartOrder[]) => ({ orders: rows.length, revenue: revenueOf(rows) });
  const online = orders.filter((order) => order.origin === "online");
  const offline = orders.filter((order) => order.origin === "offline");
  const decided = counts.delivered + counts.returned;
  return {
    timezone: "Asia/Dhaka" as const,
    today: period(orders),
    week: period(orders),
    month: period(orders),
    pendingConfirm: counts.new,
    readyToPack: counts.confirmed,
    shipped: counts.shipped,
    returnRatePercent: decided === 0 ? null : ((counts.returned / decided) * 100).toFixed(2),
    cancelRatePercent: orders.length === 0 ? null : ((counts.cancelled / orders.length) * 100).toFixed(2),
    origins: [
      { origin: "online" as const, orders: online.length, revenue: revenueOf(online) },
      { origin: "offline" as const, orders: offline.length, revenue: revenueOf(offline) },
    ],
    statusCounts: counts,
    recent: orders.slice(0, 8).map((order) => ({
      id: order.id,
      number: order.number,
      status: order.status,
      origin: order.origin,
      total: order.total,
      customerName: order.customerName,
      phone: order.phone,
      createdAt: order.createdAt,
      orderedAt: order.orderedAt,
    })),
  };
}

function matches(order: MartOrder, query: OrderListQuery) {
  if (query.status && order.status !== query.status) return false;
  if (query.origin && order.origin !== query.origin) return false;
  if (query.paymentMethod && order.paymentMethod !== query.paymentMethod) return false;
  if (query.paymentStatus && order.paymentStatus !== query.paymentStatus) return false;
  if (query.callStatus && order.callStatus !== query.callStatus) return false;
  if (query.courier?.trim() && !order.courierName.toLowerCase().includes(query.courier.trim().toLowerCase())) return false;
  if (query.scope === "transit" && !["confirmed", "packed", "shipped"].includes(order.status)) return false;
  const placed = (order.orderedAt ?? order.createdAt).slice(0, 10);
  if (query.dateFrom && placed < query.dateFrom) return false;
  if (query.dateTo && placed > query.dateTo) return false;
  const q = query.q?.trim().toLowerCase();
  if (q) {
    const haystack = [order.number, order.customerName, order.phone, order.address, ...order.items.map((item) => item.title)]
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  return true;
}

export function mockListOrders(query: OrderListQuery): OrderDirectory {
  const state = readState();
  const decorated = state.orders.map((order) => decorate(state, order));
  const filtered = decorated.filter((order) => matches(order, { ...query, status: null, scope: "all" }));
  const statusCounts = {
    new: 0,
    pending: 0,
    processing: 0,
    confirmed: 0,
    packed: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    returned: 0,
  };
  for (const order of filtered) statusCounts[order.status] += 1;
  let rows = decorated.filter((order) => matches(order, query));
  rows = [...rows].sort((a, b) => {
    if (query.sort === "oldest") return a.createdAt.localeCompare(b.createdAt);
    if (query.sort === "high") return b.total - a.total;
    if (query.sort === "low") return a.total - b.total;
    return b.createdAt.localeCompare(a.createdAt);
  });
  const pageSize = query.pageSize ?? 20;
  const pages = Math.ceil(rows.length / pageSize);
  const page = query.page;
  const items = rows.slice((page - 1) * pageSize, page * pageSize).map((order) => ({ ...order, activity: [] }));
  const revenue = decorated.reduce(
    (sum, order) => sum + (order.status === "cancelled" || order.status === "returned" ? 0 : order.total),
    0,
  );
  return {
    items,
    total: rows.length,
    page,
    pages,
    pageSize,
    statusCounts,
    metrics: {
      orders: decorated.length,
      new: decorated.filter((order) => order.status === "new").length,
      confirmed: decorated.filter((order) => order.status === "confirmed").length,
      packed: decorated.filter((order) => order.status === "packed").length,
      shipped: decorated.filter((order) => order.status === "shipped").length,
      delivered: decorated.filter((order) => order.status === "delivered").length,
      cancelled: decorated.filter((order) => order.status === "cancelled").length,
      returned: decorated.filter((order) => order.status === "returned").length,
      inTransit: decorated.filter((order) => ["confirmed", "packed", "shipped"].includes(order.status)).length,
      revenue,
    },
  };
}

export function mockGetOrder(orderId: string) {
  const state = readState();
  const order = state.orders.find((item) => item.id === orderId);
  if (!order) refuse("Order not found");
  return decorate(state, order);
}

export function mockPatchOrder(
  orderId: string,
  patch: { status?: OrderStatus; callStatus?: CallStatus; courierName?: string; trackingNumber?: string; notes?: string },
) {
  const state = readState();
  const current = state.orders.find((item) => item.id === orderId);
  if (!current) refuse("Order not found");
  let next = current;
  if (patch.status && patch.status !== current.status) {
    const allowed = ORDER_TRANSITIONS[current.status];
    if (!allowed.includes(patch.status)) {
      refuse(`Cannot change an order from ${current.status} to ${patch.status}. Allowed: ${allowed.join(", ") || "none"}`);
    }
    next = {
      ...next,
      status: patch.status,
      deliveredAt: patch.status === "delivered" && !next.deliveredAt ? new Date().toISOString() : next.deliveredAt,
      returnedAt: patch.status === "returned" && !next.returnedAt ? new Date().toISOString() : next.returnedAt,
    };
    next = log(next, "status_changed", `Status ${current.status} to ${patch.status}`);
  }
  if (patch.callStatus && patch.callStatus !== current.callStatus) {
    next = log({ ...next, callStatus: patch.callStatus }, "call_status", `Call status ${patch.callStatus}`);
  }
  if (patch.courierName !== undefined || patch.trackingNumber !== undefined) {
    next = log(
      {
        ...next,
        courierName: patch.courierName ?? next.courierName,
        trackingNumber: patch.trackingNumber ?? next.trackingNumber,
      },
      "courier",
      "Courier updated",
    );
  }
  if (patch.notes !== undefined) next = log({ ...next, notes: patch.notes }, "note", "Note updated");
  return save(state, next);
}

export function mockCreateOffline(input: OfflineOrderInput, idempotencyKey: string) {
  const state = readState();
  const existing = state.keys[idempotencyKey];
  if (existing) {
    const found = state.orders.find((order) => order.id === existing);
    if (found) return decorate(state, found);
  }
  const phone = normalizeBdPhone(input.phone);
  if (!phone) refuse("Phone must be an 11-digit Bangladesh mobile number");
  const items = input.items.map((item) => line("Product", item.quantity, item.priceEdited ? item.unitPrice : item.unitPrice));
  const shipping = input.deliveryCharge ?? 80;
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const total = Math.max(0, subtotal - input.manualDiscount) + shipping;
  if (input.manualDiscount > subtotal) refuse("Discount is larger than the merchandise total");
  if (input.paidAmount > total) refuse("Paid amount cannot be larger than the order total");
  const order = log(
    orderRecord({
      number: `IM-${crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`,
      origin: "offline",
      status: "new",
      customerName: input.customerName.trim(),
      phone,
      district: input.district.trim(),
      area: input.area.trim(),
      address: input.address.trim(),
      notes: input.notes,
      items,
      shipping,
      manualDiscount: input.manualDiscount,
      paymentMethod: input.paymentMethod,
      paidAmount: input.paidAmount,
      createdAt: new Date().toISOString(),
      orderedAt: input.orderDate ? `${input.orderDate}T00:00:00+06:00` : new Date().toISOString(),
    }),
    "created",
    "Offline order entered",
  );
  state.orders = [order, ...state.orders];
  state.keys[idempotencyKey] = order.id;
  writeState(state);
  return decorate(state, order);
}

export function mockReplaceItems(
  orderId: string,
  input: { items: OfflineOrderInput["items"]; manualDiscount: number | null; deliveryCharge: number | null },
) {
  const state = readState();
  const current = state.orders.find((item) => item.id === orderId);
  if (!current) refuse("Order not found");
  if (current.status !== "new") refuse("Items can be edited only while the order is new");
  const items = input.items.map((item) =>
    line(current.items.find((row) => row.productId === item.productId)?.title || "Product", item.quantity, item.unitPrice),
  );
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const manualDiscount = input.manualDiscount ?? current.manualDiscount;
  const shipping = input.deliveryCharge ?? current.shipping;
  if (manualDiscount > subtotal) refuse("Discount is larger than the merchandise total");
  const total = Math.max(0, subtotal - manualDiscount) + shipping;
  if (current.paidAmount > total) refuse("Paid amount is larger than the new total");
  const next = log(
    {
      ...current,
      items,
      subtotal,
      manualDiscount,
      shipping,
      total,
      dueAmount: Math.max(0, total - current.paidAmount),
      paymentStatus: paymentStatusOf(current.paidAmount, total),
    },
    "items",
    "Items updated",
  );
  return save(state, next);
}

export function mockSearchCustomers(q: string) {
  const state = readState();
  const needle = q.trim().toLowerCase();
  const byPhone = new Map<string, MartOrder>();
  for (const order of state.orders) {
    const current = byPhone.get(order.phone);
    if (!current || order.createdAt > current.createdAt) byPhone.set(order.phone, order);
  }
  return [...byPhone.values()]
    .filter((order) => order.customerName.toLowerCase().includes(needle) || order.phone.includes(needle.replace(/\D/g, "") || needle))
    .slice(0, 20)
    .map((order) => ({
      phone: order.phone,
      customerName: order.customerName,
      email: order.email,
      district: order.district,
      area: order.area,
      address: order.address,
      orders: state.orders.filter((item) => item.phone === order.phone).length,
      lastOrderedAt: order.createdAt,
    }));
}

export function mockBulkStatus(status: OrderStatus, ids: string[]) {
  return ids.map((id) => {
    try {
      const saved = mockPatchOrder(id, { status });
      return { id, ok: true, status: saved.status, error: null as string | null };
    } catch (error) {
      return { id, ok: false, status: null, error: error instanceof Error ? error.message : "Could not update" };
    }
  });
}

export function mockMarkPrinted(ids: string[]) {
  const state = readState();
  const printed: string[] = [];
  const missing: string[] = [];
  for (const id of ids) {
    const order = state.orders.find((item) => item.id === id);
    if (!order) {
      missing.push(id);
      continue;
    }
    save(state, log({ ...order, printedAt: new Date().toISOString() }, "printed", "Printed"));
    printed.push(id);
  }
  return { printed, missing };
}

export function mockPrintData(ids: string[]) {
  const state = readState();
  const missing: string[] = [];
  const orders = [];
  for (const id of ids) {
    const order = state.orders.find((item) => item.id === id);
    if (!order) {
      missing.push(id);
      continue;
    }
    orders.push(toPrint(order));
  }
  return { orders, missing };
}

function dhakaDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Same day count the print route uses: inside and suburban +2, outside +5. Not stored. */
function mockEstimatedDelivery(order: MartOrder) {
  const start = dhakaDate(order.orderedAt || order.createdAt);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(start);
  if (!match) return "";
  const days = order.deliveryZone === "outside" ? 5 : 2;
  const utc = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  return utc.toISOString().slice(0, 10);
}

function shortProductId(id: string | null) {
  if (!id) return "";
  const hex = id.replace(/-/g, "");
  return /^[0-9a-f]{8,}$/i.test(hex) ? hex.slice(0, 8).toLowerCase() : "";
}

function toPrint(order: MartOrder) {
  return printOrderFromApi({
    id: order.id,
    invoice_id: invoiceIdFromNumber(order.number),
    number: order.number,
    order_number: order.number,
    status: order.status,
    origin: order.origin,
    ordered_at: order.orderedAt,
    created_at: order.createdAt,
    estimated_delivery_date: mockEstimatedDelivery(order),
    customer_name: order.customerName,
    phone: order.phone,
    email: order.email,
    district: order.district,
    area: order.area,
    address: order.address,
    full_address: joinFullAddress(order.address, order.area, order.district),
    notes: order.notes,
    courier_name: order.courierName,
    tracking_number: order.trackingNumber,
    payment_method: order.paymentMethod,
    payment_status: order.paymentStatus,
    subtotal: order.subtotal,
    manual_discount: order.manualDiscount,
    coupon_discount: order.couponDiscount,
    shipping: order.shipping,
    total: order.total,
    paid_amount: order.paidAmount,
    due_amount: order.dueAmount,
    items: order.items.map((item) => ({
      title: item.title,
      variant_label: item.selection.map((choice) => choice.label.trim()).filter(Boolean).join(" / "),
      sku: item.sku,
      product_id_short: shortProductId(item.productId),
      quantity: item.quantity,
      unit_price: item.unitPrice,
      line_total: item.lineTotal,
      selection: item.selection.map((choice) => ({ name: choice.name, label: choice.label })),
    })),
  });
}

export function mockReadyToPack(query: OrderListQuery) {
  return mockListOrders({ ...query, status: "confirmed", scope: "all" });
}

/** Fixed preview used while the orders-desk stand-in is on. Not a live customer. */
export const CUSTOMER_REPORT_PREVIEW_PHONE = "01712345678";

const PREVIEW_ORDERS: CustomerReportOrder[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    number: "IM-A1B2C3D4",
    status: "delivered",
    origin: "online",
    total: 2450,
    createdAt: "2026-11-02T06:15:00.000Z",
    trackingNumber: "STF1001",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    number: "IM-B2C3D4E5",
    status: "delivered",
    origin: "offline",
    total: 1800,
    createdAt: "2026-10-18T04:00:00.000Z",
    trackingNumber: "",
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    number: "IM-C3D4E5F6",
    status: "returned",
    origin: "online",
    total: 990,
    createdAt: "2026-09-30T10:00:00.000Z",
    trackingNumber: "PTH2002",
  },
  {
    id: "44444444-4444-4444-8444-444444444444",
    number: "IM-D4E5F6A7",
    status: "cancelled",
    origin: "online",
    total: 750,
    createdAt: "2026-09-12T08:00:00.000Z",
    trackingNumber: "",
  },
  {
    id: "55555555-5555-4555-8555-555555555555",
    number: "IM-E5F6A7B8",
    status: "shipped",
    origin: "online",
    total: 3200,
    createdAt: "2026-11-20T03:40:00.000Z",
    trackingNumber: "STF1888",
  },
  {
    id: "66666666-6666-4666-8666-666666666666",
    number: "IM-F6A7B8C9",
    status: "confirmed",
    origin: "offline",
    total: 640,
    createdAt: "2026-11-22T09:05:00.000Z",
    trackingNumber: "",
  },
];

function previewCourierCheck(stale = true): CourierCheck {
  return {
    enabled: true,
    checkedAt: "2026-11-23T04:10:00.000Z",
    stale,
    totals: { totalParcels: 12, delivered: 8, returnedOrCancelled: 4, successRate: 66.67 },
    riskLevel: "medium",
    providers: [
      {
        provider: "Steadfast",
        status: "ok",
        totalParcels: 8,
        delivered: 6,
        returnedOrCancelled: 2,
        successRate: 75,
        errorMessage: null,
      },
      {
        provider: "Pathao",
        status: "error",
        totalParcels: 4,
        delivered: 2,
        returnedOrCancelled: 2,
        successRate: 50,
        errorMessage: "Pathao did not answer. Try again in a minute.",
      },
      {
        provider: "Paperfly",
        status: "not_configured",
        totalParcels: 0,
        delivered: 0,
        returnedOrCancelled: 0,
        successRate: null,
        errorMessage: null,
      },
    ],
  };
}

function previewCustomerReport(): CustomerReport {
  const byStatus = emptyStatusCounts();
  for (const order of PREVIEW_ORDERS) {
    if (isCustomerReportStatus(order.status)) byStatus[order.status] += 1;
  }
  return {
    phone: CUSTOMER_REPORT_PREVIEW_PHONE,
    customer: {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      name: "Nusrat Jahan",
      email: "nusrat@example.com",
    },
    summary: {
      totalOrders: PREVIEW_ORDERS.length,
      byStatus,
      deliveredCount: byStatus.delivered,
      cancelledCount: byStatus.cancelled,
      returnedCount: byStatus.returned,
      successRate: 50,
      totalSpent: 4250,
      firstOrderAt: "2026-09-12T08:00:00.000Z",
      lastOrderAt: "2026-11-22T09:05:00.000Z",
      onlineCount: PREVIEW_ORDERS.filter((order) => order.origin === "online").length,
      offlineCount: PREVIEW_ORDERS.filter((order) => order.origin === "offline").length,
    },
    orders: [...PREVIEW_ORDERS].sort((left, right) => (left.createdAt < right.createdAt ? 1 : -1)),
    courierCheck: previewCourierCheck(true),
  };
}

function riskFromRate(rate: number | null): CourierRiskLevel {
  if (rate == null) return "unknown";
  if (rate >= 80) return "low";
  if (rate >= 50) return "medium";
  return "high";
}

function reportFromDesk(phone: string): CustomerReport {
  const rows = readState()
    .orders.filter((order) => order.phone === phone)
    .sort((left, right) => (left.createdAt < right.createdAt ? 1 : -1));
  if (rows.length === 0 && phone === CUSTOMER_REPORT_PREVIEW_PHONE) return previewCustomerReport();
  const byStatus = emptyStatusCounts();
  for (const order of rows) {
    if (isCustomerReportStatus(order.status)) byStatus[order.status] += 1;
  }
  const delivered = byStatus.delivered;
  const cancelled = byStatus.cancelled;
  const returned = byStatus.returned;
  const decided = delivered + cancelled + returned;
  const successRate = decided === 0 ? null : Math.round((delivered / decided) * 10000) / 100;
  const times = rows.map((order) => order.createdAt).filter(Boolean).sort();
  const latest = rows[0];
  const courier = emptyCourierCheck();
  if (rows.length > 0) {
    courier.enabled = true;
    courier.checkedAt = latest?.createdAt || null;
    courier.stale = true;
    courier.totals = {
      totalParcels: decided,
      delivered,
      returnedOrCancelled: cancelled + returned,
      successRate,
    };
    courier.riskLevel = riskFromRate(successRate);
    courier.providers = [
      {
        provider: "Steadfast",
        status: "ok",
        totalParcels: decided,
        delivered,
        returnedOrCancelled: cancelled + returned,
        successRate,
        errorMessage: null,
      },
    ];
  }
  return {
    phone,
    customer: latest
      ? { id: "", name: latest.customerName, email: latest.email }
      : null,
    summary: {
      totalOrders: rows.length,
      byStatus,
      deliveredCount: delivered,
      cancelledCount: cancelled,
      returnedCount: returned,
      successRate,
      totalSpent: rows.filter((order) => order.status === "delivered").reduce((sum, order) => sum + order.total, 0),
      firstOrderAt: times[0] ?? null,
      lastOrderAt: times[times.length - 1] ?? null,
      onlineCount: rows.filter((order) => order.origin === "online").length,
      offlineCount: rows.filter((order) => order.origin === "offline").length,
    },
    orders: rows.map((order) => ({
      id: order.id,
      number: order.number,
      status: order.status,
      origin: order.origin,
      total: order.total,
      createdAt: order.createdAt,
      trackingNumber: order.trackingNumber,
    })),
    courierCheck: courier,
  };
}

export function mockCustomerReport(phone: string) {
  const normalized = normalizeBdPhone(phone);
  if (!normalized) {
    const error = new Error("Enter an 11-digit Bangladesh mobile number.");
    error.name = "OrdersDeskMockError";
    throw error;
  }
  return reportFromDesk(normalized);
}

export function mockRefreshCourierCheck(phone: string): CourierCheck {
  const current = mockCustomerReport(phone).courierCheck;
  if (!current.enabled) return { ...current, stale: false, checkedAt: null };
  return { ...current, stale: false, checkedAt: new Date().toISOString() };
}
