import React, { useState, useCallback, useRef } from 'react'
import { extractTextFromPDF } from './pdfParser'
import { generateAll, isApiKeyConfigured, extractEmailsFromText, guessNameFromEmail } from './groqService'
import { downloadResumePDF, getResumePDFDataUri } from './resumePdfBuilder'
import { getApplications, addApplication, updateApplication, deleteApplication } from './tracker'
import { getSavedResume, saveResume, clearSavedResume, getSavedLinkedin, saveLinkedin } from './resumeStore'
import ApplicationTracker from './ApplicationTracker'
import './App.css'

// ── Inline SVG Icons ────────────────────────────────────────────────
const Icons = {
  Upload:  () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>,
  File:    () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,
  Sparkle: () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M5 3l.9 2.1L8 6l-2.1.9L5 9l-.9-2.1L2 6l2.1-.9z"/></svg>,
  Copy:    () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>,
  Mail:    () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>,
  Shield:  () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
  Check:   () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>,
  Refresh: () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>,
  Key:     () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>,
  Download:() => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>,
  Doc:     () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>,
  Linkedin:() => <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M6.94 8.5H3.56V20h3.38V8.5zM5.25 7.11a1.94 1.94 0 1 0 0-3.88 1.94 1.94 0 0 0 0 3.88zM20.45 20h-3.37v-5.6c0-1.34-.48-2.25-1.69-2.25-.92 0-1.47.62-1.71 1.22-.09.21-.11.5-.11.8V20h-3.38s.04-9.93 0-11.5h3.38v1.63c.45-.7 1.25-1.7 3.04-1.7 2.22 0 3.84 1.45 3.84 4.56V20z"/></svg>,
  List:    () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>,
}

// ── ATS Score Ring ──────────────────────────────────────────────────
function scoreColor(score) {
  return score >= 75 ? '#00ff88' : score >= 50 ? '#ffb700' : '#ff4466'
}

function ATSRing({ score }) {
  const r = 34, circ = 2 * Math.PI * r
  const filled = (score / 100) * circ
  const col = scoreColor(score)
  return (
    <div className="ats-ring">
      <svg width="88" height="88" viewBox="0 0 88 88">
        <circle cx="44" cy="44" r={r} fill="none" stroke="var(--border)" strokeWidth="6"/>
        <circle cx="44" cy="44" r={r} fill="none" stroke={col} strokeWidth="6"
          strokeDasharray={`${filled} ${circ}`} strokeLinecap="round"
          transform="rotate(-90 44 44)"
          style={{ transition: 'stroke-dasharray 1.1s ease', filter: `drop-shadow(0 0 5px ${col})` }}/>
        <text x="44" y="48" textAnchor="middle" fill={col} fontSize="17" fontWeight="700" fontFamily="JetBrains Mono">{score}%</text>
      </svg>
      <span className="ats-ring-label">ATS Match</span>
    </div>
  )
}

function ATSAfterBadge({ before, after }) {
  const delta = after - before
  const deltaLabel = delta > 0 ? `+${delta}%` : delta < 0 ? `${delta}%` : '±0%'
  const deltaClass = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'
  return (
    <div className="ats-after">
      <span className="ats-after-score" style={{ color: scoreColor(after) }}>{after}%</span>
      <span className="ats-after-label">After Tailoring</span>
      <span className={`ats-after-delta ${deltaClass}`}>{deltaLabel}</span>
    </div>
  )
}

// ── Main ────────────────────────────────────────────────────────────
export default function App() {
  const [resume, setResume]         = useState(getSavedResume)   // {name, text}
  const [linkedin, setLinkedin]     = useState(getSavedLinkedin)
  const [jobDesc, setJobDesc]       = useState('')
  const [emailResult, setEmailResult] = useState(null)
  const [resumeData, setResumeData] = useState(null)
  const [pdfUri, setPdfUri]         = useState(null)
  const [tab, setTab]               = useState('email') // 'email' | 'resume'
  const [loading, setLoading]       = useState(false)
  const [loadStep, setLoadStep]     = useState(0)
  const [error, setError]           = useState('')
  const [pdfParsing, setPdfParsing] = useState(false)
  const [copied, setCopied]         = useState(false)
  const [copiedLi, setCopiedLi]     = useState(false)
  const [attachHint, setAttachHint] = useState(false)
  const [loggedApp, setLoggedApp]   = useState(false)
  const [applications, setApplications] = useState(getApplications)
  const [showTracker, setShowTracker]    = useState(false)
  const [apiOk]                     = useState(isApiKeyConfigured)
  const fileRef = useRef()

  const STEPS = [
    'Parsing your resume…',
    'Analyzing job requirements…',
    'Calculating ATS keyword match…',
    'Rewriting resume for this role…',
    'Drafting your application email…',
    'Rendering resume PDF…',
  ]

  // ── PDF upload ────────────────────────────────────────────────────
  const handleFile = useCallback(async (file) => {
    if (!file || file.type !== 'application/pdf') { setError('Please upload a PDF file.'); return }
    setPdfParsing(true); setError('')
    try {
      const text = await extractTextFromPDF(file)
      if (!text || text.length < 50) throw new Error('Could not extract text. Make sure it is not a scanned image PDF.')
      setResume({ name: file.name, text })
      saveResume({ name: file.name, text })
    } catch (e) { setError('PDF Error: ' + e.message) }
    finally { setPdfParsing(false) }
  }, [])

  const onDrop = useCallback((e) => { e.preventDefault(); handleFile(e.dataTransfer.files?.[0]) }, [handleFile])

  // ── Generate ──────────────────────────────────────────────────────
  const handleGenerate = async () => {
    if (!resume) { setError('Upload your resume first.'); return }
    if (!jobDesc.trim()) { setError('Paste a job description.'); return }
    if (!apiOk) { setError('Groq API key missing — add VITE_GROQ_API_KEY to .env'); return }

    setLoading(true); setError(''); setEmailResult(null); setResumeData(null); setPdfUri(null); setLoggedApp(false)

    // Animate steps
    let step = 0
    setLoadStep(0)
    const stepTimer = setInterval(() => {
      step = Math.min(step + 1, STEPS.length - 2)
      setLoadStep(step)
    }, 1800)

    try {
      const { emailResult: er, resumeResult: rr } = await generateAll({
        resumeText: resume.text,
        jobDescription: jobDesc,
      })
      clearInterval(stepTimer)
      setLoadStep(STEPS.length - 1)

      // Override linkedin with user's stored profile URL in both resume and email
      if (linkedin) {
        rr.linkedin = linkedin
        er.emailBody = er.emailBody.replace(
          /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[^\s\n,)]+/gi,
          linkedin
        )
      }

      // Build PDF preview
      const uri = getResumePDFDataUri(rr)
      setEmailResult(er)
      setResumeData(rr)
      setPdfUri(uri)
      setTab('email')
    } catch (e) {
      clearInterval(stepTimer)
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  // ── Copy email ────────────────────────────────────────────────────
  const copyEmail = () => {
    if (!emailResult) return
    navigator.clipboard.writeText(`Subject: ${emailResult.subjectLine}\n\n${emailResult.emailBody}`)
    setCopied(true); setTimeout(() => setCopied(false), 2500)
  }

  // ── Copy LinkedIn outreach note ──────────────────────────────────────
  const copyLinkedIn = () => {
    if (!emailResult?.linkedinNote) return
    navigator.clipboard.writeText(emailResult.linkedinNote)
    setCopiedLi(true); setTimeout(() => setCopiedLi(false), 2500)
  }

  // ── Open Gmail compose (web) + download resume so it's ready to attach ──
  // Browsers cannot programmatically attach a file to a mailto/webmail
  // compose window (that would let any site silently attach files to your
  // outgoing mail), so the resume is downloaded and the user attaches it.
  const openGmail = () => {
    if (!emailResult) return
    if (resumeData) downloadResumePDF(resumeData)
    const to      = (emailResult.detectedEmails || []).join(',')
    const subject = encodeURIComponent(emailResult.subjectLine || '')
    const body    = encodeURIComponent(emailResult.emailBody || '')
    window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${subject}&body=${body}`, '_blank')
    setAttachHint(true); setTimeout(() => setAttachHint(false), 6000)

    if (!loggedApp) {
      addApplication({ company: emailResult.company, role: emailResult.jobTitle, atsScore: emailResult.atsScore })
      setApplications(getApplications())
      setLoggedApp(true)
    }
  }

  // ── Download resume PDF ───────────────────────────────────────────
  const handleDownload = () => {
    if (!resumeData) return
    downloadResumePDF(resumeData)
  }

  // ── Application tracker ───────────────────────────────────────────
  const updateTrackerEntry = (id, patch) => { updateApplication(id, patch); setApplications(getApplications()) }
  const deleteTrackerEntry = (id) => { deleteApplication(id); setApplications(getApplications()) }

  const detectedEmails = extractEmailsFromText(jobDesc)
  const hasResult = emailResult && resumeData

  // ── LinkedIn contact search ────────────────────────────────────────
  // No public API exists for matching a specific person to a job post, and
  // scraping LinkedIn profiles is against their terms — so instead this
  // deep-links LinkedIn's own people search with the best guess available:
  // an explicitly named contact, then a name guessed from the recipient
  // email, then a generic HR/recruiter + company fallback.
  const hrName = emailResult?.hrContactName?.trim() || guessNameFromEmail(emailResult?.detectedEmails?.[0])
  const linkedInQuery = hrName
    ? `${hrName} ${emailResult?.company || ''}`.trim()
    : `${emailResult?.company || ''} HR Recruiter`.trim()
  const openLinkedInSearch = () => {
    window.open(`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(linkedInQuery)}`, '_blank')
  }

  return (
    <div className="app">

      {/* ── Header ── */}
      <header className="app-header">
        <div className="header-inner">
          <div className="logo">
            <div className="logo-icon"><Icons.Shield /></div>
            <div>
              <div className="logo-title">JobMailAI</div>
              <div className="logo-sub">Resume + Email Generator · Groq compound-mini</div>
            </div>
          </div>
          <div className="header-right">
            <button className="tracker-btn" onClick={() => setShowTracker(s => !s)}>
              <Icons.List />{showTracker ? 'Back to Generator' : `Applications (${applications.length})`}
            </button>
            <div className={`api-badge ${apiOk ? 'ok' : 'warn'}`}>
              <Icons.Key />{apiOk ? 'Groq Connected' : 'API Key Missing'}
            </div>
          </div>
        </div>
      </header>

      <main className="main">
        {showTracker
          ? <ApplicationTracker
              applications={applications}
              onUpdate={updateTrackerEntry}
              onDelete={deleteTrackerEntry}
              onClose={() => setShowTracker(false)}
            />
          : <div className="layout">

          {/* ══════════════ LEFT PANEL ══════════════ */}
          <div className="left-panel">

            {/* Step 1 — Resume */}
            <section className="card">
              <div className="card-head">
                <span className="step-num">01</span>
                <div>
                  <h2>Your Resume</h2>
                  <p className="card-sub">Upload once — reused for every job</p>
                </div>
                {resume && <span className="pill green"><Icons.Check /> Loaded</span>}
              </div>

              {!resume
                ? <div className={`dropzone ${pdfParsing ? 'busy' : ''}`}
                    onClick={() => fileRef.current?.click()}
                    onDrop={onDrop}
                    onDragOver={e => e.preventDefault()}>
                    <input ref={fileRef} type="file" accept=".pdf" hidden onChange={e => handleFile(e.target.files?.[0])} />
                    {pdfParsing
                      ? <div className="drop-loading"><div className="spin" /><span>Parsing PDF…</span></div>
                      : <><div className="drop-ico"><Icons.Upload /></div>
                          <div className="drop-title">Drop your resume PDF here</div>
                          <div className="drop-hint">or click to browse · PDF only</div></>}
                  </div>
                : <div className="resume-pill">
                    <div className="resume-pill-left">
                      <div className="resume-ico"><Icons.File /></div>
                      <div>
                        <div className="resume-name">{resume.name}</div>
                        <div className="resume-chars">{resume.text.length.toLocaleString()} chars extracted</div>
                      </div>
                    </div>
                    <button className="btn-ghost" onClick={() => { setResume(null); clearSavedResume(); setEmailResult(null); setResumeData(null); setPdfUri(null) }}>
                      <Icons.Refresh /> Replace
                    </button>
                  </div>}

              {/* LinkedIn profile URL — stored once, injected into every generated resume */}
              <div className="li-profile-row">
                <Icons.Linkedin />
                <input
                  className="li-profile-input"
                  type="url"
                  placeholder="Your LinkedIn URL  (e.g. https://linkedin.com/in/yourname)"
                  value={linkedin}
                  onChange={e => { setLinkedin(e.target.value); saveLinkedin(e.target.value) }}
                />
              </div>
            </section>

            {/* Step 2 — Job Description */}
            <section className="card">
              <div className="card-head">
                <span className="step-num">02</span>
                <div>
                  <h2>Job Description</h2>
                  <p className="card-sub">Paste the full post — emails auto-detected</p>
                </div>
              </div>
              <textarea
                className="jd-area"
                rows={13}
                placeholder="Paste the full job description here including responsibilities, requirements, and contact emails…"
                value={jobDesc}
                onChange={e => setJobDesc(e.target.value)}
              />
              {detectedEmails.length > 0 &&
                <div className="email-detect">
                  <Icons.Mail /><span className="detect-label">Detected:</span>
                  {detectedEmails.map(e => <span key={e} className="email-chip">{e}</span>)}
                </div>}
            </section>

            {error && <div className="err-box">{error}</div>}

            {/* Generate */}
            <button className={`btn-gen ${loading ? 'busy' : ''}`}
              onClick={handleGenerate}
              disabled={loading || !resume || !jobDesc.trim()}>
              {loading
                ? <><div className="spin sm" />Generating…</>
                : <><Icons.Sparkle />Generate Resume + Email</>}
            </button>

            {!apiOk && <div className="hint-box">
              <Icons.Key />
              <div>
                Add your key to <code>.env</code>:<br />
                <code>VITE_GROQ_API_KEY=gsk_…</code><br />
                <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer">console.groq.com/keys →</a>
              </div>
            </div>}
          </div>

          {/* ══════════════ RIGHT PANEL ══════════════ */}
          <div className="right-panel">

            {/* Empty state */}
            {!hasResult && !loading &&
              <div className="empty">
                <div className="empty-ico"><Icons.Sparkle /></div>
                <h3>Results will appear here</h3>
                <p>Upload your resume and paste a job description to generate a tailored resume and professional email</p>
                <ul className="feat-list">
                  {['Full resume restructure for the role','ATS keyword matching & scoring','Formal + direct professional email','Auto-detects recipient email address','Download tailored resume as PDF'].map(f =>
                    <li key={f}><Icons.Check />{f}</li>)}
                </ul>
              </div>}

            {/* Loading state */}
            {loading &&
              <div className="loading-panel">
                <div className="load-steps">
                  {STEPS.map((s, i) =>
                    <div key={i} className={`load-step ${i <= loadStep ? 'active' : ''} ${i === loadStep ? 'current' : ''}`}>
                      <div className="load-dot" />
                      <span>{s}</span>
                    </div>)}
                </div>
              </div>}

            {/* Results */}
            {hasResult &&
              <div className="result-root">

                {/* ATS + meta bar */}
                <div className="meta-bar card">
                  <div className="ats-col">
                    <ATSRing score={emailResult.atsScore} />
                    {typeof resumeData.atsScoreAfter === 'number' &&
                      <ATSAfterBadge before={emailResult.atsScore} after={resumeData.atsScoreAfter} />}
                  </div>
                  <div className="meta-text">
                    <div className="meta-role">{emailResult.jobTitle}</div>
                    <div className="meta-company">{emailResult.company}</div>
                    <div className="meta-name">{emailResult.candidateName}</div>
                    {emailResult.candidateEmail &&
                      <div className="meta-email"><Icons.Mail />{emailResult.candidateEmail}</div>}
                  </div>
                  <div className="meta-kw">
                    {emailResult.matchedKeywords?.slice(0, 8).map(k =>
                      <span key={k} className="kw matched">{k}</span>)}
                    {emailResult.missingKeywords?.slice(0, 4).map(k =>
                      <span key={k} className="kw missing">{k}</span>)}
                  </div>
                </div>

                {/* Tab switcher */}
                <div className="tabs">
                  <button className={`tab ${tab === 'email' ? 'active' : ''}`} onClick={() => setTab('email')}>
                    <Icons.Mail /> Application Email
                  </button>
                  <button className={`tab ${tab === 'resume' ? 'active' : ''}`} onClick={() => setTab('resume')}>
                    <Icons.Doc /> Tailored Resume
                  </button>
                </div>

                {/* ── EMAIL TAB ── */}
                {tab === 'email' &&
                  <div className="card email-card">
                    <div className="email-top">
                      <span className="sec-label">Generated Email</span>
                      <div className="email-btns">
                        <button className="btn-act" onClick={copyEmail}>
                          <Icons.Copy />{copied ? 'Copied!' : 'Copy'}
                        </button>
                        {emailResult.detectedEmails?.length > 0 &&
                          <button className="btn-act primary" onClick={openGmail}>
                            <Icons.Mail />Open in Gmail
                          </button>}
                      </div>
                    </div>

                    {attachHint &&
                      <div className="attach-hint">
                        <Icons.Download />Resume PDF downloaded — drag it into the Gmail window to attach it.
                      </div>}

                    {emailResult.detectedEmails?.length > 0 &&
                      <div className="email-meta-row">
                        <span className="em-label">To</span>
                        <span className="em-val">{emailResult.detectedEmails.join(', ')}</span>
                      </div>}
                    <div className="email-meta-row">
                      <span className="em-label">Subject</span>
                      <span className="em-val subject">{emailResult.subjectLine}</span>
                    </div>
                    <div className="email-rule" />
                    <pre className="email-body">{emailResult.emailBody}</pre>

                    {emailResult.linkedinNote &&
                      <div className="li-section">
                        <div className="li-top">
                          <span className="sec-label"><Icons.Linkedin /> LinkedIn Outreach Note</span>
                          <span className={`li-count ${emailResult.linkedinNote.length > 300 ? 'over' : ''}`}>
                            {emailResult.linkedinNote.length}/300
                          </span>
                          <button className="btn-act sm" onClick={copyLinkedIn}>
                            <Icons.Copy />{copiedLi ? 'Copied!' : 'Copy'}
                          </button>
                        </div>
                        <p className="li-note">{emailResult.linkedinNote}</p>

                        <div className="li-find">
                          <span className="li-find-label">Send it to: <strong>{linkedInQuery}</strong></span>
                          <button className="btn-act sm primary" onClick={openLinkedInSearch}>
                            <Icons.Linkedin />Find on LinkedIn
                          </button>
                        </div>
                      </div>}
                  </div>}

                {/* ── RESUME TAB ── */}
                {tab === 'resume' &&
                  <div className="card resume-card">
                    <div className="resume-card-top">
                      <span className="sec-label">Tailored Resume — {resumeData.targetRole}</span>
                      <button className="btn-act primary" onClick={handleDownload}>
                        <Icons.Download />Download PDF
                      </button>
                    </div>

                    {/* Resume preview sections */}
                    <div className="resume-preview">

                      {/* Summary */}
                      {resumeData.summary &&
                        <div className="rp-section">
                          <div className="rp-sec-title">Summary</div>
                          <p className="rp-summary">{resumeData.summary}</p>
                        </div>}

                      {/* Skills */}
                      {resumeData.skills &&
                        <div className="rp-section">
                          <div className="rp-sec-title">Skills</div>
                          <div className="rp-skill-groups">
                            {resumeData.skills.technical?.length > 0 &&
                              <div className="rp-skill-group">
                                <span className="rp-skill-cat">Technical</span>
                                <div className="rp-tags">
                                  {resumeData.skills.technical.map(s => <span key={s} className="rp-tag">{s}</span>)}
                                </div>
                              </div>}
                            {resumeData.skills.tools?.length > 0 &&
                              <div className="rp-skill-group">
                                <span className="rp-skill-cat">Tools</span>
                                <div className="rp-tags">
                                  {resumeData.skills.tools.map(s => <span key={s} className="rp-tag tool">{s}</span>)}
                                </div>
                              </div>}
                          </div>
                        </div>}

                      {/* Experience */}
                      {resumeData.experience?.length > 0 &&
                        <div className="rp-section">
                          <div className="rp-sec-title">Experience</div>
                          {resumeData.experience.map((exp, i) =>
                            <div key={i} className="rp-exp">
                              <div className="rp-exp-head">
                                <div>
                                  <span className="rp-job-title">{exp.title}</span>
                                  <span className="rp-company"> · {exp.company}</span>
                                  {exp.location && <span className="rp-loc"> · {exp.location}</span>}
                                </div>
                                <span className="rp-dates">{exp.dates}</span>
                              </div>
                              <ul className="rp-bullets">
                                {exp.bullets?.map((b, j) => <li key={j}>{b}</li>)}
                              </ul>
                            </div>)}
                        </div>}

                      {/* Education */}
                      {resumeData.education?.length > 0 &&
                        <div className="rp-section">
                          <div className="rp-sec-title">Education</div>
                          {resumeData.education.map((edu, i) =>
                            <div key={i} className="rp-edu">
                              <div className="rp-exp-head">
                                <div>
                                  <span className="rp-job-title">{edu.degree}</span>
                                  <span className="rp-company"> · {edu.institution}</span>
                                </div>
                                <span className="rp-dates">{edu.dates}</span>
                              </div>
                              {edu.details && <p className="rp-edu-detail">{edu.details}</p>}
                            </div>)}
                        </div>}

                      {/* Certifications */}
                      {resumeData.certifications?.length > 0 &&
                        <div className="rp-section">
                          <div className="rp-sec-title">Certifications</div>
                          <ul className="rp-certs">
                            {resumeData.certifications.map((c, i) => <li key={i}>{c}</li>)}
                          </ul>
                        </div>}

                      {/* Projects */}
                      {resumeData.projects?.length > 0 &&
                        <div className="rp-section">
                          <div className="rp-sec-title">Projects</div>
                          {resumeData.projects.map((p, i) =>
                            <div key={i} className="rp-project">
                              <span className="rp-proj-name">{p.name}</span>
                              {p.technologies && <span className="rp-proj-tech"> · {p.technologies}</span>}
                              {p.description && <p className="rp-proj-desc">{p.description}</p>}
                            </div>)}
                        </div>}
                    </div>

                    {/* PDF Preview iframe */}
                    {pdfUri &&
                      <div className="pdf-preview-wrap">
                        <div className="pdf-preview-label">
                          <Icons.File />PDF Preview
                          <button className="btn-act primary sm" onClick={handleDownload}>
                            <Icons.Download />Download
                          </button>
                        </div>
                        <iframe
                          src={pdfUri}
                          title="Resume PDF Preview"
                          className="pdf-iframe"
                        />
                      </div>}
                  </div>}

              </div>}
          </div>
        </div>}
      </main>
    </div>
  )
}
