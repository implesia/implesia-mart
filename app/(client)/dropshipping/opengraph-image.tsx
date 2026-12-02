import { ImageResponse } from "next/og";

import { OG_LOGO_DATA_URL } from "@/lib/og-assets";

export const alt = "Implesia Mart Dropshipping — ৳0 স্টক ঝুঁকিতে ইলেকট্রনিক্স ব্যবসা";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function DropshippingOpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#062f2c",
          backgroundImage:
            "radial-gradient(ellipse 80% 65% at 15% 10%, rgba(43,192,181,0.45), transparent 55%)",
          padding: 48,
          textAlign: "center",
        }}
      >
        <img src={OG_LOGO_DATA_URL} width={380} height={95} alt="" />
        <div
          style={{
            marginTop: 28,
            fontSize: 44,
            fontWeight: 800,
            color: "#ffffff",
            fontFamily: "sans-serif",
          }}
        >
          Implesia Mart Dropshipping Bangladesh
        </div>
        <div
          style={{
            marginTop: 18,
            fontSize: 26,
            color: "#d6f7f5",
            fontFamily: "sans-serif",
          }}
        >
          Zero Inventory Risk · Branded Storefront · Nationwide COD &amp; Transparent Payouts
        </div>
      </div>
    ),
    { ...size },
  );
}
