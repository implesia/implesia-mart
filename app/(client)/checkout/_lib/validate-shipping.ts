import { normalizePhone } from "@/lib/contact/contact-rules";

export type CheckoutShippingValues = {
  name: string;
  phone: string;
  address: string;
  notes: string;
  email?: string;
  district?: string;
  area?: string;
};

export function validateShipping(shipping: CheckoutShippingValues) {
  const errors: Partial<Record<keyof CheckoutShippingValues, string>> = {};

  if (!shipping.name.trim()) errors.name = "নাম লিখুন";
  const email = (shipping.email ?? "").trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "সঠিক ইমেইল দিন";
  }
  if (!normalizePhone(shipping.phone)) {
    errors.phone = "সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)";
  }
  if (shipping.address.trim().length < 8) {
    errors.address = "সম্পূর্ণ ঠিকানা লিখুন";
  }

  return errors;
}
