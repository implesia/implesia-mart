import type { Metadata } from "next";

import { CourierHub } from "../_components/courier-hub";

export const metadata: Metadata = {
  title: "Courier Hub",
  robots: { index: false, follow: false },
};

export default function AdminCourierHubPage() {
  return <CourierHub />;
}
