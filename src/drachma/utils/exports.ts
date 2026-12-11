import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import type * as XLSXTypes from "xlsx";
import { getDb } from "@/db/client";
import { formatDateLabel, formatMonthYearLabel } from "@/utils/formatters";
import { formatCurrency } from "../constants";
import { getDrachmaSettings } from "../db/accounts";
import { exportDrachmaBackupJson, getMonthlyAnalytics, getYearlyReport } from "../db/budgetsAndReports";
import { listEmiPlansWithInstallments } from "../db/emis";
import { listExpensesByMonth } from "../db/expenses";
import { getMealLogsByMonth, listMealSettlements } from "../db/meals";
import { ExpenseRecord, MealLog } from "../types";

function triggerWebDownloadBytes(filename: string, bytes: Uint8Array | string, mimeType: string) {
  if (typeof document === "undefined") {
    return;
  }
  const part: BlobPart = typeof bytes === "string" ? bytes : new Uint8Array(bytes).buffer;
  const blob = new Blob([part], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sanitizeSpreadsheetCell(value: string | number): string | number {
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

function aoaToSafeSheet(XLSX: typeof XLSXTypes, rows: Array<Array<string | number>>): XLSXTypes.WorkSheet {
  return XLSX.utils.aoa_to_sheet(rows.map((row) => row.map(sanitizeSpreadsheetCell)));
}

export async function exportDrachmaJsonFile(accountId: string): Promise<void> {
  const json = await exportDrachmaBackupJson(accountId);
  const filename = `drachma-backup-${new Date().toISOString().slice(0, 10)}.json`;

  if (Platform.OS === "web") {
    triggerWebDownloadBytes(filename, json, "application/json;charset=utf-8");
    return;
  }

  const baseDir = FileSystem.documentDirectory ?? FileSystem.cacheDirectory;
  if (!baseDir) {
    throw new Error("Local file directory is unavailable.");
  }
  const uri = `${baseDir}${filename}`;
  await FileSystem.writeAsStringAsync(uri, json);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: "application/json",
      dialogTitle: "Export Drachma JSON Backup",
      UTI: "public.json",
    });
  }
}

export async function exportDrachmaExcelReport(
  accountId: string,
  scope: { kind: "month"; monthKey: string } | { kind: "year"; year: number },
): Promise<void> {
  const XLSX = await import("xlsx");
  const settings = await getDrachmaSettings(accountId);
  const db = await getDb();
  const workbook = XLSX.utils.book_new();

  if (scope.kind === "month") {
    const [analytics, mealLogs, expenses, emis, settlements] = await Promise.all([
      getMonthlyAnalytics(accountId, scope.monthKey),
      getMealLogsByMonth(accountId, scope.monthKey),
      listExpensesByMonth(accountId, scope.monthKey),
      listEmiPlansWithInstallments(accountId),
      listMealSettlements(accountId),
    ]);

    const summaryRows = [
      ["Drachma Monthly Report", formatMonthYearLabel(scope.monthKey)],
      ["Currency", settings.currency_code],
      ["Meals Total", analytics.mealsTotal],
      ["Meals Settled", analytics.mealsSettled],
      ["Meals Unpaid", analytics.mealsUnpaid],
      ["Expenses Total", analytics.expensesTotal],
      ["EMI Synced Total", analytics.emiSyncedTotal],
      ["Combined Outflow", analytics.combinedTotal],
      ["Daily Average Spend", Math.round(analytics.dailyAverageSpend * 100) / 100],
    ];
    XLSX.utils.book_append_sheet(workbook, aoaToSafeSheet(XLSX, summaryRows), "Summary");

    const mealSheetRows = [
      ["Date", "Meal", "Unit Price", "Quantity", "Total", "Status"],
      ...mealLogs.map((log) => [
        log.date,
        log.template_name,
        log.unit_price,
        log.quantity,
        log.unit_price * log.quantity,
        log.is_settled === 1 ? "Settled" : "Unpaid",
      ]),
    ];
    XLSX.utils.book_append_sheet(workbook, aoaToSafeSheet(XLSX, mealSheetRows), "Meals");

    const expenseSheetRows = [
      ["Date", "Title", "Category", "Amount", "Note", "EMI Linked"],
      ...expenses.map((exp) => [
        exp.date,
        exp.title,
        exp.category,
        exp.amount,
        exp.note ?? "",
        exp.emi_installment_id ? "Yes" : "No",
      ]),
    ];
    XLSX.utils.book_append_sheet(workbook, aoaToSafeSheet(XLSX, expenseSheetRows), "Expenses");

    const budgetSheetRows = [
      ["Category", "Budget", "Spent", "Remaining", "Status"],
      ...analytics.budgetPacing.map((item) => [
        item.category,
        item.budget,
        item.spent,
        item.remaining,
        item.status,
      ]),
    ];
    XLSX.utils.book_append_sheet(workbook, aoaToSafeSheet(XLSX, budgetSheetRows), "Budgets");

    const emiRows = [
      ["Plan", "Lender", "Monthly Amount", "Paid / Total", "Remaining Amount", "Next Due"],
      ...emis.map((plan) => [
        plan.title,
        plan.lender ?? "",
        plan.monthly_amount,
        `${plan.paidCount}/${plan.total_installments}`,
        plan.remainingAmount,
        plan.nextDueInstallment?.due_date ?? "Completed",
      ]),
    ];
    XLSX.utils.book_append_sheet(workbook, aoaToSafeSheet(XLSX, emiRows), "EMIs");

    const settlementRows = [
      ["Settled Date", "Up To Date", "Meals Count", "Amount", "Note"],
      ...settlements.map((s) => [
        s.settled_at.slice(0, 10),
        s.settled_up_to_date,
        s.meal_count,
        s.amount,
        s.note ?? "",
      ]),
    ];
    XLSX.utils.book_append_sheet(workbook, aoaToSafeSheet(XLSX, settlementRows), "Settlements");
  } else {
    const [yearly, yearMeals, yearExpenses] = await Promise.all([
      getYearlyReport(accountId, scope.year),
      db.getAllAsync<MealLog>(
        "SELECT * FROM drachma_meal_logs WHERE account_id = ? AND date LIKE ? ORDER BY date ASC",
        [accountId, `${scope.year}-%`],
      ),
      db.getAllAsync<ExpenseRecord>(
        "SELECT * FROM drachma_expenses WHERE account_id = ? AND date LIKE ? ORDER BY date DESC",
        [accountId, `${scope.year}-%`],
      ),
    ]);

    const yearlyRows = [
      ["Drachma Yearly Report", String(scope.year)],
      ["Currency", settings.currency_code],
      [],
      ["Month", "Meals Total", "Meals Unpaid", "Expenses Total", "EMI Synced", "Combined Total"],
      ...yearly.months.map((m) => [
        m.monthLabel,
        m.mealsTotal,
        m.mealsUnpaid,
        m.expensesTotal,
        m.emiTotal,
        m.combinedTotal,
      ]),
      ["Total", yearly.totalMeals, "", yearly.totalExpenses, yearly.totalEmi, yearly.grandTotal],
    ];
    XLSX.utils.book_append_sheet(workbook, aoaToSafeSheet(XLSX, yearlyRows), "Yearly Summary");

    XLSX.utils.book_append_sheet(
      workbook,
      aoaToSafeSheet(XLSX, [
        ["Date", "Meal", "Unit Price", "Qty", "Total", "Status"],
        ...yearMeals.map((log) => [
          log.date,
          log.template_name,
          log.unit_price,
          log.quantity,
          log.unit_price * log.quantity,
          log.is_settled === 1 ? "Settled" : "Unpaid",
        ]),
      ]),
      "Meals",
    );

    XLSX.utils.book_append_sheet(
      workbook,
      aoaToSafeSheet(XLSX, [
        ["Date", "Title", "Category", "Amount", "Note"],
        ...yearExpenses.map((exp) => [exp.date, exp.title, exp.category, exp.amount, exp.note ?? ""]),
      ]),
      "Expenses",
    );
  }

  const filename =
    scope.kind === "month"
      ? `drachma-report-${scope.monthKey}.xlsx`
      : `drachma-yearly-${scope.year}.xlsx`;

  if (Platform.OS === "web") {
    const out = XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    triggerWebDownloadBytes(
      filename,
      new Uint8Array(out),
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    return;
  }

  const base64 = XLSX.write(workbook, { type: "base64", bookType: "xlsx" });
  const baseDir = FileSystem.documentDirectory ?? FileSystem.cacheDirectory;
  if (!baseDir) {
    throw new Error("Local file directory is unavailable.");
  }
  const uri = `${baseDir}${filename}`;
  await FileSystem.writeAsStringAsync(uri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      dialogTitle: "Export Drachma Excel Report",
      UTI: "org.openxmlformats.spreadsheetml.sheet",
    });
  }
}

export async function exportDrachmaPdfReport(
  accountId: string,
  scope: { kind: "month"; monthKey: string } | { kind: "year"; year: number },
): Promise<void> {
  const settings = await getDrachmaSettings(accountId);
  const ccy = settings.currency_code;

  let title = "";
  let bodyHtml = "";

  if (scope.kind === "month") {
    const [analytics, expenses, mealLogs] = await Promise.all([
      getMonthlyAnalytics(accountId, scope.monthKey),
      listExpensesByMonth(accountId, scope.monthKey),
      getMealLogsByMonth(accountId, scope.monthKey),
    ]);
    title = `Drachma Monthly Report — ${formatMonthYearLabel(scope.monthKey)}`;

    const categoryRows = analytics.categoryTotals
      .map(
        (c) => `
          <tr>
            <td>${escapeHtml(c.category)}</td>
            <td class="num">${escapeHtml(formatCurrency(c.amount, ccy))}</td>
            <td class="num">${Math.round(c.share * 100)}%</td>
          </tr>`,
      )
      .join("");

    const expenseRows = expenses
      .slice(0, 80)
      .map(
        (exp) => `
          <tr>
            <td>${escapeHtml(formatDateLabel(exp.date))}</td>
            <td>${escapeHtml(exp.title)}</td>
            <td>${escapeHtml(exp.category)}</td>
            <td class="num">${escapeHtml(formatCurrency(exp.amount, ccy))}</td>
          </tr>`,
      )
      .join("");

    const mealRows = mealLogs
      .slice(0, 80)
      .map(
        (log) => `
          <tr>
            <td>${escapeHtml(formatDateLabel(log.date))}</td>
            <td>${escapeHtml(log.template_name)} × ${log.quantity}</td>
            <td>${log.is_settled === 1 ? "Settled" : "Unpaid"}</td>
            <td class="num">${escapeHtml(formatCurrency(log.unit_price * log.quantity, ccy))}</td>
          </tr>`,
      )
      .join("");

    bodyHtml = `
      <div class="grid">
        <div class="card"><div class="label">Combined Outflow</div><div class="val">${escapeHtml(formatCurrency(analytics.combinedTotal, ccy))}</div></div>
        <div class="card"><div class="label">Meals Total</div><div class="val">${escapeHtml(formatCurrency(analytics.mealsTotal, ccy))}</div></div>
        <div class="card"><div class="label">Unpaid Meals</div><div class="val">${escapeHtml(formatCurrency(analytics.mealsUnpaid, ccy))}</div></div>
        <div class="card"><div class="label">Expenses</div><div class="val">${escapeHtml(formatCurrency(analytics.expensesTotal, ccy))}</div></div>
      </div>

      <h2>Category Breakdown</h2>
      <table>
        <thead><tr><th>Category</th><th class="num">Amount</th><th class="num">Share</th></tr></thead>
        <tbody>${categoryRows || '<tr><td colspan="3">No spending logged this month.</td></tr>'}</tbody>
      </table>

      <h2>Expenses (${expenses.length})</h2>
      <table>
        <thead><tr><th>Date</th><th>Item</th><th>Category</th><th class="num">Amount</th></tr></thead>
        <tbody>${expenseRows || '<tr><td colspan="4">No expenses logged.</td></tr>'}</tbody>
      </table>
      ${expenses.length > 80 ? `<p class="truncation-note">Showing 80 of ${expenses.length} expenses (${expenses.length - 80} omitted). Export Excel for the complete list.</p>` : ""}

      <h2>Meals (${mealLogs.length})</h2>
      <table>
        <thead><tr><th>Date</th><th>Meal</th><th>Status</th><th class="num">Amount</th></tr></thead>
        <tbody>${mealRows || '<tr><td colspan="4">No meals logged.</td></tr>'}</tbody>
      </table>
      ${mealLogs.length > 80 ? `<p class="truncation-note">Showing 80 of ${mealLogs.length} meals (${mealLogs.length - 80} omitted). Export Excel for the complete list.</p>` : ""}
    `;
  } else {
    const yearly = await getYearlyReport(accountId, scope.year);
    title = `Drachma Yearly Report — ${scope.year}`;

    const monthRows = yearly.months
      .map(
        (m) => `
          <tr>
            <td>${escapeHtml(m.monthLabel)}</td>
            <td class="num">${escapeHtml(formatCurrency(m.mealsTotal, ccy))}</td>
            <td class="num">${escapeHtml(formatCurrency(m.expensesTotal, ccy))}</td>
            <td class="num">${escapeHtml(formatCurrency(m.emiTotal, ccy))}</td>
            <td class="num"><strong>${escapeHtml(formatCurrency(m.combinedTotal, ccy))}</strong></td>
          </tr>`,
      )
      .join("");

    bodyHtml = `
      <div class="grid">
        <div class="card"><div class="label">Annual Outflow</div><div class="val">${escapeHtml(formatCurrency(yearly.grandTotal, ccy))}</div></div>
        <div class="card"><div class="label">Annual Meals</div><div class="val">${escapeHtml(formatCurrency(yearly.totalMeals, ccy))}</div></div>
        <div class="card"><div class="label">Annual Expenses</div><div class="val">${escapeHtml(formatCurrency(yearly.totalExpenses, ccy))}</div></div>
        <div class="card"><div class="label">EMI Synced</div><div class="val">${escapeHtml(formatCurrency(yearly.totalEmi, ccy))}</div></div>
      </div>

      <h2>12-Month Breakdown</h2>
      <table>
        <thead><tr><th>Month</th><th class="num">Meals</th><th class="num">Expenses</th><th class="num">EMI</th><th class="num">Total</th></tr></thead>
        <tbody>${monthRows}</tbody>
      </table>
    `;
  }

  const html = `<!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <title>${escapeHtml(title)}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #12181A; padding: 28px; }
        h1 { font-size: 22px; margin: 0 0 4px; color: #0E5C55; }
        .sub { font-size: 12px; color: #5B6764; margin-bottom: 20px; }
        .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
        .card { border: 1px solid #E4E8E4; border-radius: 12px; padding: 12px; background: #F6F7F5; }
        .label { font-size: 11px; text-transform: uppercase; color: #5B6764; margin-bottom: 4px; }
        .val { font-size: 18px; font-weight: 600; }
        h2 { font-size: 15px; margin: 20px 0 8px; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 16px; }
        th, td { padding: 8px 6px; border-bottom: 1px solid #E4E8E4; text-align: left; }
        th { font-size: 11px; text-transform: uppercase; color: #5B6764; }
        .num { text-align: right; font-variant-numeric: tabular-nums; }
        .truncation-note { font-size: 11px; color: #5B6764; margin: -8px 0 16px; font-style: italic; }
      </style>
    </head>
    <body>
      <h1>${escapeHtml(title)}</h1>
      <div class="sub">Generated on ${escapeHtml(new Date().toLocaleString())}</div>
      ${bodyHtml}
    </body>
  </html>`;

  if (Platform.OS === "web") {
    await Print.printAsync({ html });
    return;
  }

  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: "application/pdf",
      dialogTitle: title,
      UTI: "com.adobe.pdf",
    });
  }
}
