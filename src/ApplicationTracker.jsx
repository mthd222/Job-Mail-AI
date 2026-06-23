const STATUSES = ['Applied', 'Interviewing', 'Offer', 'Rejected']

function scoreColor(score) {
  if (score == null) return 'var(--text-muted)'
  return score >= 75 ? '#00ff88' : score >= 50 ? '#ffb700' : '#ff4466'
}

export default function ApplicationTracker({ applications, onUpdate, onDelete, onClose }) {
  return (
    <div className="tracker-panel">
      <div className="tracker-head">
        <button className="btn-ghost" onClick={onClose}>← Back</button>
        <h2>Application Tracker</h2>
        <span className="tracker-count">{applications.length} logged</span>
      </div>

      {applications.length === 0
        ? <div className="tracker-empty">
            No applications logged yet. Click <strong>Open in Gmail</strong> after generating an email and it'll be logged here automatically.
          </div>
        : <div className="tracker-table">
            <div className="tracker-row tracker-row-head">
              <span>Company</span><span>Role</span><span>ATS</span><span>Applied</span><span>Follow-up</span><span>Status</span><span></span>
            </div>
            {applications.map(a =>
              <div key={a.id} className="tracker-row">
                <span className="t-company" title={a.company}>{a.company}</span>
                <span className="t-role" title={a.role}>{a.role}</span>
                <span className="t-ats" style={{ color: scoreColor(a.atsScore) }}>{a.atsScore != null ? `${a.atsScore}%` : '—'}</span>
                <span className="t-date">{a.dateApplied}</span>
                <input
                  type="date"
                  className="t-followup"
                  value={a.followUpDate || ''}
                  onChange={e => onUpdate(a.id, { followUpDate: e.target.value })}
                />
                <select
                  className="t-status"
                  value={a.status}
                  onChange={e => onUpdate(a.id, { status: e.target.value })}
                >
                  {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <button className="t-del" onClick={() => onDelete(a.id)} title="Delete">✕</button>
              </div>)}
          </div>}
    </div>
  )
}
