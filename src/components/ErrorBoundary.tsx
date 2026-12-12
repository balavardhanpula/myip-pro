import { Component, type ReactNode } from 'react'

type State = { failed: boolean }

/** Keeps one broken view from blanking the whole app. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error(error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="shell">
        <div className="notice" role="alert" style={{ marginTop: 40 }}>
          Something went wrong while showing this page.
          <button className="btn" onClick={() => location.reload()}>
            Reload
          </button>
          <button
            className="btn"
            onClick={() => {
              try {
                localStorage.removeItem('myip-sessions-v1')
              } catch {
                /* ignore */
              }
              location.reload()
            }}
          >
            Clear saved history and reload
          </button>
        </div>
      </div>
    )
  }
}
