export default function DashboardMetric({ title, scope, value, unit, children, className = '' }) {
  return (
    <section className={`dashboard-metric ${className}`.trim()} aria-labelledby={`${className || 'dashboard-metric'}-title`}>
      <div className="dashboard-metric__heading">
        <h2 id={`${className || 'dashboard-metric'}-title`}>{title}</h2>
        <p>{scope}</p>
      </div>
      {value !== undefined && (
        <p className="dashboard-metric__value">
          <span>{value}</span>
          {' '}
          <span className="dashboard-metric__unit">{unit}</span>
        </p>
      )}
      {children}
    </section>
  )
}
