export const isoDate = (date) =>
  new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export const daysAgo = (count) => {
  const date = new Date();
  date.setDate(date.getDate() - count);
  return isoDate(date);
};

export const formatCurrency = (amount) =>
  "₹" + Number(amount).toLocaleString("en-IN", { maximumFractionDigits: 2 });

/**
 * Convert a decimal string/number (e.g. "19.99") to exact integer paise
 * without floating-point errors like 1.005 * 100 === 100.49999999999999.
 */
function toPaise(value) {
  const str = String(value ?? "0").trim();
  const negative = str.startsWith("-");
  const clean = negative ? str.slice(1) : str;
  const [rupees = "0", paise = ""] = clean.split(".");
  const whole = Number(rupees || 0) * 100;
  const frac = Number((paise + "00").slice(0, 2));
  const total = whole + frac;
  return negative ? -total : total;
}

export const sumAmounts = (list) =>
  list.reduce((total, item) => total + toPaise(item.amount), 0) / 100;

export function groupTotals(list, keyOf) {
  const grouped = {};
  list.forEach((item) => {
    const key = keyOf(item);
    (grouped[key] ||= []).push(item);
  });
  return Object.entries(grouped).map(([label, items]) => [label, sumAmounts(items)]);
}

export const emptyTransaction = (defaultCategory = "Food", defaultMethod = "UPI") => ({
  kind: "expense",
  account: "",
  title: "",
  amount: "",
  category: defaultCategory,
  date: daysAgo(0),
  payment_method: defaultMethod,
  description: "",
});
