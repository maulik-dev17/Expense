export default function TransactionForm({
  editingId,
  form,
  setForm,
  accounts,
  expenseCategories,
  incomeCategories,
  methods,
  today,
  busy,
  onSubmit,
}) {
  const updateField = (name) => (event) => setForm({ ...form, [name]: event.target.value });
  const categoryOptions = form.kind === "income" ? incomeCategories : expenseCategories;

  return (
    <form className="card narrow" onSubmit={onSubmit}>
      <h2>{editingId ? "Edit transaction" : "Add transaction"}</h2>
      <label>
        Type
        <select
          value={form.kind}
          onChange={(e) => {
            const nextKind = e.target.value;
            const nextCategory = nextKind === "income" ? incomeCategories[0] : expenseCategories[0];
            setForm({ ...form, kind: nextKind, category: nextCategory });
          }}
        >
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
      </label>
      <label>
        Title
        <input required maxLength="100" value={form.title} onChange={updateField("title")} />
      </label>
      <label>
        Amount (₹)
        <input
          required
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          value={form.amount}
          onChange={updateField("amount")}
        />
      </label>
      <label>
        Category
        <select value={form.category} onChange={updateField("category")}>
          {categoryOptions.map((category) => (
            <option key={category}>{category}</option>
          ))}
        </select>
      </label>
      <label>
        Account
        <select value={form.account} onChange={updateField("account")}>
          <option value="">None</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Date
        <input required type="date" max={today} value={form.date} onChange={updateField("date")} />
      </label>
      <label>
        Payment method
        <select value={form.payment_method} onChange={updateField("payment_method")}>
          {methods.map((method) => (
            <option key={method}>{method}</option>
          ))}
        </select>
      </label>
      <label>
        Description (optional)
        <textarea maxLength="500" rows="3" value={form.description} onChange={updateField("description")} />
      </label>
      <button className="primary" disabled={busy}>
        {busy ? "Saving..." : "Save"}
      </button>
    </form>
  );
}
