import { connection } from "next/server";

import { readTurnstileSiteKey } from "@/lib/turnstile";

import { Container } from "../_components/common/container";
import { ForgotPasswordForm } from "./_components/forgot-password-form";

export default async function ForgotPasswordPage() {
  await connection();
  const turnstileSiteKey = readTurnstileSiteKey();

  return (
    <main className="flex min-h-[75vh] w-full items-center justify-center bg-[#f8f9fa] px-4 py-12 dark:bg-[#0e1514]">
      <Container className="flex justify-center">
        <ForgotPasswordForm turnstileSiteKey={turnstileSiteKey} />
      </Container>
    </main>
  );
}
