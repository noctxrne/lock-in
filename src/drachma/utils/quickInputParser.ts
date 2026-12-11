import { getTodayDateKey } from "@/utils/formatters";
import { CATEGORY_META } from "../constants";
import { ExpenseCategory } from "../types";

export type ParsedQuickExpense = {
  valid: boolean;
  amount: number | null;
  title: string;
  category: ExpenseCategory;
  date: string;
  note: string | null;
};

function shiftDays(dateKey: string, delta: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function capitalizeSentence(text: string): string {
  const cleaned = text.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function inferExpenseCategory(text: string): ExpenseCategory {
  const lower = text.toLowerCase();
  for (const meta of CATEGORY_META) {
    if (meta.name === "Meals" || meta.name === "Other") {
      continue;
    }
    for (const keyword of meta.keywords) {
      const regex = new RegExp(`\\b${keyword}\\b`, "i");
      if (regex.test(lower)) {
        return meta.name;
      }
    }
  }
  return "Other";
}

export function parseQuickExpenseInput(
  rawInput: string,
  defaultDate = getTodayDateKey(),
): ParsedQuickExpense {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      amount: null,
      title: "",
      category: "Other",
      date: defaultDate,
      note: null,
    };
  }

  let working = trimmed;
  let targetDate = defaultDate;

  // Extract relative date tokens ("today", "yesterday")
  if (/\byesterday\b/i.test(working)) {
    targetDate = shiftDays(getTodayDateKey(), -1);
    working = working.replace(/\byesterday\b/gi, " ");
  } else if (/\btoday\b/i.test(working)) {
    targetDate = getTodayDateKey();
    working = working.replace(/\btoday\b/gi, " ");
  }

  // Extract explicit hash note if provided (e.g. "coffee 150 #team")
  let note: string | null = null;
  const hashMatch = working.match(/#([a-zA-Z0-9_-]+)/);
  if (hashMatch) {
    note = hashMatch[1].replace(/[-_]/g, " ");
    working = working.replace(hashMatch[0], " ");
  }

  // Extract currency-prefixed or standalone numeric amount (supporting Western & Indian grouping).
  // Prefer currency-prefixed amounts, otherwise the last numeric token so leading numbers in titles
  // (e.g. "2026 tax 500") are preserved.
  const amountRegex =
    /(?:(₹|\$|€|£|\brs\.?|\binr|\busd|\beur|\bgbp)\s*|(?<!\w))(\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3}|\d+)(?:\.(\d{1,2}))?(?!\w)/gi;
  const matches = [...working.matchAll(amountRegex)];
  const chosenMatch =
    matches.find((m) => Boolean(m[1])) ?? (matches.length > 0 ? matches[matches.length - 1] : null);

  let amount: number | null = null;
  if (chosenMatch && chosenMatch.index !== undefined) {
    const integerPart = chosenMatch[2].replace(/,/g, "");
    const decimalPart = chosenMatch[3] ? `.${chosenMatch[3]}` : "";
    const parsed = Number(`${integerPart}${decimalPart}`);
    if (Number.isFinite(parsed) && parsed > 0) {
      amount = parsed;
      working =
        working.slice(0, chosenMatch.index) +
        " " +
        working.slice(chosenMatch.index + chosenMatch[0].length);
    }
  }

  // Clean leftover stray currency symbols or punctuation
  working = working.replace(/[₹$€£]/g, " ").replace(/\s+/g, " ").trim();

  const category = inferExpenseCategory(working);
  const title = capitalizeSentence(working) || (category !== "Other" ? category : "");

  return {
    valid: Boolean(amount && amount > 0 && title.length > 0),
    amount,
    title,
    category,
    date: targetDate,
    note,
  };
}
