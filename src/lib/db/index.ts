import { AsyncLocalStorage } from "node:async_hooks";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { logger } from "@/lib/logger";
import { isWorkersRuntime } from "@/lib/runtime";
import * as schema from "./schema";

function createClient(connectionString: string | undefined) {
  if (!connectionString) {
    throw new Error("No database connection string");
  }
  return postgres(connectionString, {
    prepare: false,
    max: 1,
    idle_timeout: 20,
    connect_timeout: 10,
    fetch_types: false,
  });
}

function createDb(client: ReturnType<typeof createClient>) {
  return drizzle(client, { schema });
}

type Db = ReturnType<typeof createDb>;
type WaitUntil = { waitUntil(promise: Promise<unknown>): void };
type RequestScope = {
  connectionString: string | undefined;
  ctx: WaitUntil;
  db?: Db;
  pending: Promise<void>[];
  closed: boolean;
};

const requestScope = new AsyncLocalStorage<RequestScope>();

// oxlint-disable-next-line local/no-comments -- Postgres.js and Cloudflare Workers TLS
// A Worker cannot open TLS to Supabase's pooler itself (it rejects the private CA), and Postgres.js would send DATABASE_URL queries in the clear, so only Hyperdrive is used.
export function resolveConnectionString(env: {
  HYPERDRIVE?: { connectionString: string };
}): string | undefined {
  return env.HYPERDRIVE?.connectionString;
}

function openScope({
  connectionString,
  ctx,
}: {
  connectionString: string | undefined;
  ctx: WaitUntil;
}) {
  const scope: RequestScope = {
    connectionString,
    ctx,
    pending: [],
    closed: false,
  };
  const close = async () => {
    for (let seen = -1; seen !== scope.pending.length;) {
      seen = scope.pending.length;
      await Promise.all(scope.pending);
    }
    scope.closed = true;
    await scope.db?.$client.end({ timeout: 5 });
  };
  return { scope, close };
}

export function runWithJobDb<T>({
  connectionString,
  ctx,
  job,
}: {
  connectionString: string | undefined;
  ctx: WaitUntil;
  job: () => Promise<T>;
}): Promise<T> {
  const { scope, close } = openScope({ connectionString, ctx });
  return requestScope.run(scope, async () => {
    try {
      return await job();
    } finally {
      await close();
    }
  });
}

export function runWithRequestDb({
  connectionString,
  ctx,
  handler,
}: {
  connectionString: string | undefined;
  ctx: WaitUntil;
  handler: () => Promise<Response>;
}): Promise<Response> {
  const { scope, close } = openScope({ connectionString, ctx });

  return requestScope.run(scope, async () => {
    let response: Response;
    try {
      response = await handler();
    } catch (err) {
      ctx.waitUntil(close());
      throw err;
    }
    const contentType = response.headers.get("content-type") ?? "";
    const mayStillQuery =
      scope.db !== undefined || /^text\/(html|x-component)/.test(contentType);
    if (
      !response.body ||
      response.headers.has("content-length") ||
      !mayStillQuery
    ) {
      ctx.waitUntil(close());
      return response;
    }
    const { readable, writable } = new TransformStream<
      Uint8Array<ArrayBuffer>,
      Uint8Array<ArrayBuffer>
    >();
    ctx.waitUntil(
      response.body
        .pipeTo(writable)
        .catch((err: unknown) =>
          logger.debug({ err }, "response stream stopped early"),
        )
        .then(close),
    );
    return new Response(readable, response);
  });
}

export function keepRequestAliveUntil(work: Promise<unknown>): void {
  const scope = requestScope.getStore();
  if (!scope) return;
  const settled = work.then(
    () => {},
    () => {},
  );
  scope.pending.push(settled);
  scope.ctx.waitUntil(settled);
}

declare global {
  var __pgClient: ReturnType<typeof postgres> | undefined;
}

let sharedDb: Db | undefined;

function getSharedDb(): Db {
  if (isWorkersRuntime()) {
    throw new Error("db used outside a request on a Worker");
  }
  if (!sharedDb) {
    const client =
      globalThis.__pgClient ?? createClient(process.env.DATABASE_URL);
    if (process.env.NODE_ENV !== "production") {
      globalThis.__pgClient = client;
    }
    sharedDb = createDb(client);
  }
  return sharedDb;
}

function currentDb(): Db {
  const scope = requestScope.getStore();
  if (!scope) return getSharedDb();
  if (scope.closed) {
    throw new Error("db used after the request's database client closed");
  }
  scope.db ??= createDb(createClient(scope.connectionString));
  return scope.db;
}

// oxlint-disable-next-line typescript/no-unsafe-assignment -- a forwarding Proxy needs a Db-typed target, and no property of it is ever read
const dbTarget: Db = Object.create(Object.prototype);

export const db = new Proxy(dbTarget, {
  get: (_target, property): unknown => Reflect.get(currentDb(), property),
});
export { schema };
