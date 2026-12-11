import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import { getDb, withTransaction } from "@/db/client";
import { ExpenseCategory, ExpenseRecord } from "../types";
import { createId, enqueueSync, nowIso } from "./helpers";

const RECEIPTS_SUBDIR = "drachma-receipts/";

function compressWebDataUrl(dataUrl: string, maxDimension = 1024, quality = 0.65): Promise<string> {
  if (Platform.OS !== "web" || typeof document === "undefined" || typeof Image === "undefined") {
    return Promise.resolve(dataUrl);
  }
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function deleteManagedReceiptFile(uri: string | null | undefined): Promise<void> {
  if (!uri || Platform.OS === "web") return;
  const docDir = FileSystem.documentDirectory;
  if (!docDir || !uri.startsWith(`${docDir}${RECEIPTS_SUBDIR}`)) {
    return;
  }
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch {
    // Non-fatal cleanup
  }
}

export async function persistReceiptImage(sourceUri: string, base64?: string | null): Promise<string> {
  if (!sourceUri) {
    return sourceUri;
  }
  if (Platform.OS === "web") {
    const rawUrl =
      base64 && !sourceUri.startsWith("data:")
        ? `data:image/jpeg;base64,${base64}`
        : sourceUri;
    if (rawUrl.startsWith("data:")) {
      return compressWebDataUrl(rawUrl);
    }
    return rawUrl;
  }

  const docDir = FileSystem.documentDirectory;
  if (!docDir) {
    return sourceUri;
  }

  const receiptsDir = `${docDir}${RECEIPTS_SUBDIR}`;
  const dirInfo = await FileSystem.getInfoAsync(receiptsDir);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(receiptsDir, { intermediates: true });
  }

  if (sourceUri.startsWith(receiptsDir)) {
    return sourceUri;
  }

  const rawExt = sourceUri.split(".").pop()?.split("?")[0]?.toLowerCase() ?? "jpg";
  const safeExt = /^[a-z0-9]{2,5}$/.test(rawExt) ? rawExt : "jpg";
  const destUri = `${receiptsDir}${createId("rcpt")}.${safeExt}`;
  await FileSystem.copyAsync({ from: sourceUri, to: destUri });
  return destUri;
}

export async function cleanupOrphanedReceipts(): Promise<number> {
  if (Platform.OS === "web") return 0;
  const docDir = FileSystem.documentDirectory;
  if (!docDir) return 0;
  const receiptsDir = `${docDir}${RECEIPTS_SUBDIR}`;
  const info = await FileSystem.getInfoAsync(receiptsDir);
  if (!info.exists) return 0;

  const db = await getDb();
  const rows = await db.getAllAsync<{ receipt_uri: string }>(
    "SELECT receipt_uri FROM drachma_expenses WHERE receipt_uri IS NOT NULL",
  );
  const activeUris = new Set(rows.map((r) => r.receipt_uri));
  const files = await FileSystem.readDirectoryAsync(receiptsDir);

  let removed = 0;
  for (const file of files) {
    const fullUri = `${receiptsDir}${file}`;
    if (!activeUris.has(fullUri)) {
      await deleteManagedReceiptFile(fullUri);
      removed += 1;
    }
  }
  return removed;
}

export async function listExpensesByMonth(accountId: string, monthKey: string): Promise<ExpenseRecord[]> {
  const db = await getDb();
  return db.getAllAsync<ExpenseRecord>(
    "SELECT * FROM drachma_expenses WHERE account_id = ? AND date LIKE ? ORDER BY date DESC, created_at DESC",
    [accountId, `${monthKey}-%`],
  );
}

export async function listExpensesByDate(accountId: string, date: string): Promise<ExpenseRecord[]> {
  const db = await getDb();
  return db.getAllAsync<ExpenseRecord>(
    "SELECT * FROM drachma_expenses WHERE account_id = ? AND date = ? ORDER BY created_at DESC",
    [accountId, date],
  );
}

export async function createExpense(
  accountId: string,
  input: {
    date: string;
    title: string;
    amount: number;
    category: ExpenseCategory;
    note?: string | null;
    receiptUri?: string | null;
    emiInstallmentId?: string | null;
  },
): Promise<ExpenseRecord> {
  const title = input.title.trim();
  if (!title) {
    throw new Error("Enter an expense title or description.");
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("Enter an amount greater than 0.");
  }

  const timestamp = nowIso();
  const record: ExpenseRecord = {
    id: createId("exp"),
    account_id: accountId,
    date: input.date,
    title,
    amount: Math.round(input.amount * 100) / 100,
    category: input.category,
    note: input.note?.trim() || null,
    receipt_uri: input.receiptUri || null,
    emi_installment_id: input.emiInstallmentId || null,
    created_at: timestamp,
    updated_at: timestamp,
  };

  await withTransaction(async (tx) => {
    await tx.runAsync(
      `INSERT INTO drachma_expenses
       (id, account_id, date, title, amount, category, note, receipt_uri, emi_installment_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        record.id,
        accountId,
        record.date,
        record.title,
        record.amount,
        record.category,
        record.note,
        record.receipt_uri,
        record.emi_installment_id,
        record.created_at,
        record.updated_at,
      ],
    );
    await enqueueSync(tx, accountId, "expense", record.id, "upsert", record);
  });

  return record;
}

export async function updateExpense(
  accountId: string,
  expenseId: string,
  input: {
    date: string;
    title: string;
    amount: number;
    category: ExpenseCategory;
    note?: string | null;
    receiptUri?: string | null;
  },
): Promise<ExpenseRecord> {
  const title = input.title.trim();
  if (!title) {
    throw new Error("Enter an expense title or description.");
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("Enter an amount greater than 0.");
  }

  const db = await getDb();
  const existing = await db.getFirstAsync<ExpenseRecord>(
    "SELECT * FROM drachma_expenses WHERE id = ? AND account_id = ?",
    [expenseId, accountId],
  );
  if (!existing) {
    throw new Error("Expense record not found.");
  }

  const nextReceiptUri = input.receiptUri !== undefined ? input.receiptUri : existing.receipt_uri;
  const updated: ExpenseRecord = {
    ...existing,
    date: input.date,
    title,
    amount: Math.round(input.amount * 100) / 100,
    category: input.category,
    note: input.note?.trim() || null,
    receipt_uri: nextReceiptUri,
    updated_at: nowIso(),
  };

  await withTransaction(async (tx) => {
    await tx.runAsync(
      `UPDATE drachma_expenses
       SET date = ?, title = ?, amount = ?, category = ?, note = ?, receipt_uri = ?, updated_at = ?
       WHERE id = ? AND account_id = ?`,
      [
        updated.date,
        updated.title,
        updated.amount,
        updated.category,
        updated.note,
        updated.receipt_uri,
        updated.updated_at,
        expenseId,
        accountId,
      ],
    );
    await enqueueSync(tx, accountId, "expense", updated.id, "upsert", updated);
  });

  if (existing.receipt_uri && existing.receipt_uri !== nextReceiptUri) {
    await deleteManagedReceiptFile(existing.receipt_uri);
  }

  return updated;
}

export async function deleteExpense(accountId: string, expenseId: string): Promise<void> {
  const db = await getDb();
  const existing = await db.getFirstAsync<{ receipt_uri: string | null }>(
    "SELECT receipt_uri FROM drachma_expenses WHERE id = ? AND account_id = ?",
    [expenseId, accountId],
  );

  const timestamp = nowIso();
  await withTransaction(async (tx) => {
    await tx.runAsync(
      "UPDATE drachma_emi_installments SET synced_expense_id = NULL, updated_at = ? WHERE account_id = ? AND synced_expense_id = ?",
      [timestamp, accountId, expenseId],
    );
    await tx.runAsync("DELETE FROM drachma_expenses WHERE id = ? AND account_id = ?", [
      expenseId,
      accountId,
    ]);
    await enqueueSync(tx, accountId, "expense", expenseId, "delete");
  });

  if (existing?.receipt_uri) {
    await deleteManagedReceiptFile(existing.receipt_uri);
  }
}
