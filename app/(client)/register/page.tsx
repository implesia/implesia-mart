import { connection } from "next/server";

import { readTurnstileSiteKey } from "@/lib/turnstile";

import { Container } from "../_components/common/container";
import { RegisterForm } from "./_components/register-form";

export default async function RegisterPage() {
  await connection();
  const turnstileSiteKey = readTurnstileSiteKey();

  return (
    <main className="flex min-h-[80vh] w-full items-center justify-center bg-[#f8f9fa] px-4 py-12 dark:bg-[#0e1514]">
      <Container className="flex justify-center">
        <RegisterForm turnstileSiteKey={turnstileSiteKey} />
      </Container>
    </main>
  );
}
