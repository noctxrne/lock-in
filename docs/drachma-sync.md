# Drachma Sync & Performance Guide

Drachma uses an **offline-first SQLite architecture** paired with a **coalesced mutation outbox** (`drachma_sync_queue`) and bidirectional JSON push/pull sync.

---

## 1. How Sync Works

1. **Local Writes First:** Every change (meals, expenses, EMIs, budgets, settings) writes immediately to local SQLite inside a transaction (`src/drachma/db/`).
2. **Coalesced Outbox Queue (`enqueueSync` in `src/drachma/db/helpers.ts`):**
   - Each mutation is recorded in `drachma_sync_queue`.
   - Repeated edits to the same record before syncing **coalesce** into a single pending row (`DELETE` prior pending row for `(account_id, entity_type, entity_id)`, then `INSERT` the latest state).
   - Inline base64 receipt images (`data:...`) are stripped from queue payloads so the sync table stays tiny.
3. **Bidirectional Push + Pull (`syncAccountData` in `src/drachma/db/accounts.ts`):**
   - **If `sync_endpoint` is blank (Offline-first mode):** Purges staged queue rows locally and updates `last_synced_at`. You can still move full snapshots across devices via **Settings → Export / Restore JSON backup**.
   - **If `sync_endpoint` is set (Cloud sync mode):** Sends a `POST` request with optional `Authorization: Bearer <token>`:

     ```json
     {
       "account": { "id": "acct_123", "email": "you@example.com", "name": "You" },
       "lastPulledAt": "2026-12-11T10:00:00.000Z",
       "mutations": [
         {
           "id": 12,
           "entityType": "expense",
           "entityId": "exp_abc",
           "operation": "upsert",
           "payload": { "...": "..." },
           "createdAt": "2026-12-11T10:05:00.000Z"
         }
       ]
     }
     ```

   - The server responds with `{ "serverTime": "...", "changes": [ ... ] }`.
   - Drachma applies all remote `changes` idempotently inside a single SQLite transaction, **deletes** all pushed rows from `drachma_sync_queue`, and updates `last_synced_at` & `last_pulled_at`.

---

## 2. Setting Up a Free Cloud Sync Endpoint (Supabase)

You can deploy a free sync endpoint on **Supabase** (https://supabase.com) in ~3 minutes:

### Step 1: Create the Sync Table in Supabase SQL Editor
```sql
create table if not exists public.drachma_entities (
  account_email text not null,
  entity_type text not null,
  entity_id text not null,
  operation text not null check (operation in ('upsert', 'delete')),
  payload jsonb,
  updated_at timestamptz not null default now(),
  primary key (account_email, entity_type, entity_id)
);

create index if not exists idx_drachma_entities_pull
  on public.drachma_entities (account_email, updated_at);
```

### Step 2: Deploy a `drachma-sync` Edge Function
```ts
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const { account, lastPulledAt, mutations = [] } = await req.json();
  const email = String(account?.email || "").toLowerCase();
  if (!email) return Response.json({ error: "Missing account.email" }, { status: 400 });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const serverTime = new Date().toISOString();

  if (mutations.length > 0) {
    const rows = mutations.map((m: Record<string, unknown>) => ({
      account_email: email,
      entity_type: m.entityType,
      entity_id: m.entityId,
      operation: m.operation,
      payload: m.payload ?? null,
      updated_at: serverTime,
    }));
    const { error } = await supabase.from("drachma_entities").upsert(rows);
    if (error) return Response.json({ error: error.message }, { status: 500 });
  }

  let query = supabase
    .from("drachma_entities")
    .select("entity_type, entity_id, operation, payload")
    .eq("account_email", email);

  if (lastPulledAt) {
    query = query.gt("updated_at", lastPulledAt);
  }

  const { data, error: pullError } = await query;
  if (pullError) return Response.json({ error: pullError.message }, { status: 500 });

  const changes = (data ?? []).map((row) => ({
    entityType: row.entity_type,
    entityId: row.entity_id,
    operation: row.operation,
    payload: row.payload,
  }));

  return Response.json({ serverTime, changes });
});
```

### Step 3: Paste Your Sync URL in the App
1. Switch to **Drachma → Settings → Accounts → Sync URL**.
2. Enter your deployed function link:
   `https://<your-project-ref>.supabase.co/functions/v1/drachma-sync`
3. Optionally paste your Supabase `anon` key or custom secret into **Bearer token**.
4. Tap **Save sync settings**, then tap **Sync now**.

---

## 3. Storage & RAM Optimizations

- **Lazy Workspace Initialization:** Drachma data is not loaded into RAM at app boot while you are in Lock-In mode (`App.tsx` + `DrachmaContext.tsx`).
- **SQLite Memory Cap (`src/db/client.ts`):** `PRAGMA cache_size = -2000` caps SQLite page cache at ~2 MB, paired with `WAL` and `temp_store = MEMORY`.
- **Zero Duplicate Queries & SQL Aggregates:** Monthly analytics reuse already-fetched arrays (`computeMonthlyAnalyticsFromData`), unpaid meal balances use SQL `SUM/COUNT/MIN`, and yearly reports use SQL `GROUP BY substr(date, 1, 7)` instead of loading a full year of rows into JS memory.
- **Image & Receipt Efficiency:** Web receipts are resized to `<= 1024px` JPEG (`0.65` quality); native receipts auto-delete orphaned files on update/delete; list views render a lightweight paperclip icon instead of decoding full images in scroll lists.
- **Queue Coalescing & Storage Compaction:** Synced rows are automatically deleted after sync, and **Drachma Settings → Compact storage & cache** runs orphan cleanup + `PRAGMA optimize` + `VACUUM`.
