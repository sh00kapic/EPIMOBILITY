import { useEffect, useState } from 'react'
import { ArrowRight, ChevronDown, LogOut, UserRound } from 'lucide-react'
import { errorMessage, getAccount, sendRequest, type Account } from './api'
import Student from './Student'
import Admin from './Admin'
import './App.css'

// Show the same identity on the login screen and in the navigation bar.
function Brand() {
  return (
    <div className="brand">
      <img src="/favicon.svg" width="38" height="38" alt="" />
      EpiMobility
    </div>
  )
}

// Sign in with an email and password, then read the account from the new session.
function Login({ onLogin }: { onLogin: (account: Account) => void }) {
  // Keep the credentials on this form only.
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Demo accounts use the repository's default development password.
  function fillDemoAccount(name: string) {
    setEmail(name + '@exemple.test')
    setPassword('demo1234')
    setError('')
  }

  // The same form works for both students and administrators.
  async function signIn(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await sendRequest('/auth/login', 'POST', { email: email.trim(), password })
      const account = await getAccount()
      if (!account) throw new Error('Allow cookies to stay signed in.')
      onLogin(account)
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <form className="panel stack" onSubmit={signIn}>
        <Brand />
        <div>
          <h1>Welcome back</h1>
          <p>Sign in to your mobility portal.</p>
        </div>
        <label>
          Email address
          <input
            required
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label>
          Password
          <input
            required
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'} <ArrowRight />
        </button>
        {import.meta.env.DEV && (
          <div className="row demo">
            <span>Demo accounts</span>
            <button type="button" onClick={() => fillDemoAccount('etudiant1')}>
              Student
            </button>
            <button type="button" onClick={() => fillDemoAccount('admin')}>
              Admin
            </button>
          </div>
        )}
      </form>
    </main>
  )
}

// Restore the cookie session after a reload and show the workspace for the signed-in role.
export default function App() {
  // Undefined means we are checking the session. Null means the visitor is signed out.
  const [account, setAccount] = useState<Account | null>()
  const [error, setError] = useState('')

  useEffect(() => {
    // Ignore a response if this screen was removed before the request finished.
    let active = true
    getAccount()
      .then((user) => {
        if (active) setAccount(user)
      })
      .catch((error) => {
        if (active) setError(errorMessage(error))
      })
    return () => {
      active = false
    }
  }, [])

  // End the session on the server before clearing the current workspace.
  async function signOut() {
    try {
      await sendRequest('/auth/logout', 'POST')
      setAccount(null)
      setError('')
    } catch (error) {
      setError(errorMessage(error))
    }
  }

  if (account === undefined) {
    return (
      <main>
        {error ? (
          <p role="alert">
            {error} <button onClick={() => location.reload()}>Retry</button>
          </p>
        ) : (
          'Loading…'
        )}
      </main>
    )
  }
  if (!account) return <Login onLogin={setAccount} />

  // The account menu is shared by the two workspaces.
  const profile = (
    <details
      className="profile"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
      }}
    >
      <summary aria-label="Account menu">
        <span className="avatar">
          <UserRound />
        </span>
        <span>{account.student_id ?? 'Admin'}</span>
        <ChevronDown size={16} />
      </summary>
      <div className="panel stack">
        <div>
          <strong>{account.role === 'student' ? 'Student' : 'Administrator'}</strong>
          <p>{account.email}</p>
        </div>
        <button onClick={signOut}>
          <LogOut /> Sign out
        </button>
      </div>
    </details>
  )

  return (
    <>
      {error && <p role="alert">{error}</p>}
      {account.role === 'student' ? (
        <Student brand={<Brand />} profile={profile} />
      ) : (
        <Admin brand={<Brand />} profile={profile} />
      )}
    </>
  )
}
