import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions, users } from "@/lib/db/schema";

export class InsufficientCreditsError extends Error {
  constructor() {
    super("Insufficient credits");
    this.name = "InsufficientCreditsError";
  }
}

export class UserNotFoundError extends Error {
  constructor(userId: string) {
    super(`User not found: ${userId}`);
    this.name = "UserNotFoundError";
  }
}

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Takes one Credit and writes a `usage` Transaction of -1, directly inside the
 * caller's transaction (no savepoint): a Debit never happens alone, only
 * together with the Generation it pays for. Throws InsufficientCreditsError or
 * UserNotFoundError. Returns the new balance.
 */
export async function debit({
  userId,
  metadata,
  within,
}: {
  userId: string;
  metadata: Record<string, unknown>;
  within: Tx;
}): Promise<number> {
  const updated = await within
    .update(users)
    .set({ credits: sql`${users.credits} - 1` })
    .where(sql`${users.id} = ${userId} AND ${users.credits} >= 1`)
    .returning({ credits: users.credits });

  const [debited] = updated;
  if (!debited) {
    const [exists] = await within
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!exists) throw new UserNotFoundError(userId);
    throw new InsufficientCreditsError();
  }

  await within.insert(transactions).values({
    userId,
    type: "usage",
    amount: -1,
    metadata,
  });

  return debited.credits;
}

/**
 * Pass `within` to make the Refund part of a caller's transaction (it runs as a
 * savepoint), so it commits or rolls back together with the caller's own writes.
 */
export async function refund({
  userId,
  credits,
  metadata,
  within,
}: {
  userId: string;
  credits: number;
  metadata?: Record<string, unknown>;
  within?: Tx;
}) {
  return (within ?? db).transaction(async (tx) => {
    const updated = await tx
      .update(users)
      .set({ credits: sql`${users.credits} + ${credits}` })
      .where(eq(users.id, userId))
      .returning({ credits: users.credits });

    const [refunded] = updated;
    if (!refunded) throw new UserNotFoundError(userId);

    await tx.insert(transactions).values({
      userId,
      type: "refund",
      amount: credits,
      metadata: metadata ?? null,
    });

    return refunded.credits;
  });
}

/**
 * Idempotent on `stripePaymentId` via the unique index. If the same payment id
 * is granted twice, the second call changes nothing and returns
 * `granted: false` with the current balance.
 */
export async function grant({
  userId,
  credits,
  stripePaymentId,
}: {
  userId: string;
  credits: number;
  stripePaymentId: string;
}): Promise<{ granted: boolean; balance: number }> {
  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(transactions)
      .values({
        userId,
        type: "purchase",
        amount: credits,
        stripePaymentId,
      })
      .onConflictDoNothing({
        target: transactions.stripePaymentId,
        // Required so Postgres can infer the partial unique index as the arbiter: https://www.postgresql.org/docs/current/sql-insert.html
        where: sql`${transactions.stripePaymentId} is not null`,
      })
      .returning({ id: transactions.id });

    if (inserted.length === 0) {
      const [u] = await tx
        .select({ credits: users.credits })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (!u) throw new UserNotFoundError(userId);
      return { granted: false, balance: u.credits };
    }

    const updated = await tx
      .update(users)
      .set({ credits: sql`${users.credits} + ${credits}` })
      .where(eq(users.id, userId))
      .returning({ credits: users.credits });

    const [granted] = updated;
    if (!granted) throw new UserNotFoundError(userId);
    return { granted: true, balance: granted.credits };
  });
}
