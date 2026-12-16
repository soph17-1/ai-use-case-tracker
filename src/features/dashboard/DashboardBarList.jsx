export default function DashboardBarList({ items, labelKey, valueKey, formatValue, maximum }) {
  return (
    <ol className="dashboard-bars">
      {items.map((item) => {
        const value = item[valueKey]
        const width = maximum > 0 ? `${(value / maximum) * 100}%` : '0%'
        return (
          <li className="dashboard-bars__row" key={item[labelKey]}>
            <span className="dashboard-bars__label">{item[labelKey]}</span>
            <span className="dashboard-bars__track" aria-hidden="true">
              <span className="dashboard-bars__fill" style={{ width }} />
            </span>
            <span className="dashboard-bars__value">{formatValue(value)}</span>
          </li>
        )
      })}
    </ol>
  )
}
