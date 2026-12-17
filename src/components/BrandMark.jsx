export default function BrandMark({ className = '', size = 28 }) {
  return (
    <svg
      aria-hidden="true"
      className={`brand-mark ${className}`.trim()}
      focusable="false"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="2" y="2" width="9" height="7" rx="2" />
      <rect x="13" y="2" width="9" height="7" rx="2" />
      <rect x="2" y="11" width="9" height="11" rx="2" />
      <rect x="13" y="11" width="9" height="7" rx="2" />
    </svg>
  )
}
