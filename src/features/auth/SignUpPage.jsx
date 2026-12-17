import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../../components/auth/AuthProvider.jsx'
import { getDepartments, signUpEmployee } from './authService.js'
import GuestOnlyRoute from '../../components/auth/GuestOnlyRoute.jsx'
import { getVerifiedIdentity } from './identity.js'
import { useAuthOperation, useLogout } from './useLogout.js'
import AuthLayout from './AuthLayout.jsx'

const emptyForm = {
  fullName: '',
  email: '',
  password: '',
  departmentId: '',
}

const verificationTimeoutMs = 15000

function getSignupErrorMessage() {
  return 'We couldn’t create your account with those details. Check the information and try again.'
}

function PageMessage({ title, children, action, variant = 'info' }) {
  return (
    <section
      className={`signup-message signup-message--${variant}`}
      aria-labelledby="signup-message-title"
      role={variant === 'error' ? 'alert' : 'status'}
    >
      <h1 id="signup-message-title" className="signup-title">{title}</h1>
      <div className="signup-message__body">{children}</div>
      {action}
    </section>
  )
}

export default function SignUpPage() {
  const auth = useAuth()
  const logout = useLogout()
  const authOperation = useAuthOperation()
  const navigate = useNavigate()
  const [form, setForm] = useState(emptyForm)
  const [departments, setDepartments] = useState([])
  const [departmentStatus, setDepartmentStatus] = useState('loading')
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [focusTarget, setFocusTarget] = useState('')
  const [signupState, setSignupState] = useState({ status: 'idle', userId: null })
  const departmentRequestRef = useRef(0)
  const signupAttemptRef = useRef(0)
  const signupLockRef = useRef(false)
  const mountedRef = useRef(false)
  const fieldRefs = useRef({})

  const loadDepartments = useCallback(async () => {
    const requestId = ++departmentRequestRef.current
    setDepartmentStatus('loading')

    try {
      const options = await getDepartments()
      if (!mountedRef.current || departmentRequestRef.current !== requestId) return

      setDepartments(options)
      setDepartmentStatus(options.length > 0 ? 'ready' : 'empty')
      setForm((current) => (
        options.some((department) => department.id === current.departmentId)
          ? current
          : { ...current, departmentId: '' }
      ))
    } catch {
      if (!mountedRef.current || departmentRequestRef.current !== requestId) return
      setDepartments([])
      setDepartmentStatus('error')
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    void loadDepartments()

    return () => {
      mountedRef.current = false
      departmentRequestRef.current += 1
      signupAttemptRef.current += 1
    }
  }, [loadDepartments])

  useEffect(() => {
    if (!focusTarget) return
    fieldRefs.current[focusTarget]?.focus()
    setFocusTarget('')
  }, [focusTarget])

  useEffect(() => {
    if (signupState.status !== 'verifying' || !signupState.userId) return

    const expectedUserId = signupState.userId

    if (auth.user?.id && auth.user.id !== expectedUserId) {
      signupLockRef.current = false
      setSignupState({ status: 'session-mismatch', userId: expectedUserId })
      return
    }

    if (auth.status === 'error') {
      signupLockRef.current = false
      setSignupState({ status: 'auth-error', userId: expectedUserId })
      return
    }

    if (auth.status === 'profile-error') {
      if (auth.session?.user?.id === expectedUserId && auth.user?.id === expectedUserId) {
        setSignupState({ status: 'profile-error', userId: expectedUserId })
      } else {
        signupLockRef.current = false
        setSignupState({ status: 'session-lost', userId: expectedUserId })
      }
      return
    }

    if (auth.status === 'unauthenticated') {
      const timer = window.setTimeout(() => {
        setSignupState((current) => (
          current.status === 'verifying' && current.userId === expectedUserId
            ? { status: 'session-lost', userId: expectedUserId }
            : current
        ))
      }, 1000)
      return () => window.clearTimeout(timer)
    }

    if (auth.status !== 'authenticated') return

    const sessionUserId = auth.session?.user?.id
    const authUserId = auth.user?.id
    const profileId = auth.profile?.id
    if (
      sessionUserId !== expectedUserId
      || authUserId !== expectedUserId
      || profileId !== expectedUserId
    ) {
      signupLockRef.current = false
      setSignupState({ status: 'session-mismatch', userId: expectedUserId })
      return
    }

    const identity = getVerifiedIdentity(auth)
    if (identity?.id === expectedUserId && identity.role === 'employee') {
      signupLockRef.current = false
      setSignupState({ status: 'verified', userId: expectedUserId })
      return
    }

    setSignupState({ status: 'profile-error', userId: expectedUserId })
  }, [auth.status, auth.session, auth.user, auth.profile, signupState])

  useEffect(() => {
    if (signupState.status !== 'verifying' || !signupState.userId) return

    const expectedUserId = signupState.userId
    const timer = window.setTimeout(() => {
      setSignupState((current) => (
        current.status === 'verifying' && current.userId === expectedUserId
          ? { status: 'verification-timeout', userId: expectedUserId }
          : current
      ))
    }, verificationTimeoutMs)

    return () => window.clearTimeout(timer)
  }, [signupState.status, signupState.userId])

  useEffect(() => {
    if (signupState.status !== 'verified') return

    const expectedUserId = signupState.userId

    if (auth.user?.id && auth.user.id !== expectedUserId) {
      setSignupState({ status: 'session-mismatch', userId: expectedUserId, wasVerified: true })
      return
    }

    if (auth.status === 'authenticated') {
      const identity = getVerifiedIdentity(auth)
      const identitiesMatch = auth.session?.user?.id === expectedUserId
        && auth.user?.id === expectedUserId
        && auth.profile?.id === expectedUserId
        && identity?.id === expectedUserId
      if (!identitiesMatch) {
        setSignupState({ status: 'session-mismatch', userId: expectedUserId, wasVerified: true })
      } else if (identity.role !== 'employee') {
        setSignupState({ status: 'profile-error', userId: expectedUserId })
      } else {
        navigate('/employee', { replace: true })
      }
      return
    }

    if (auth.status === 'profile-error') {
      if (auth.session?.user?.id === expectedUserId && auth.user?.id === expectedUserId) {
        setSignupState({ status: 'profile-error', userId: expectedUserId, wasVerified: true })
      } else {
        setSignupState({ status: 'session-lost', userId: expectedUserId, wasVerified: true })
      }
      return
    }

    if (auth.status === 'unauthenticated') {
      setSignupState({ status: 'session-lost', userId: expectedUserId, wasVerified: true })
      return
    }

    if (auth.status === 'error') {
      setSignupState({ status: 'auth-error', userId: expectedUserId, wasVerified: true })
    }
  }, [auth.status, auth.user, auth.session, auth.profile, signupState, navigate])

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => ({ ...current, [name]: '' }))
    setFormError('')
  }

  function validateForm() {
    const errors = {}
    if (!form.fullName.trim()) errors.fullName = 'Enter your full name.'
    if (!form.email) errors.email = 'Enter your email address.'
    else if (document.getElementById('signup-email')?.validity.typeMismatch) {
      errors.email = 'Enter an email address in a valid format.'
    }
    if (form.password.length === 0) errors.password = 'Enter a password.'

    const selectedDepartmentExists = departmentStatus === 'ready'
      && departments.some((department) => department.id === form.departmentId)
    if (!selectedDepartmentExists) errors.departmentId = 'Choose a department from the list.'

    setFieldErrors(errors)
    const firstInvalid = ['fullName', 'email', 'departmentId', 'password']
      .find((fieldName) => errors[fieldName])
    setFocusTarget(firstInvalid ?? '')
    return !firstInvalid
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (logout.isPending || authOperation.isPending || signupLockRef.current || !validateForm()) return
    if (auth.status !== 'unauthenticated' || departmentStatus !== 'ready') return
    if (!authOperation.isLockSupported) {
      setFormError('Signup is unavailable because this browser cannot coordinate authentication safely across tabs. Open the app in a supported browser over HTTPS. If a session may already be active, use session recovery to check it.')
      return
    }

    const operationId = authOperation.begin('signup')
    if (operationId === null) return

    signupLockRef.current = true
    const attemptId = ++signupAttemptRef.current
    setFormError('')
    setSignupState({ status: 'submitting', userId: null })

    try {
      const mutation = await authOperation.run(operationId, () => signUpEmployee({
        fullName: form.fullName.trim(),
        email: form.email,
        password: form.password,
        departmentId: form.departmentId,
      }))
      if (!mutation.acquired) {
        if (!mountedRef.current || signupAttemptRef.current !== attemptId) return
        signupLockRef.current = false
        setSignupState({ status: 'idle', userId: null })
        setFormError(mutation.reason === 'contended'
          ? 'Another tab is completing an authentication action. No signup request was sent. Wait for it to finish, then try again.'
          : 'Signup could not be coordinated safely. No request was sent. Reload to check the current session or open the app in a supported browser over HTTPS.')
        return
      }
      if (mutation.error) throw mutation.error
      const { data, error } = mutation.value
      if (error) {
        authOperation.complete(operationId)
        throw error
      }
      if (!data.session) {
        authOperation.complete(operationId)
        if (!mountedRef.current || signupAttemptRef.current !== attemptId) return
        signupLockRef.current = false
        setSignupState({ status: 'no-session', userId: null })
        return
      }

      const signedUpUserId = data.user?.id ?? data.session.user.id
      if (!signedUpUserId || data.session.user.id !== signedUpUserId) {
        authOperation.complete(operationId)
        if (!mountedRef.current || signupAttemptRef.current !== attemptId) return
        signupLockRef.current = false
        setSignupState({ status: 'session-mismatch', userId: null })
        return
      }
      authOperation.complete(operationId, signedUpUserId)
      if (!mountedRef.current || signupAttemptRef.current !== attemptId) return
      setForm((current) => ({ ...current, password: '' }))

      setSignupState({ status: 'verifying', userId: signedUpUserId })
    } catch {
      authOperation.complete(operationId)
      if (!mountedRef.current || signupAttemptRef.current !== attemptId) return
      signupLockRef.current = false
      setSignupState({ status: 'idle', userId: null })
      setFormError(getSignupErrorMessage())
    }
  }

  function retryProfileVerification() {
    const hasMatchingSession = signupState.userId
      && auth.session?.user?.id === signupState.userId
      && auth.user?.id === signupState.userId
      && ['loading', 'authenticated', 'profile-error'].includes(auth.status)

    if (
      !['profile-error', 'verification-timeout'].includes(signupState.status)
      || !hasMatchingSession
    ) return

    setSignupState({ status: 'verifying', userId: signupState.userId })
    auth.retryProfile()
  }

  if (logout.isPending) {
    const requestTimedOut = logout.status === 'request-timeout'
    return (
      <AuthLayout page="signup" compact>
        <PageMessage title={requestTimedOut ? 'Sign-out is still pending.' : 'Checking sign-out before continuing.'}>
          <p>
            {requestTimedOut
              ? 'The original sign-out request has not returned. No signup request was sent. Reload to check the current session; signup will not be retried automatically.'
              : logout.message || 'Wait for sign-out and local session confirmation before starting another authentication request.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            {requestTimedOut && <button className="signup-button signup-button--secondary" type="button" onClick={() => window.location.reload()}>Reload to check session</button>}
            <Link className="signup-text-button" to="/recovery">Open session recovery</Link>
          </div>
        </PageMessage>
      </AuthLayout>
    )
  }

  if (authOperation.isPending) {
    const timedOut = ['request-timeout', 'verification-timeout', 'verification-error'].includes(authOperation.operation.status)
    return (
      <AuthLayout page="signup" compact>
        <PageMessage title={timedOut ? 'Authentication is still being checked.' : 'Authentication is in progress.'} variant={timedOut ? 'error' : 'info'}>
          <p>{timedOut
            ? 'The original authentication operation may still affect this browser session. No second request was sent. Reload to check the current session before trying again.'
            : 'Wait for the current authentication operation and account verification to finish before starting another one.'}</p>
          {timedOut && <button className="signup-button signup-button--secondary mt-6" type="button" onClick={() => window.location.reload()}>Reload to check session</button>}
        </PageMessage>
      </AuthLayout>
    )
  }

  if (signupState.status === 'verified') {
    return (
      <AuthLayout page="signup" compact>
        <PageMessage title="Your employee profile was verified." variant="success">
          <p>Your employee profile was verified for this signup. Check the current account session before continuing.</p>
          <Link className="signup-button signup-button--secondary" to="/">Back to project home</Link>
        </PageMessage>
      </AuthLayout>
    )
  }

  if (signupState.status === 'no-session') {
    return (
      <AuthLayout page="signup" compact>
        <PageMessage title="No active session was returned.">
          <p>This signup response does not confirm account creation or sign-in. Use session recovery to check the current state before trying signup again.</p>
          <Link className="signup-button signup-button--secondary" to="/recovery">Open session recovery</Link>
        </PageMessage>
      </AuthLayout>
    )
  }

  if (signupState.status === 'profile-error') {
    const hasMatchingSession = signupState.userId
      && auth.session?.user?.id === signupState.userId
      && auth.user?.id === signupState.userId
      && ['loading', 'authenticated', 'profile-error'].includes(auth.status)

    return (
      <AuthLayout page="signup" compact>
        <PageMessage
          title={signupState.wasVerified ? 'Your profile was verified earlier, but it can’t be checked now.' : 'We couldn’t verify your employee profile.'}
          variant="error"
          action={(
            <div className="mt-6 flex flex-wrap items-center gap-4">
              {hasMatchingSession && (
                <button className="signup-button" type="button" onClick={retryProfileVerification}>
                  Retry profile check
                </button>
              )}
              <Link className="signup-text-button" to="/recovery">Open session recovery</Link>
            </div>
          )}
        >
          <p>{signupState.wasVerified ? 'The latest profile check failed.' : 'Signup is not confirmed until the expected employee profile is verified.'} {hasMatchingSession ? 'Retry the profile check or use session recovery to check or sign out.' : 'Use session recovery to check the current account or sign out if a session is active.'}</p>
        </PageMessage>
      </AuthLayout>
    )
  }

  if (signupState.status === 'session-mismatch') {
    return (
      <AuthLayout page="signup" compact>
        <PageMessage title={signupState.wasVerified ? 'Your profile was verified, but the active session changed.' : 'The active session changed during signup.'} variant="error">
          <p>{signupState.wasVerified ? 'This page no longer treats the current account as the signup account.' : 'The new signup was not verified against the current account.'} No signup request was repeated. Use session recovery to check or sign out of the active session.</p>
          <Link className="signup-button signup-button--secondary" to="/recovery">Open session recovery</Link>
        </PageMessage>
      </AuthLayout>
    )
  }

  if (signupState.status === 'session-lost') {
    return (
      <AuthLayout page="signup" compact>
        <PageMessage title={signupState.wasVerified ? 'Your profile was verified, but this session has ended.' : 'The signup session is no longer available.'} variant="error">
          <p>{signupState.wasVerified ? 'This page no longer has an active session for the verified account.' : 'The profile could not be verified without the expected active session.'} No signup request was repeated. Use session recovery to check the current state.</p>
          <Link className="signup-button signup-button--secondary" to="/recovery">Open session recovery</Link>
        </PageMessage>
      </AuthLayout>
    )
  }

  if (signupState.status === 'auth-error') {
    return (
      <AuthLayout page="signup" compact>
        <PageMessage title={signupState.wasVerified ? 'Your profile was verified, but the session check failed.' : 'We couldn’t verify the signup session.'} variant="error">
          <p>No signup request was repeated. Use session recovery to reload and check the current session before continuing.</p>
          <Link className="signup-button signup-button--secondary" to="/recovery">Open session recovery</Link>
        </PageMessage>
      </AuthLayout>
    )
  }

  if (signupState.status === 'verification-timeout') {
    const hasMatchingSession = signupState.userId
      && auth.session?.user?.id === signupState.userId
      && auth.user?.id === signupState.userId
      && ['loading', 'authenticated', 'profile-error'].includes(auth.status)

    return (
      <AuthLayout page="signup" compact>
        <PageMessage
          title="Profile verification is taking longer than expected."
          variant="error"
          action={(
            <div className="mt-6 flex flex-wrap items-center gap-4">
              {hasMatchingSession && (
                <button className="signup-button" type="button" onClick={retryProfileVerification}>
                  Retry profile check
                </button>
              )}
              <Link className="signup-text-button" to="/recovery">Open session recovery</Link>
            </div>
          )}
        >
          <p>No signup request was repeated. {hasMatchingSession ? 'Retry the profile check or use session recovery to check or sign out.' : 'Use session recovery to check the active account or sign out if a session is active.'}</p>
        </PageMessage>
      </AuthLayout>
    )
  }

  if (auth.status === 'loading' && signupState.status === 'idle') {
    return (
      <AuthLayout page="signup" compact>
        <PageMessage title="Checking your session…">
          <p>Sign up will be available when the current session check is complete.</p>
        </PageMessage>
      </AuthLayout>
    )
  }

  if (auth.status === 'authenticated' && signupState.status === 'idle') {
    return <GuestOnlyRoute />
  }

  if (auth.status === 'profile-error' && signupState.status === 'idle') {
    const canRetryCurrentProfile = Boolean(
      auth.session?.user?.id
      && auth.user?.id === auth.session.user.id
      && auth.status === 'profile-error'
    )

    return (
      <AuthLayout page="signup" compact>
        <PageMessage
          title="We couldn’t verify your profile."
          variant="error"
          action={(
            <div className="mt-6 flex flex-wrap items-center gap-4">
              {canRetryCurrentProfile && (
                <button className="signup-button" type="button" onClick={auth.retryProfile}>
                  Retry profile check
                </button>
              )}
              <Link className="signup-text-button" to="/recovery">Open session recovery</Link>
            </div>
          )}
        >
          <p>Signup is unavailable until the current account profile can be verified. {canRetryCurrentProfile ? 'Retry the profile check or use session recovery to check or sign out.' : 'Use session recovery to reload and check the current session.'}</p>
        </PageMessage>
      </AuthLayout>
    )
  }

  if (auth.status === 'error' && signupState.status === 'idle') {
    return (
      <AuthLayout page="signup" compact>
        <PageMessage
          title="We couldn’t check your session."
          variant="error"
          action={(
            <button className="signup-button" type="button" onClick={() => window.location.reload()}>
              Try again
            </button>
          )}
        >
          <p>Reload this page to check your sign-in state again before creating an account.</p>
        </PageMessage>
      </AuthLayout>
    )
  }

  if (signupState.status === 'submitting' || signupState.status === 'verifying') {
    return (
      <AuthLayout page="signup" compact>
        <PageMessage title={signupState.status === 'submitting' ? 'Creating your account…' : 'Verifying your employee profile…'}>
          <p aria-live="polite">{signupState.status === 'submitting' ? 'Please wait while your account is created.' : 'Your account will be ready after its employee profile is confirmed.'}</p>
        </PageMessage>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout page="signup">
      <section className="auth-form-card" aria-labelledby="signup-title">
        <header className="signup-panel__header">
          <h1 id="signup-title" className="signup-title">Create your account</h1>
          <p>Get started with AI Use-Case Tracker. Every new account starts with employee access.</p>
        </header>

        <form className="signup-form" onSubmit={handleSubmit} noValidate>
          <div className="signup-field">
            <label htmlFor="signup-full-name">Full name</label>
            <input
              autoComplete="name"
              id="signup-full-name"
              name="fullName"
              placeholder="Enter your full name"
              ref={(element) => { fieldRefs.current.fullName = element }}
              value={form.fullName}
              onChange={updateField}
              required
              aria-invalid={Boolean(fieldErrors.fullName)}
              aria-describedby={fieldErrors.fullName ? 'signup-full-name-error' : undefined}
            />
            {fieldErrors.fullName && <p className="signup-field__error" id="signup-full-name-error">{fieldErrors.fullName}</p>}
          </div>

          <div className="signup-field">
            <label htmlFor="signup-email">Email address</label>
            <input
              autoComplete="email"
              id="signup-email"
              name="email"
              type="email"
              placeholder="you@example.com"
              ref={(element) => { fieldRefs.current.email = element }}
              value={form.email}
              onChange={updateField}
              required
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'signup-email-error' : undefined}
            />
            {fieldErrors.email && <p className="signup-field__error" id="signup-email-error">{fieldErrors.email}</p>}
          </div>

          <div className="signup-field">
            <label htmlFor="signup-department">Department</label>
            {departmentStatus === 'loading' && (
              <p className="signup-field__hint" role="status">Loading departments…</p>
            )}
            {departmentStatus === 'error' && (
              <div className="signup-field__problem" role="alert">
                <p>Departments couldn’t be loaded. Try again before creating an account.</p>
                <button className="signup-text-button" type="button" onClick={() => void loadDepartments()}>
                  Retry loading departments
                </button>
              </div>
            )}
            {departmentStatus === 'empty' && (
              <p className="signup-field__problem" role="alert">No departments are available. Contact the project administrator.</p>
            )}
            <select
              id="signup-department"
              name="departmentId"
              ref={(element) => { fieldRefs.current.departmentId = element }}
              value={form.departmentId}
              onChange={updateField}
              required
              disabled={departmentStatus !== 'ready' || signupLockRef.current || authOperation.isPending}
              aria-invalid={Boolean(fieldErrors.departmentId)}
              aria-describedby={fieldErrors.departmentId ? 'signup-department-error' : undefined}
            >
              <option value="">Choose a department</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>{department.name}</option>
              ))}
            </select>
            {fieldErrors.departmentId && <p className="signup-field__error" id="signup-department-error">{fieldErrors.departmentId}</p>}
          </div>

          <div className="signup-field">
            <label htmlFor="signup-password">Password</label>
            <input
              autoComplete="new-password"
              id="signup-password"
              name="password"
              type="password"
              placeholder="Create a password"
              ref={(element) => { fieldRefs.current.password = element }}
              value={form.password}
              onChange={updateField}
              required
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'signup-password-error' : undefined}
            />
            {fieldErrors.password && <p className="signup-field__error" id="signup-password-error">{fieldErrors.password}</p>}
          </div>

          {formError && <p className="signup-form__error" role="alert">{formError}</p>}
          {!authOperation.isLockSupported && <p className="signup-form__error" role="alert">Cross-tab authentication safety requires a supported browser and a secure page context. Signup is disabled here. If a session may already be active, open <Link to="/recovery">session recovery</Link> or use the app in a supported browser over HTTPS.</p>}

          <button
            className="signup-button"
            type="submit"
            disabled={!authOperation.isLockSupported || logout.isPending || authOperation.isPending || departmentStatus !== 'ready' || signupState.status !== 'idle'}
          >
            Create account
          </button>
        </form>

        <p className="signup-panel__footer">Already have an account? <Link to="/login">Sign in</Link>. <Link to="/">Return to project home</Link></p>
      </section>
    </AuthLayout>
  )
}
