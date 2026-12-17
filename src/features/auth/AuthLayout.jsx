import { Link } from 'react-router'
import BrandMark from '../../components/BrandMark.jsx'

const pageCopy = {
  login: {
    headline: 'Make AI part of your everyday work.',
    description: 'Track use cases, see manager feedback, and record the time you report saving.',
    eyebrow: 'Smarter work. Clearer impact.',
  },
  signup: {
    headline: 'Small ideas. Meaningful impact.',
    description: 'Start tracking the ways AI fits into your work, one use case at a time.',
    eyebrow: 'Your AI journey starts here',
  },
  recovery: {
    headline: 'Your workspace stays protected.',
    description: 'We’ll help you confirm the current account state before you continue.',
    eyebrow: 'Account recovery',
  },
  access: {
    headline: 'The right workspace for your role.',
    description: 'Your account can continue through the routes currently available to it.',
    eyebrow: 'Workspace access',
  },
}

const signupSteps = [
  ['Create your account', 'Join your department.'],
  ['Add your AI use cases', 'Share how AI fits into your work.'],
  ['Track your progress', 'Review feedback and reported weekly hours.'],
]

function CheckIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="none">
      <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.7" />
      <path d="m6.5 10 2.2 2.2 4.8-4.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function LoginIllustration() {
  return (
    <figure className="auth-illustration">
      <figcaption><span className="auth-illustration__mark" aria-hidden="true"><CheckIcon /></span>Reported impact, made visible</figcaption>
      <div className="auth-illustration__title">A clearer view of everyday AI use</div>
      <div className="auth-illustration__bars" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <p>Illustrative view · values come from employee reports</p>
    </figure>
  )
}

export default function AuthLayout({ page = 'login', compact = false, children }) {
  const copy = pageCopy[page] ?? pageCopy.login

  return (
    <main className={`auth-layout auth-layout--${page}${compact ? ' auth-layout--compact' : ''}`}>
      <div className="auth-layout__frame">
        <header className="auth-layout__brand-row">
          <Link className="auth-brand" to="/">
            <BrandMark size={42} />
            <span>AI Use-Case Tracker</span>
          </Link>
        </header>
        <div className="auth-layout__columns">
          <aside className="auth-story" aria-label="About AI Use-Case Tracker">
            <p className="auth-story__eyebrow">{copy.eyebrow}</p>
            <h2>{copy.headline}</h2>
            <p className="auth-story__description">{copy.description}</p>
            {page === 'login' && <LoginIllustration />}
            {page === 'login' && (
              <ul className="auth-story__benefits">
                <li><CheckIcon />Track your AI use cases</li>
                <li><CheckIcon />Receive manager feedback</li>
                <li><CheckIcon />Record weekly hours saved</li>
              </ul>
            )}
            {page === 'signup' && (
              <ol className="auth-steps">
                {signupSteps.map(([title, description], index) => (
                  <li key={title}>
                    <span className="auth-steps__number" aria-hidden="true">{index + 1}</span>
                    <span><strong>{title}</strong><span>{description}</span></span>
                  </li>
                ))}
              </ol>
            )}
          </aside>
          <div className="auth-layout__content">{children}</div>
        </div>
      </div>
    </main>
  )
}
