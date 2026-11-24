import type { Metadata } from "next";
import { Suspense } from "react";

import { CustomerReportView } from "../_components/customer-report-view";

export const metadata: Metadata = {
  title: "Customer report",
  robots: { index: false, follow: false },
};

export default function AdminCustomerReportPage() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-white ring-1 ring-neutral-200/90" aria-busy="true" />}>
      <CustomerReportView />
    </Suspense>
  );
}
