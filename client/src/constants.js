export const PALETTE = [
  "#f59e0b",
  "#06b6d4",
  "#ec4899",
  "#8b5cf6",
  "#22c55e",
  "#3b82f6",
  "#f43f5e",
  "#94a3b8",
];

export const DEFAULT_EXPENSE_CATEGORIES = [
  "Food",
  "Travel",
  "Shopping",
  "Bills",
  "Health",
  "Education",
  "Entertainment",
  "Other",
];

export const DEFAULT_INCOME_CATEGORIES = ["Salary", "Other income"];
export const DEFAULT_METHODS = ["UPI", "Cash", "Card", "Bank transfer"];

export function buildCategoryColors(categories = DEFAULT_EXPENSE_CATEGORIES) {
  return Object.fromEntries(categories.map((c, i) => [c, PALETTE[i % PALETTE.length]]));
}

export const COLORS = buildCategoryColors();
