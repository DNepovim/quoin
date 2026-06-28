/** A single change in a batch commit. */
export type ChangeOp =
  | { op: 'write'; path: string; content: string }
  | { op: 'writeBinary'; path: string; data: Uint8Array }
  | { op: 'delete'; path: string }

export interface Changeset {
  message?: string
  author?: { name: string; email: string }
  changes: ChangeOp[]
}

export interface CommitResult {
  commit: string
}

/** Storage backend. Reads are per-call; writes are a single batch commit. */
export interface Adapter {
  list(dir: string): Promise<string[]>
  read(path: string): Promise<string | null>
  commit(changeset: Changeset): Promise<CommitResult>
}

/** Editor identity provider (implementations live in @quoin/server / Better Auth). */
export interface AuthProvider {
  signIn(): Promise<void>
  getIdentity(): Promise<{ name: string; email: string } | null>
  signOut(): Promise<void>
}
