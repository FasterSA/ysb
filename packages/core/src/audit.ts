import { prisma, Prisma } from "@ysb/db";
import type { Actor } from "./rbac";

type AuditInput = {
  actor?: Pick<Actor, "id" | "email"> | null;
  action: string;
  summary: string;
  targetType?: string;
  targetId?: string;
  meta?: Prisma.InputJsonValue;
  ip?: string | null;
};

/** Append-only audit trail. The table rejects UPDATE/DELETE at the database level. */
export async function audit(input: AuditInput, tx: Prisma.TransactionClient = prisma) {
  await tx.auditLog.create({
    data: {
      actorId: input.actor?.id ?? null,
      actorEmail: input.actor?.email ?? null,
      action: input.action,
      summary: input.summary,
      targetType: input.targetType,
      targetId: input.targetId,
      meta: input.meta,
      ip: input.ip ?? null,
    },
  });
}
