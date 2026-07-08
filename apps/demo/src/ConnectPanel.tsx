import { useState } from 'react'
import type { GitHubConnection } from './githubConnection'

const bar: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '0.5rem',
  padding: '0.5rem 0.75rem',
  borderBottom: '1px solid #ccc',
  background: '#f8f8f8',
  font: '0.85rem "Noto Sans Mono", ui-monospace, monospace',
}
const input: React.CSSProperties = {
  border: '1px solid #ccc',
  padding: '0.3em 0.6em',
  font: 'inherit',
}
const button: React.CSSProperties = {
  border: '1px solid #ccc',
  background: '#fff',
  padding: '0.3em 0.9em',
  font: 'inherit',
  cursor: 'pointer',
}

interface ConnectPanelProps {
  connection: GitHubConnection | null
  onConnect: (connection: GitHubConnection) => void
  onDisconnect: () => void
}

/** Demo-only: connect the admin to a real GitHub repo (localStorage adapter otherwise). */
export function ConnectPanel({ connection, onConnect, onDisconnect }: ConnectPanelProps) {
  const [owner, setOwner] = useState('')
  const [repo, setRepo] = useState('')
  const [branch, setBranch] = useState('main')
  const [token, setToken] = useState('')

  if (connection) {
    return (
      <div style={bar} data-connect-panel>
        <span data-connected>
          ● Connected to{' '}
          <strong>
            {connection.owner}/{connection.repo}
          </strong>{' '}
          ({connection.branch})
        </span>
        <button type="button" style={button} onClick={onDisconnect}>
          Disconnect
        </button>
      </div>
    )
  }

  const canConnect = Boolean(owner.trim() && repo.trim() && token.trim())
  const handleConnect = () => {
    if (!canConnect) return
    onConnect({
      owner: owner.trim(),
      repo: repo.trim(),
      branch: branch.trim() || 'main',
      token: token.trim(),
    })
  }
  return (
    <form
      style={bar}
      data-connect-panel
      onSubmit={(e) => {
        e.preventDefault()
        handleConnect()
      }}
    >
      <span>○ Local (localStorage) — connect a GitHub repo to publish for real:</span>
      <input
        style={input}
        aria-label="Owner"
        placeholder="owner"
        value={owner}
        onChange={(e) => setOwner(e.target.value)}
      />
      <input
        style={input}
        aria-label="Repo"
        placeholder="repo"
        value={repo}
        onChange={(e) => setRepo(e.target.value)}
      />
      <input
        style={input}
        aria-label="Branch"
        placeholder="branch"
        value={branch}
        onChange={(e) => setBranch(e.target.value)}
      />
      <input
        style={input}
        type="password"
        aria-label="Token"
        placeholder="token"
        value={token}
        onChange={(e) => setToken(e.target.value)}
      />
      <button type="button" style={button} disabled={!canConnect} onClick={handleConnect}>
        Connect
      </button>
    </form>
  )
}
