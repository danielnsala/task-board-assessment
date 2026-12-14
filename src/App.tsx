import { useGuestSession } from './hooks/useGuestSession'
import { Workspace } from './components/Workspace'

export default function App() {
  const guest = useGuestSession()

  if (guest.status === 'loading') {
    return (
      <main className="session-screen">
        <span className="loading-spinner" aria-hidden="true" />
        <h1>Opening your workspace</h1>
        <p role="status">Making a little room for your next idea…</p>
      </main>
    )
  }

  if (guest.status === 'error') {
    return (
      <main className="session-screen">
        <h1>Let’s try that again</h1>
        <p role="alert">{guest.error}</p>
        <button
          type="button"
          className="button button-primary"
          onClick={guest.retry}
        >
          Retry connection
        </button>
      </main>
    )
  }

  return <Workspace key={guest.session.user.id} />
}
