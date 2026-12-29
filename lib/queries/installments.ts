import type { Prisma } from "@prisma/client";

/** Installments that count as cash: money received always does; money still due only while the job isn't cancelled. */
export const cashInstallments = {
  OR: [{ status: "PAID" }, { job: { status: { not: "CANCELLED" } } }],
} satisfies Prisma.BillingInstallmentWhereInput;
