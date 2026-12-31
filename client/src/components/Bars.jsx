import { formatCurrency } from "../utils";

export default function Bars({ data, colors }) {
  const max = Math.max(1, ...data.map(([, v]) => v));
  if (!data.length) return <p>No spending this month.</p>;
  return (
    <ul className="bars">
      {data.map(([label, value]) => (
        <li key={label}>
          <span>{label}</span>
          <div aria-hidden="true">
            <i style={{ width: `${(value / max) * 100}%`, background: colors[label] }} />
          </div>
          <b>{formatCurrency(value)}</b>
        </li>
      ))}
    </ul>
  );
}
