import { lazy, Suspense } from "react";
import { toast } from "react-toastify";
import Bars from "./Bars";
import Meter from "./Meter";
import TransactionList from "./TransactionList";
import { formatCurrency } from "../utils";

const Scene = lazy(() => import("../Scene"));

export default function Overview({
  cards,
  flow,
  setFlow,
  range,
  setRange,
  points,
  peak,
  show3D,
  setShow3D,
  categories,
  donut,
  colors,
  recent,
  goals,
  budgets,
  busy,
  initialLoading,
  isAdmin,
  onEdit,
  onDelete,
}) {
  const hasCashFlowData = points.some(([, value]) => value > 0);
  const topCategory = categories[0]?.[0] ?? "None";

  return (
    <div className="grid">
      {cards.map(([label, value, note]) => (
        <div className="card stat" key={label}>
          {label}
          <b>{initialLoading ? "..." : value}</b>
          <small>{initialLoading ? "Loading..." : note}</small>
        </div>
      ))}
      <section className="card half">
        <h2>Cash flow</h2>
        <div className="chips">
          {["expense", "income"].map((kind) => (
            <button key={kind} aria-pressed={flow === kind} onClick={() => setFlow(kind)}>
              {kind}
            </button>
          ))}
          {["Days", "Months"].map((unit) => (
            <button key={unit} aria-pressed={range === unit} onClick={() => setRange(unit)}>
              {unit}
            </button>
          ))}
        </div>
        {hasCashFlowData || initialLoading ? (
          <div className="columns">
            {points.map(([key, value]) => (
              <button
                key={key}
                title={`${key}: ${formatCurrency(value)}`}
                aria-label={`${key}: ${formatCurrency(value)}`}
                onClick={() => toast.info(`${key}: ${formatCurrency(value)}`)}
              >
                <i style={{ height: `${(value / peak) * 100}%` }} />
                <small>{range === "Days" ? key.slice(8) : key.slice(5)}</small>
              </button>
            ))}
          </div>
        ) : (
          <p>No data for this period.</p>
        )}
      </section>
      <section className="card half">
        <h2>Spending this month</h2>
        <div className="chips">
          <button aria-pressed={show3D} onClick={() => setShow3D(!show3D)}>
            3D view
          </button>
        </div>
        {show3D && categories.length > 0 ? (
          <Suspense fallback={<p>Loading...</p>}>
            <Scene data={categories} colors={colors} />
          </Suspense>
        ) : (
          <div
            className="donut"
            role="img"
            aria-label={`Spending donut chart. Top category: ${topCategory}. Exact amounts are listed below.`}
            style={{ background: `conic-gradient(${donut || "#2a2f3a 0 100%"})` }}
          >
            <span>
              Top category
              <b>{topCategory}</b>
            </span>
          </div>
        )}
        <Bars data={categories} colors={colors} />
      </section>
      <section className="card half">
        <h2>Recent transactions</h2>
        <TransactionList
          items={recent}
          colors={colors}
          busy={busy}
          isAdmin={isAdmin}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </section>
      <section className="card half">
        <h2>Goals and budgets</h2>
        {goals.map((goal) => (
          <div key={goal.id}>
            {goal.name}: {formatCurrency(goal.saved)} of {formatCurrency(goal.target)}
            <Meter label={`${goal.name} savings progress`} value={Number(goal.saved)} max={Number(goal.target)} />
          </div>
        ))}
        {budgets.map((budget) => {
          const used = categories.find(([category]) => category === budget.category)?.[1] ?? 0;
          return (
            <div key={budget.id}>
              {budget.category}: {formatCurrency(used)} of {formatCurrency(budget.limit)}
              <Meter label={`${budget.category} budget usage`} value={used} max={Number(budget.limit)} />
            </div>
          );
        })}
        {!goals.length && !budgets.length && (
          <p>{isAdmin ? "Add them in Planning." : "No goals or budgets yet."}</p>
        )}
      </section>
    </div>
  );
}
