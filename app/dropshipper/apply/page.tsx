import { connection } from "next/server";

import { readTurnstileSiteKey } from "@/lib/turnstile";

import { DropshipperApplyForm } from "./_components/dropshipper-apply-form";

export default async function DropshipperApplyPage() {
  await connection();
  const turnstileSiteKey = readTurnstileSiteKey();

  return <DropshipperApplyForm turnstileSiteKey={turnstileSiteKey} />;
}
