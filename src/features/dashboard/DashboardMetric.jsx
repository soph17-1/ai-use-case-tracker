export default function DashboardMetric({ title, scope, scopePosition = 'heading', value, unit, children, className = '' }) {
  return (
    <section className={`dashboard-metric ${className}`.trim()} aria-labelledby={`${className || 'dashboard-metric'}-title`}>
      <div className="dashboard-metric__heading">
        <h2 id={`${className || 'dashboard-metric'}-title`}>{title}</h2>
        {scope && scopePosition === 'heading' && <p>{scope}</p>}
      </div>
      {value !== undefined && (
        <p className="dashboard-metric__value">
          <span>{value}</span>
          {unit && <><span aria-hidden="true"> </span><span className="dashboard-metric__unit">{unit}</span></>}
        </p>
      )}
      {children}
      {scope && scopePosition === 'foot' && <p className="dashboard-metric__scope-note">{scope}</p>}
    </section>
  )
}
