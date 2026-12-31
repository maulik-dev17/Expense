import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ToastContainer, toast } from "react-toastify";
import * as api from "./api";
import Login from "./Login";
import Manager from "./components/Manager";
import Overview from "./components/Overview";
import Transactions from "./components/Transactions";
import TransactionForm from "./components/TransactionForm";
import {
  buildCategoryColors,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_METHODS,
} from "./constants";
import { daysAgo, emptyTransaction, formatCurrency, groupTotals, isoDate, sumAmounts } from "./utils";
import "react-toastify/dist/ReactToastify.css";
import "./App.css";

gsap.registerPlugin(useGSAP);

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(Boolean(sessionStorage.getItem("token")));
  const [currentUser, setCurrentUser] = useState(null);

  const handleUnauthorized = useCallback(() => {
    setIsLoggedIn(false);
    setCurrentUser(null);
    toast.error("Session expired. Please log in again.");
  }, []);

  useEffect(() => {
    api.setUnauthorizedHandler(handleUnauthorized);
    return () => api.setUnauthorizedHandler(null);
  }, [handleUnauthorized]);

  const handleLogin = (user) => {
    setCurrentUser(user);
    setIsLoggedIn(true);
    toast.success("Welcome back");
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setCurrentUser(null);
    setIsLoggedIn(false);
    toast.info("Logged out");
  };

  return (
    <>
      {isLoggedIn ? (
        <Tracker initialUser={currentUser} onLogout={handleLogout} />
      ) : (
        <Login onLogin={handleLogin} />
      )}
      <ToastContainer position="top-center" autoClose={2500} theme="colored" />
    </>
  );
}

function Tracker({ initialUser, onLogout }) {
  const [user, setUser] = useState(initialUser);
  const [meta, setMeta] = useState({
    expense_categories: DEFAULT_EXPENSE_CATEGORIES,
    income_categories: DEFAULT_INCOME_CATEGORIES,
    payment_methods: DEFAULT_METHODS,
  });
  const [records, setRecords] = useState({ expenses: [], accounts: [], goals: [], budgets: [] });
  const [tab, setTab] = useState("Overview");
  const [form, setForm] = useState(() => emptyTransaction());
  const [editingId, setEditingId] = useState(null);
  const [from, setFrom] = useState(() => daysAgo(30));
  const [to, setTo] = useState(() => daysAgo(0));
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [flow, setFlow] = useState("expense");
  const [range, setRange] = useState("Days");
  const [show3D, setShow3D] = useState(false);
  const [busy, setBusy] = useState(true);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const pageRef = useRef(null);

  const isAdmin = Boolean(user?.is_admin);
  const expenseCategories = meta.expense_categories;
  const incomeCategories = meta.income_categories;
  const allCategories = useMemo(
    () => [...expenseCategories, ...incomeCategories],
    [expenseCategories, incomeCategories]
  );
  const methods = meta.payment_methods;
  const colors = useMemo(() => buildCategoryColors(expenseCategories), [expenseCategories]);

  const loadData = useCallback(async (signal) => {
    const [meData, metaData, expenses, accounts, goals, budgets] = await Promise.all([
      api.getMe(signal),
      api.getMeta(signal),
      api.list("expenses", signal),
      api.list("accounts", signal),
      api.list("goals", signal),
      api.list("budgets", signal),
    ]);
    setUser(meData);
    setMeta(metaData);
    setRecords({ expenses, accounts, goals, budgets });
    setLoadError("");
  }, []);

  const refreshData = useCallback(async () => {
    setBusy(true);
    try {
      await loadData();
    } catch (err) {
      if (err?.name !== "AbortError") {
        setLoadError(err.message);
        toast.error(err.message);
      }
    } finally {
      setBusy(false);
      setInitialLoading(false);
    }
  }, [loadData]);

  const runAction = async (action, doneMessage) => {
    setBusy(true);
    try {
      await action();
      await loadData();
      toast.success(doneMessage);
      return true;
    } catch (err) {
      if (err?.name !== "AbortError") toast.error(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve()
      .then(() => loadData(controller.signal))
      .catch((err) => {
        if (err?.name !== "AbortError") {
          setLoadError(err.message);
          toast.error(err.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setBusy(false);
          setInitialLoading(false);
        }
      });
    return () => controller.abort();
  }, [loadData]);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.from(".card", { y: 28, autoAlpha: 0, stagger: 0.06, duration: 0.5, ease: "power3.out", clearProps: "all" });
    },
    { scope: pageRef, dependencies: [tab], revertOnUpdate: true }
  );

  const today = daysAgo(0);
  const thisMonth = today.slice(0, 7);
  const lastMonthDate = new Date();
  lastMonthDate.setDate(0); // last day of the previous month
  const lastMonth = isoDate(lastMonthDate).slice(0, 7);

  const inPeriod = (prefix, kind) =>
    records.expenses.filter((item) => item.kind === kind && item.date.startsWith(prefix));
  const spent = sumAmounts(inPeriod(thisMonth, "expense"));
  const earned = sumAmounts(inPeriod(thisMonth, "income"));
  const lastMonthSpent = sumAmounts(inPeriod(lastMonth, "expense"));
  const accountsBalance = records.accounts.reduce((total, acc) => total + Number(acc.balance), 0);
  const unassignedCount = records.expenses.filter((item) => item.account === null).length;

  const categories = groupTotals(
    records.expenses.filter((item) => item.kind === "expense" && item.date.startsWith(thisMonth)),
    (item) => item.category
  ).sort((a, b) => b[1] - a[1]);

  const points = Array.from({ length: range === "Days" ? 14 : 6 }, (_, i) => {
    if (range === "Days") return daysAgo(13 - i);
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - 5 + i);
    return isoDate(date).slice(0, 7);
  }).map((key) => [key, sumAmounts(inPeriod(key, flow))]);
  const peak = Math.max(1, ...points.map(([, value]) => value));

  const donut = categories
    .map(([category, value], i) => {
      const start = (categories.slice(0, i).reduce((total, [, val]) => total + val, 0) / spent) * 100;
      return `${colors[category]} ${start}% ${start + (value / spent) * 100}%`;
    })
    .join(", ");

  const openTransactionForm = (item) => {
    if (!isAdmin) return;
    setEditingId(item?.id ?? null);
    setForm(
      item
        ? { ...item, account: item.account ?? "" }
        : {
            ...emptyTransaction(expenseCategories[0], methods[0]),
            account: records.accounts[0]?.id ?? "",
          }
    );
    setTab("Add");
  };

  const handleDeleteTransaction = (item) => {
    if (!isAdmin) return;
    if (window.confirm(`Delete ${item.title}?`)) {
      runAction(() => api.remove("expenses", item.id), "Deleted");
    }
  };

  const handleTransactionSubmit = async (event) => {
    event.preventDefault();
    const payload = { ...form, account: form.account || null };
    if (await runAction(() => api.save("expenses", editingId, payload), "Transaction saved")) {
      if (form.date < from) setFrom(form.date);
      if (form.date > to) setTo(form.date);
      setTab("Transactions");
    }
  };

  const monthChange = lastMonthSpent ? Math.round(((spent - lastMonthSpent) / lastMonthSpent) * 100) : null;
  const balanceNote = unassignedCount
    ? `${records.accounts.length} account(s) · ${unassignedCount} unassigned`
    : `${records.accounts.length} account(s)`;
  const cards = [
    ["Total balance", formatCurrency(accountsBalance), balanceNote],
    ["Income this month", formatCurrency(earned), `Saved ${formatCurrency(earned - spent)}`],
    [
      "Spent this month",
      formatCurrency(spent),
      monthChange === null
        ? "No data for last month"
        : `${monthChange > 0 ? "▲" : "▼"} ${Math.abs(monthChange)}% vs last month`,
    ],
    ["Spent today", formatCurrency(sumAmounts(inPeriod(today, "expense"))), today],
  ];

  const tabs = isAdmin ? ["Overview", "Transactions", "Planning", "Add"] : ["Overview", "Transactions", "Planning"];
  const activeTab = !isAdmin && tab === "Add" ? "Overview" : tab;

  return (
    <main ref={pageRef}>
      <header>
        <h1 className="brand">My expenses</h1>
        <nav aria-label="Main navigation">
          {tabs.map((name) => (
            <button
              key={name}
              aria-current={activeTab === name ? "page" : undefined}
              onClick={() => (name === "Add" ? openTransactionForm() : setTab(name))}
            >
              {name === "Add" ? "+ Add" : name}
            </button>
          ))}
        </nav>
        <button onClick={onLogout}>Log out</button>
      </header>

      {loadError && !records.expenses.length && !records.accounts.length && (
        <section className="card">
          <p className="error" role="alert">
            {loadError}
          </p>
          <button className="primary" disabled={busy} onClick={refreshData}>
            Retry
          </button>
        </section>
      )}

      {activeTab === "Overview" && (
        <Overview
          cards={cards}
          flow={flow}
          setFlow={setFlow}
          range={range}
          setRange={setRange}
          points={points}
          peak={peak}
          show3D={show3D}
          setShow3D={setShow3D}
          categories={categories}
          donut={donut}
          colors={colors}
          recent={records.expenses.slice(0, 5)}
          goals={records.goals}
          budgets={records.budgets}
          busy={busy}
          initialLoading={initialLoading}
          isAdmin={isAdmin}
          onEdit={openTransactionForm}
          onDelete={handleDeleteTransaction}
        />
      )}

      {activeTab === "Transactions" && (
        <Transactions
          expenses={records.expenses}
          from={from}
          setFrom={setFrom}
          to={to}
          setTo={setTo}
          search={search}
          setSearch={setSearch}
          kindFilter={kindFilter}
          setKindFilter={setKindFilter}
          categoryFilter={categoryFilter}
          setCategoryFilter={setCategoryFilter}
          methodFilter={methodFilter}
          setMethodFilter={setMethodFilter}
          allCategories={allCategories}
          methods={methods}
          colors={colors}
          busy={busy}
          isAdmin={isAdmin}
          onEdit={openTransactionForm}
          onDelete={handleDeleteTransaction}
        />
      )}

      {activeTab === "Planning" && (
        <div className="grid">
          <Manager
            title="Accounts"
            path="accounts"
            items={records.accounts}
            runAction={runAction}
            busy={busy}
            isAdmin={isAdmin}
            emptyText="No accounts yet."
            fields={[
              ["name", "Name", null, { maxLength: 50 }],
              ["opening_balance", "Opening balance (₹)"],
            ]}
          >
            {(acc) => (
              <>
                {acc.name}
                <b> {formatCurrency(acc.balance)}</b>
              </>
            )}
          </Manager>
          <Manager
            title="Savings goals"
            path="goals"
            items={records.goals}
            runAction={runAction}
            busy={busy}
            isAdmin={isAdmin}
            emptyText="No goals yet."
            fields={[
              ["name", "Name", null, { maxLength: 50 }],
              ["target", "Target (₹)", null, { min: "1" }],
              ["saved", "Saved so far (₹)", null, { min: "0" }],
            ]}
          >
            {(goal) => (
              <>
                {goal.name}
                <small>
                  {formatCurrency(goal.saved)} of {formatCurrency(goal.target)}
                </small>
              </>
            )}
          </Manager>
          <Manager
            title="Monthly budgets"
            path="budgets"
            items={records.budgets}
            runAction={runAction}
            busy={busy}
            isAdmin={isAdmin}
            emptyText="No budgets yet."
            fields={[
              ["category", "Category", expenseCategories],
              ["limit", "Limit (₹)", null, { min: "1" }],
            ]}
          >
            {(budget) => (
              <>
                {budget.category}
                <small>{formatCurrency(budget.limit)} a month</small>
              </>
            )}
          </Manager>
        </div>
      )}

      {activeTab === "Add" && isAdmin && (
        <TransactionForm
          editingId={editingId}
          form={form}
          setForm={setForm}
          accounts={records.accounts}
          expenseCategories={expenseCategories}
          incomeCategories={incomeCategories}
          methods={methods}
          today={today}
          busy={busy}
          onSubmit={handleTransactionSubmit}
        />
      )}
    </main>
  );
}
