import { formatCurrency } from "../utils";

export default function TransactionList({ items, colors, busy, isAdmin, onEdit, onDelete }) {
  return (
    <ul className="rows">
      {items.map((item) => (
        <li key={item.id}>
          <span className="dot" style={{ background: colors[item.category] || "#34d399" }} aria-hidden="true" />
          <div className="grow">
            <strong>{item.title}</strong>
            <small>
              {item.date} · {item.category} · {item.payment_method}
              {item.description ? ` · ${item.description}` : ""}
            </small>
          </div>
          <b className={item.kind}>
            {item.kind === "income" ? "+" : "-"}
            {formatCurrency(item.amount)}
          </b>
          {isAdmin && (
            <>
              <button disabled={busy} aria-label={`Edit ${item.title}`} onClick={() => onEdit(item)}>
                Edit
              </button>
              <button
                className="danger"
                disabled={busy}
                aria-label={`Delete ${item.title}`}
                onClick={() => onDelete(item)}
              >
                Delete
              </button>
            </>
          )}
        </li>
      ))}
      {!items.length && <li>{busy ? "Loading..." : "No transactions yet."}</li>}
    </ul>
  );
}
