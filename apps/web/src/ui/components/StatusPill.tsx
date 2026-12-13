export function StatusPill({ status }: { status: 'open' | 'closed' }) {
  return <span className={`pill pill-${status}`}>{status === 'open' ? '(o) Open' : '( ) Closed'}</span>
}
