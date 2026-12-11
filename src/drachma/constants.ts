import { AppIconName } from "@/components/AppIcon";
import { CurrencyCode, ExpenseCategory } from "./types";

export const DEFAULT_ACCOUNT_ID = "local-default";

export type CurrencyMeta = {
  code: CurrencyCode;
  symbol: string;
  label: string;
  locale: string;
};

export const CURRENCY_OPTIONS: CurrencyMeta[] = [
  { code: "INR", symbol: "₹", label: "INR (₹)", locale: "en-IN" },
  { code: "USD", symbol: "$", label: "USD ($)", locale: "en-US" },
  { code: "EUR", symbol: "€", label: "EUR (€)", locale: "de-DE" },
  { code: "GBP", symbol: "£", label: "GBP (£)", locale: "en-GB" },
];

export function getCurrencyMeta(code: CurrencyCode): CurrencyMeta {
  return CURRENCY_OPTIONS.find((item) => item.code === code) ?? CURRENCY_OPTIONS[0];
}

export function formatCurrency(amount: number, currencyCode: CurrencyCode = "INR", decimals?: number): string {
  const meta = getCurrencyMeta(currencyCode);
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const hasFraction = Math.abs(abs - Math.round(abs)) > 0.004;
  const fractionDigits = decimals !== undefined ? decimals : hasFraction ? 2 : 0;

  try {
    const formatted = abs.toLocaleString(meta.locale, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    });
    return `${safe < 0 ? "-" : ""}${meta.symbol}${formatted}`;
  } catch {
    return `${safe < 0 ? "-" : ""}${meta.symbol}${abs.toFixed(fractionDigits)}`;
  }
}

export type CategoryMeta = {
  name: ExpenseCategory;
  icon: AppIconName;
  color: string;
  keywords: string[];
};

export const CATEGORY_META: CategoryMeta[] = [
  {
    name: "Coffee & Snacks",
    icon: "coffee-outline",
    color: "#8A5A10",
    keywords: ["coffee", "tea", "chai", "latte", "espresso", "snack", "snacks", "cafe", "bakery", "pastry", "juice"],
  },
  {
    name: "Groceries",
    icon: "cart-outline",
    color: "#0E5C55",
    keywords: ["grocery", "groceries", "milk", "bread", "egg", "eggs", "veg", "vegetables", "fruit", "fruits", "mart", "supermarket", "zepto", "blinkit", "instamart"],
  },
  {
    name: "Food & Dining",
    icon: "silverware-fork-knife",
    color: "#B45309",
    keywords: ["food", "lunch", "dinner", "breakfast", "restaurant", "swiggy", "zomato", "pizza", "burger", "biryani", "meal", "dining"],
  },
  {
    name: "Bills & Utilities",
    icon: "receipt-text-outline",
    color: "#1D4E9E",
    keywords: ["bill", "bills", "electricity", "water", "gas", "wifi", "internet", "broadband", "recharge", "mobile", "phone", "rent", "utility"],
  },
  {
    name: "Travel & Fuel",
    icon: "car-outline",
    color: "#0369A1",
    keywords: ["uber", "ola", "rapido", "auto", "cab", "taxi", "bus", "metro", "train", "flight", "petrol", "diesel", "fuel", "parking", "toll", "travel"],
  },
  {
    name: "Shopping",
    icon: "shopping-outline",
    color: "#6D28D9",
    keywords: ["amazon", "flipkart", "clothes", "shirt", "shoes", "shopping", "mall", "store", "gift"],
  },
  {
    name: "Health",
    icon: "medical-bag",
    color: "#B42318",
    keywords: ["medicine", "pharmacy", "doctor", "clinic", "hospital", "health", "gym", "dentist", "lab"],
  },
  {
    name: "Entertainment",
    icon: "movie-open-outline",
    color: "#BE185D",
    keywords: ["movie", "netflix", "spotify", "prime", "cinema", "game", "concert", "ticket"],
  },
  {
    name: "EMI & Loans",
    icon: "credit-card-clock-outline",
    color: "#4338CA",
    keywords: ["emi", "loan", "installment", "credit", "finance"],
  },
  {
    name: "Education",
    icon: "book-open-variant",
    color: "#0F766E",
    keywords: ["book", "books", "course", "tuition", "udemy", "school", "college", "exam"],
  },
  {
    name: "Meals",
    icon: "food-apple-outline",
    color: "#0E5C55",
    keywords: ["tiffin", "mess", "canteen"],
  },
  {
    name: "Other",
    icon: "dots-horizontal-circle-outline",
    color: "#5B6764",
    keywords: [],
  },
];

export const EXPENSE_LOG_CATEGORIES: ExpenseCategory[] = CATEGORY_META.filter(
  (item) => item.name !== "Meals",
).map((item) => item.name);

export const BUDGET_CATEGORIES: ExpenseCategory[] = CATEGORY_META.map((item) => item.name);

export function getCategoryMeta(category: ExpenseCategory): CategoryMeta {
  return CATEGORY_META.find((item) => item.name === category) ?? CATEGORY_META[CATEGORY_META.length - 1];
}

export const DEFAULT_MEAL_TEMPLATES: Array<{ name: string; price: number }> = [
  { name: "Lunch", price: 100 },
  { name: "Dinner", price: 100 },
  { name: "Tea & Snacks", price: 40 },
];
