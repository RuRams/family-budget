import React from 'react'

type Props = { children: React.ReactNode }
type State = { hasError: boolean }

export class AppErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Family Budget failed to render.', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main role="alert" style={{ minHeight: '100vh', display: 'grid', alignContent: 'center', justifyItems: 'center', gap: 12, padding: 24, textAlign: 'center', fontFamily: 'system-ui, sans-serif', color: '#253246' }}>
          <h1 style={{ margin: 0, fontSize: 22 }}>Приложение не запустилось</h1>
          <p style={{ maxWidth: 360, margin: 0, lineHeight: 1.5 }}>Произошла ошибка при отображении. Перезагрузите страницу.</p>
          <button type="button" onClick={() => window.location.reload()} style={{ minHeight: 44, padding: '0 18px', border: 0, borderRadius: 8, background: '#13865b', color: '#fff', fontSize: 16 }}>Обновить</button>
        </main>
      )
    }

    return this.props.children
  }
}
