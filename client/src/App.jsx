import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ToastContainer, toast } from "react-toastify";
import * as api from "./api";
import Login from "./Login";
import "react-toastify/dist/ReactToastify.css";
import "./App.css";

gsap.registerPlugin(useGSAP);
const Scene = lazy(() => import("./Scene"));
const PALETTE = ["#f59e0b", "#06b6d4", "#ec4899", "#8b5cf6", "#22c55e", "#3b82f6", "#f43f5e", "#94a3b8"];
const CATEGORIES = ["Food", "Travel", "Shopping", "Bills", "Health", "Education", "Entertainment", "Other"];
const INCOME = ["Salary", "Other income"];
const COLORS = Object.fromEntries(CATEGORIES.map((c, i) => [c, PALETTE[i]]));
const METHODS = ["UPI", "Cash", "Card", "Bank transfer"];
const iso = (d) => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
const money = (n) => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const sum = (list) => list.reduce((t, e) => t + Math.round(e.amount * 100), 0) / 100;
const blank = () => ({ kind: "expense", account: "", title: "", amount: "", category: "Food", date: daysAgo(0), payment_method: "UPI", description: "" });

function group(list, keyOf) {
  const out = {};
  list.forEach((e) => (out[keyOf(e)] ||= []).push(e));
  return Object.entries(out).map(([label, items]) => [label, sum(items)]);
}

function Bars({ data }) {
  const max = Math.max(1, ...data.map(([, v]) => v));
  if (!data.length) return <p>No spending this month.</p>;
  return (
    <ul className="bars">
      {data.map(([label, value]) => (
        <li key={label}>
          <span>{label}</span>
          <div><i style={{ width: `${(value / max) * 100}%`, background: COLORS[label] }} /></div>
          <b>{money(value)}</b>
        </li>
      ))}
    </ul>
  );
}

// Add, edit and delete for accounts, goals and budgets
function Manager({ title, path, items, fields, run, children }) {
  const [draft, setDraft] = useState({});
  const submit = async (e) => {
    e.preventDefault();
    if (await run(() => api.save(path, draft.id, draft), "Saved")) setDraft({});
  };
  return (
    <section className="card">
      <h2>{title}</h2>
      <ul className="rows">
        {items.map((item) => (
          <li key={item.id}>
            <div className="grow">{children(item)}</div>
            <button onClick={() => setDraft(item)}>Edit</button>
            <button className="danger" onClick={() => window.confirm("Delete this?") && run(() => api.remove(path, item.id), "Deleted")}>Delete</button>
          </li>
        ))}
      </ul>
      <form onSubmit={submit}>
        {fields.map(([name, label, options]) => (
          <label key={name}>{label}
            {options ? (
              <select required value={draft[name] ?? ""} onChange={(e) => setDraft({ ...draft, [name]: e.target.value })}>
                <option value="">Choose</option>
                {options.map((o) => <option key={o}>{o}</option>)}
              </select>
            ) : (
              <input required value={draft[name] ?? ""} type={name === "name" ? "text" : "number"} step="0.01"
                onChange={(e) => setDraft({ ...draft, [name]: e.target.value })} />
            )}
          </label>
        ))}
        <button className="primary">{draft.id ? "Save changes" : "Add"}</button>
        {draft.id && <button type="button" onClick={() => setDraft({})}>Cancel</button>}
      </form>
    </section>
  );
}

const Meter = ({ value, max }) => (
  <div className={value > max ? "meter over" : "meter"}><i style={{ width: `${Math.min(100, (value / max) * 100)}%` }} /></div>
);

export default function App() {
  const [inside, setInside] = useState(!!sessionStorage.getItem("token"));
  const logout = async () => {
    await api.logout().catch(() => {});
    setInside(false);
    toast.info("Logged out");
  };
  return (
    <>
      {inside ? <Tracker onLogout={logout} />
        : <Login onLogin={() => { setInside(true); toast.success("Welcome back"); }} />}
      <ToastContainer position="top-center" autoClose={2500} theme="colored" />
    </>
  );
}

function Tracker({ onLogout }) {
  const [data, setData] = useState({ expenses: [], accounts: [], goals: [], budgets: [] });
  const [tab, setTab] = useState("Overview");
  const [form, setForm] = useState(blank);
  const [id, setId] = useState(null);
  const [from, setFrom] = useState(daysAgo(30));
  const [to, setTo] = useState(daysAgo(0));
  const [search, setSearch] = useState("");
  const [flow, setFlow] = useState("expense");
  const [range, setRange] = useState("Days");
  const [three, setThree] = useState(false);
  const [busy, setBusy] = useState(true);
  const page = useRef(null);

  const load = async () => {
    const [expenses, accounts, goals, budgets] = await Promise.all(
      ["expenses", "accounts", "goals", "budgets"].map(api.list));
    setData({ expenses, accounts, goals, budgets });
  };
  const run = async (action, done) => {
    setBusy(true);
    try {
      await action();
      await load();
      toast.success(done);
      return true;
    } catch (e) {
      toast.error(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    Promise.resolve().then(load).catch((e) => toast.error(e.message)).finally(() => setBusy(false));
  }, []);

  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.from(".card", { y: 28, autoAlpha: 0, stagger: 0.06, duration: 0.5, ease: "power3.out", clearProps: "all" });
  }, { scope: page, dependencies: [tab], revertOnUpdate: true });

  const today = daysAgo(0);
  const thisMonth = today.slice(0, 7);
  const last = new Date();
  last.setDate(0); // last day of the previous month
  const inMonth = (month, kind) => data.expenses.filter((e) => e.kind === kind && e.date.startsWith(month));
  const spent = sum(inMonth(thisMonth, "expense"));
  const earned = sum(inMonth(thisMonth, "income"));
  const before = sum(inMonth(iso(last).slice(0, 7), "expense"));
  const balance = data.accounts.reduce((t, a) => t + Number(a.balance), 0);

  const categories = useMemo(() => group(
    data.expenses.filter((e) => e.kind === "expense" && e.date.startsWith(daysAgo(0).slice(0, 7))),
    (e) => e.category).sort((a, b) => b[1] - a[1]), [data]);

  const points = Array.from({ length: range === "Days" ? 14 : 6 }, (_, i) => {
    if (range === "Days") return daysAgo(13 - i);
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - 5 + i);
    return iso(d).slice(0, 7);
  }).map((key) => [key, sum(inMonth(key, flow))]);
  const peak = Math.max(1, ...points.map(([, v]) => v));

  const donut = categories.map(([c, v], i) => {
    const start = (categories.slice(0, i).reduce((t, [, x]) => t + x, 0) / spent) * 100;
    return `${COLORS[c]} ${start}% ${start + (v / spent) * 100}%`;
  }).join(", ");

  const shown = data.expenses.filter((e) => e.date >= from && e.date <= to &&
    `${e.title} ${e.category}`.toLowerCase().includes(search.toLowerCase()));

  const open = (e) => {
    setId(e?.id ?? null);
    setForm(e ? { ...e, account: e.account ?? "" } : { ...blank(), account: data.accounts[0]?.id ?? "" });
    setTab("Add");
  };
  const submit = async (event) => {
    event.preventDefault();
    if (await run(() => api.save("expenses", id, { ...form, account: form.account || null }), "Transaction saved")) {
      if (form.date < from) setFrom(form.date);
      setTab("Transactions");
    }
  };
  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });

  const rows = (list) => (
    <ul className="rows">
      {list.map((e) => (
        <li key={e.id}>
          <span className="dot" style={{ background: COLORS[e.category] || "#34d399" }} />
          <div className="grow"><strong>{e.title}</strong><small>{e.date} · {e.category} · {e.payment_method}</small></div>
          <b className={e.kind}>{e.kind === "income" ? "+" : "-"}{money(Number(e.amount))}</b>
          <button onClick={() => open(e)}>Edit</button>
          <button className="danger" disabled={busy}
            onClick={() => window.confirm(`Delete ${e.title}?`) && run(() => api.remove("expenses", e.id), "Deleted")}>Delete</button>
        </li>
      ))}
      {!list.length && <li>{busy ? "Loading..." : "No transactions yet."}</li>}
    </ul>
  );

  const change = before ? Math.round(((spent - before) / before) * 100) : null;
  const cards = [
    ["Total balance", money(balance), `${data.accounts.length} account(s)`],
    ["Income this month", money(earned), `Saved ${money(earned - spent)}`],
    ["Spent this month", money(spent), change === null ? "No data for last month" : `${change > 0 ? "▲" : "▼"} ${Math.abs(change)}% vs last month`],
    ["Spent today", money(sum(data.expenses.filter((e) => e.kind === "expense" && e.date === today))), today],
  ];

  return (
    <main ref={page}>
      <header>
        <strong className="brand">My expenses</strong>
        <nav>
          {["Overview", "Transactions", "Planning", "Add"].map((t) => (
            <button key={t} aria-current={tab === t ? "page" : undefined}
              onClick={() => (t === "Add" ? open() : setTab(t))}>{t === "Add" ? "+ Add" : t}</button>
          ))}
        </nav>
        <button onClick={onLogout}>Log out</button>
      </header>

      {tab === "Overview" && (
        <div className="grid">
          {cards.map(([label, value, note]) => (
            <div className="card stat" key={label}>{label}<b>{value}</b><small>{note}</small></div>
          ))}
          <section className="card half">
            <h2>Cash flow</h2>
            <div className="chips">
              {["expense", "income"].map((k) => <button key={k} aria-pressed={flow === k} onClick={() => setFlow(k)}>{k}</button>)}
              {["Days", "Months"].map((k) => <button key={k} aria-pressed={range === k} onClick={() => setRange(k)}>{k}</button>)}
            </div>
            <div className="columns">
              {points.map(([key, v]) => (
                <button key={key} title={`${key}: ${money(v)}`} aria-label={`${key}: ${money(v)}`} onClick={() => toast.info(`${key}: ${money(v)}`)}>
                  <i style={{ height: `${(v / peak) * 100}%` }} />
                  <small>{range === "Days" ? key.slice(8) : key.slice(5)}</small>
                </button>
              ))}
            </div>
          </section>
          <section className="card half">
            <h2>Spending this month</h2>
            <div className="chips"><button aria-pressed={three} onClick={() => setThree(!three)}>3D view</button></div>
            {three && categories.length > 0 ? (
              <Suspense fallback={<p>Loading...</p>}><Scene data={categories} colors={COLORS} /></Suspense>
            ) : (
              <div className="donut" style={{ background: `conic-gradient(${donut || "#2a2f3a 0 100%"})` }}>
                <span>Top category<b>{categories[0]?.[0] ?? "None"}</b></span>
              </div>
            )}
            <Bars data={categories} />
          </section>
          <section className="card half"><h2>Recent transactions</h2>{rows(data.expenses.slice(0, 5))}</section>
          <section className="card half">
            <h2>Goals and budgets</h2>
            {data.goals.map((g) => (
              <div key={g.id}>{g.name}: {money(+g.saved)} of {money(+g.target)}<Meter value={+g.saved} max={+g.target} /></div>
            ))}
            {data.budgets.map((b) => {
              const used = categories.find(([c]) => c === b.category)?.[1] ?? 0;
              return <div key={b.id}>{b.category}: {money(used)} of {money(+b.limit)}<Meter value={used} max={+b.limit} /></div>;
            })}
            {!data.goals.length && !data.budgets.length && <p>Add them in Planning.</p>}
          </section>
        </div>
      )}

      {tab === "Transactions" && (
        <section className="card">
          <div className="filters">
            <label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
            <label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
            <label>Search<input value={search} placeholder="Title or category" onChange={(e) => setSearch(e.target.value)} /></label>
          </div>
          <h2>Spent {money(sum(shown.filter((e) => e.kind === "expense")))} · Received {money(sum(shown.filter((e) => e.kind === "income")))}</h2>
          {rows(shown)}
        </section>
      )}

      {tab === "Planning" && (
        <div className="grid">
          <Manager title="Accounts" path="accounts" items={data.accounts} run={run}
            fields={[["name", "Name"], ["opening_balance", "Opening balance (₹)"]]}>
            {(a) => <>{a.name}<b> {money(+a.balance)}</b></>}
          </Manager>
          <Manager title="Savings goals" path="goals" items={data.goals} run={run}
            fields={[["name", "Name"], ["target", "Target (₹)"], ["saved", "Saved so far (₹)"]]}>
            {(g) => <>{g.name}<small>{money(+g.saved)} of {money(+g.target)}</small></>}
          </Manager>
          <Manager title="Monthly budgets" path="budgets" items={data.budgets} run={run}
            fields={[["category", "Category", CATEGORIES], ["limit", "Limit (₹)"]]}>
            {(b) => <>{b.category}<small>{money(+b.limit)} a month</small></>}
          </Manager>
        </div>
      )}

      {tab === "Add" && (
        <form className="card narrow" onSubmit={submit}>
          <h2>{id ? "Edit transaction" : "Add transaction"}</h2>
          <label>Type
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value, category: e.target.value === "income" ? "Salary" : "Food" })}>
              <option value="expense">Expense</option><option value="income">Income</option>
            </select>
          </label>
          <label>Title<input required maxLength="100" value={form.title} onChange={set("title")} /></label>
          <label>Amount (₹)<input required type="number" inputMode="decimal" min="0.01" step="0.01" value={form.amount} onChange={set("amount")} /></label>
          <label>Category
            <select value={form.category} onChange={set("category")}>
              {(form.kind === "income" ? INCOME : CATEGORIES).map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label>Account
            <select value={form.account} onChange={set("account")}>
              <option value="">None</option>
              {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
          <label>Date<input required type="date" max={today} value={form.date} onChange={set("date")} /></label>
          <label>Payment method
            <select value={form.payment_method} onChange={set("payment_method")}>
              {METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
          <label>Description (optional)<input maxLength="500" value={form.description} onChange={set("description")} /></label>
          <button className="primary" disabled={busy}>Save</button>
        </form>
      )}
    </main>
  );
}
