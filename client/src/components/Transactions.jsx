import TransactionList from "./TransactionList";
import { formatCurrency, sumAmounts } from "../utils";

export default function Transactions({
  expenses,
  from,
  setFrom,
  to,
  setTo,
  search,
  setSearch,
  kindFilter,
  setKindFilter,
  categoryFilter,
  setCategoryFilter,
  methodFilter,
  setMethodFilter,
  allCategories,
  methods,
  colors,
  busy,
  isAdmin,
  onEdit,
  onDelete,
}) {
  const invalidDateRange = Boolean(from && to && from > to);
  const query = search.trim().toLowerCase();

  const shown = invalidDateRange
    ? []
    : expenses.filter((item) => {
        if (from && item.date < from) return false;
        if (to && item.date > to) return false;
        if (kindFilter && item.kind !== kindFilter) return false;
        if (categoryFilter && item.category !== categoryFilter) return false;
        if (methodFilter && item.payment_method !== methodFilter) return false;
        if (query) {
          const haystack = `${item.title} ${item.category} ${item.description || ""} ${item.payment_method}`.toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      });

  return (
    <section className="card">
      <div className="filters">
        <label>
          From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <label>
          Type
          <select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
            <option value="">All</option>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        </label>
        <label>
          Category
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="">All</option>
            {allCategories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </label>
        <label>
          Payment method
          <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)}>
            <option value="">All</option>
            {methods.map((method) => (
              <option key={method}>{method}</option>
            ))}
          </select>
        </label>
        <label>
          Search
          <input
            value={search}
            placeholder="Title, category, note..."
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      {invalidDateRange && (
        <p className="error" role="alert">
          &quot;From&quot; date cannot be after &quot;To&quot; date.
        </p>
      )}
      <h2>
        Spent {formatCurrency(sumAmounts(shown.filter((item) => item.kind === "expense")))} · Received{" "}
        {formatCurrency(sumAmounts(shown.filter((item) => item.kind === "income")))}
      </h2>
      <TransactionList
        items={shown}
        colors={colors}
        busy={busy}
        isAdmin={isAdmin}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </section>
  );
}
