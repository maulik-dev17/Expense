import { useState } from "react";
import * as api from "../api";

// Add, edit and delete for accounts, goals and budgets
export default function Manager({ title, path, items, fields, runAction, busy, isAdmin, emptyText, children }) {
  const [draft, setDraft] = useState({});

  const submit = async (event) => {
    event.preventDefault();
    // Send only editable fields (skip read-only fields like `balance`).
    const payload = Object.fromEntries(fields.map(([name]) => [name, draft[name] ?? ""]));
    if (await runAction(() => api.save(path, draft.id, payload), "Saved")) {
      setDraft({});
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm("Delete this?")) return;
    const deleted = await runAction(() => api.remove(path, item.id), "Deleted");
    if (deleted && draft.id === item.id) {
      setDraft({});
    }
  };

  return (
    <section className="card">
      <h2>{title}</h2>
      <ul className="rows">
        {items.map((item) => {
          const itemLabel = item.name || item.category || "item";
          return (
            <li key={item.id}>
              <div className="grow">{children(item)}</div>
              {isAdmin && (
                <>
                  <button
                    disabled={busy}
                    aria-label={`Edit ${itemLabel}`}
                    onClick={() => setDraft(item)}
                  >
                    Edit
                  </button>
                  <button
                    className="danger"
                    disabled={busy}
                    aria-label={`Delete ${itemLabel}`}
                    onClick={() => handleDelete(item)}
                  >
                    Delete
                  </button>
                </>
              )}
            </li>
          );
        })}
        {!items.length && <li>{busy ? "Loading..." : emptyText || "Nothing here yet."}</li>}
      </ul>
      {isAdmin && (
        <form onSubmit={submit}>
          {fields.map(([name, label, options, inputProps = {}]) => (
            <label key={name}>
              {label}
              {options ? (
                <select
                  required
                  value={draft[name] ?? ""}
                  onChange={(e) => setDraft({ ...draft, [name]: e.target.value })}
                >
                  <option value="">Choose</option>
                  {options.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              ) : (
                <input
                  required
                  value={draft[name] ?? ""}
                  type={name === "name" ? "text" : "number"}
                  step={name === "name" ? undefined : "0.01"}
                  onChange={(e) => setDraft({ ...draft, [name]: e.target.value })}
                  {...inputProps}
                />
              )}
            </label>
          ))}
          <button className="primary" disabled={busy}>
            {busy ? "Saving..." : draft.id ? "Save changes" : "Add"}
          </button>
          {draft.id && (
            <button type="button" disabled={busy} onClick={() => setDraft({})}>
              Cancel
            </button>
          )}
        </form>
      )}
    </section>
  );
}
