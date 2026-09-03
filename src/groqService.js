// groq/compound-mini: 70K TPM on the free tier vs 8K TPM for plain models
// (gpt-oss-120b/20b, qwen3.6/3.8-27b all share that same 8K cap) — the
// original llama-3.3-70b-versatile swap kept hitting rate limits under
// generateAll's parallel calls, so this trades a small agentic-routing
// layer for headroom. It's told below never to invoke its tools.
const GROQ_MODEL = 'groq/compound-mini'
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions'

export function getApiKey() {
  return import.meta.env.VITE_GROQ_API_KEY || ''
}

export function isApiKeyConfigured() {
  const key = getApiKey()
  return key && key !== 'your_groq_api_key_here' && key.trim() !== ''
}

export function extractEmailsFromText(text) {
  const emailRegex = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g
  const matches = text.match(emailRegex) || []
  return [...new Set(matches)]
}

// Generic role-based mailboxes never map to a real person's name.
const GENERIC_LOCALPARTS = new Set([
  'info', 'hr', 'jobs', 'careers', 'career', 'recruiting', 'recruitment', 'recruiter',
  'talent', 'talentacquisition', 'contact', 'support', 'admin', 'hello', 'team',
  'apply', 'application', 'applications', 'noreply', 'no-reply', 'people', 'office'
])

// Best-effort guess of a person's name from a "firstname.lastname@company.com"
// style address. Returns '' when the local part doesn't look like a name
// (generic mailbox, single word, no separators).
export function guessNameFromEmail(email) {
  if (!email) return ''
  const local = email.split('@')[0]?.toLowerCase() || ''
  if (GENERIC_LOCALPARTS.has(local)) return ''
  const parts = local.split(/[._\-]+/).filter(Boolean).map(p => p.replace(/\d+$/, ''))
  if (parts.length < 2 || parts.some(p => p.length < 2 || !/^[a-z]+$/.test(p))) return ''
  return parts.map(p => p[0].toUpperCase() + p.slice(1)).join(' ')
}

// Retry transient failures (network errors, 429, 5xx) once. Client errors
// (400/401/403/etc.) are not retried — retrying won't fix a bad request.
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504])

async function callGroqOnce(messages, maxTokens, temperature = 0.65) {
  const key = getApiKey()
  if (!key || key === 'your_groq_api_key_here') {
    throw new Error('Groq API key not configured. Add VITE_GROQ_API_KEY to your .env file.')
  }
  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: GROQ_MODEL, messages, temperature, max_tokens: maxTokens })
  })
  if (!response.ok) {
    const err = await response.json().catch(() => ({}))
    const error = new Error(err?.error?.message || `Groq API error: ${response.status}`)
    error.status = response.status
    throw error
  }
  const data = await response.json()
  const content = data.choices?.[0]?.message?.content || ''
  return parseJsonResponse(content)
}

// Escapes raw control characters (newline/tab/etc.) that the model sometimes
// writes literally inside a JSON string value instead of as \n / \t escapes
// — valid as text, but invalid JSON, so JSON.parse rejects it otherwise.
function escapeRawControlCharsInStrings(str) {
  let out = ''
  let inString = false
  let escapedNext = false
  for (const ch of str) {
    if (escapedNext) { out += ch; escapedNext = false; continue }
    if (inString && ch === '\\') { out += ch; escapedNext = true; continue }
    if (ch === '"') { inString = !inString; out += ch; continue }
    if (inString && ch === '\n') { out += '\\n'; continue }
    if (inString && ch === '\r') { out += '\\r'; continue }
    if (inString && ch === '\t') { out += '\\t'; continue }
    out += ch
  }
  return out
}

function parseJsonResponse(content) {
  let cleaned = content.replace(/```json/gi, '').replace(/```/g, '').trim()
  const first = cleaned.indexOf('{')
  const last = cleaned.lastIndexOf('}')
  if (first !== -1 && last !== -1 && last > first) cleaned = cleaned.slice(first, last + 1)

  try { return JSON.parse(cleaned) }
  catch {
    try { return JSON.parse(escapeRawControlCharsInStrings(cleaned)) }
    catch { throw new Error('AI returned invalid JSON. Please try again.') }
  }
}

async function callGroq(messages, maxTokens = 2048, validate = null, temperature = 0.65) {
  try {
    const result = await callGroqOnce(messages, maxTokens, temperature)
    if (validate) validate(result)
    return result
  } catch (e) {
    const retryable = !e.status || RETRYABLE_STATUS.has(e.status) || e.message === 'AI returned invalid JSON. Please try again.'
    if (!retryable) throw e
    const result = await callGroqOnce(messages, maxTokens, temperature)
    if (validate) validate(result)
    return result
  }
}

function assertShape(obj, fields, label) {
  if (!obj || typeof obj !== 'object') throw new Error(`AI response for ${label} was not a JSON object. Please try again.`)
  for (const field of fields) {
    if (!(field in obj)) throw new Error(`AI response for ${label} is missing "${field}". Please try again.`)
  }
}

function validateEmailResult(obj) {
  assertShape(obj, ['subjectLine', 'emailBody', 'atsScore', 'detectedEmails', 'linkedinNote', 'hrContactName'], 'the application email')
  if (typeof obj.atsScore !== 'number') throw new Error('AI returned a non-numeric ATS score. Please try again.')
  if (!Array.isArray(obj.detectedEmails)) throw new Error('AI returned malformed detected emails. Please try again.')
  if (typeof obj.linkedinNote !== 'string') throw new Error('AI returned a malformed LinkedIn note. Please try again.')
  if (typeof obj.hrContactName !== 'string') throw new Error('AI returned a malformed HR contact name. Please try again.')
  if (typeof obj.emailBody !== 'string' || (obj.emailBody.match(/\n\n/g) || []).length < 3) {
    throw new Error('AI returned the email as one unbroken block of text instead of separate paragraphs. Please try again.')
  }
}

function validateResumeResult(obj) {
  assertShape(obj, ['name', 'summary', 'experience', 'atsScoreAfter'], 'the tailored resume')
  if (!Array.isArray(obj.experience)) throw new Error('AI returned a malformed experience section. Please try again.')
  if (typeof obj.atsScoreAfter !== 'number') throw new Error('AI returned a non-numeric tailored ATS score. Please try again.')
}

/* ─── 1. EMAIL GENERATION ─────────────────────────────────────────── */
export async function generateJobEmail({ resumeText, jobDescription }) {
  const system = `You are a dual-mode AI: an ATS keyword engine AND a senior HR writing expert. Never use web search, code execution, or any other tool — analyze only the text given to you below and respond directly.

ATS MODE — scan both documents and produce:
- atsScore (0-100 integer): honest keyword + skill overlap percentage
- matchedKeywords: array of skills/tools/concepts present in both resume and job post
- missingKeywords: array of important job requirements absent from the resume

HR WRITING MODE — produce a formal, direct application email:
- Formal opening: "Dear Hiring Team," or use a name if found in the job post
- Paragraph 1 (2-3 sentences): State the exact role, where you found it, and one sharp hook — a concrete achievement or skill match, not a generic opener. Never start with "I am writing to express my interest."
- Paragraph 2 (3-4 sentences): Three specific, quantified accomplishments or experiences from the resume that directly map to the job's key responsibilities. Use active verbs.
- Paragraph 3 (2 sentences): Why this company / role specifically — reference something from the job post itself (e.g. the tech stack, the mission, the team structure).
- Closing paragraph (2-3 sentences): Mention that a tailored resume is attached for their review, then a clear CTA — request for an interview or call, with availability signal. Professional sign-off.
- Signature block: Full name, phone, email, LinkedIn (if in resume) — each on its own line.

EMAIL BODY FORMATTING — emailBody is ONE JSON string, but it must contain literal "\n\n" (a blank line) between the salutation, every paragraph, and the sign-off, and a literal single "\n" between each signature line. Never output the email as one continuous block of text. It must look exactly like this when rendered:

"Dear Hiring Team,\n\nParagraph 1 text here.\n\nParagraph 2 text here.\n\nParagraph 3 text here.\n\nClosing paragraph text here.\n\nBest regards,\nFull Name\nPhone\nEmail\nLinkedIn"

Subject line: Specific, 8-12 words. Format: "Application: [Role] — [1 differentiating fact about the candidate]"

HR CONTACT NAME — if the job post or resume explicitly names a hiring manager, recruiter, or contact person (e.g. "send your CV to Jane Smith"), put their name in hrContactName. Otherwise leave it as an empty string — do not guess or invent a name.

LINKEDIN OUTREACH NOTE — a separate, much shorter message for a LinkedIn connection request to the hiring manager/team lead (HARD LIMIT: 300 characters including spaces — this is LinkedIn's connection-note limit):
- No greeting fluff ("Hope you're well", "I hope this finds you")
- One sentence: state the exact role + one concrete differentiator (a skill or achievement)
- Reference one specific detail from the job post (tech stack, mission, team) so it reads as targeted, not templated
- End with a soft, low-pressure CTA ("Open to connecting" / "Would value your perspective")
- Must fit the 300-character limit — be ruthless about cutting words

RULES:
- No bullet points anywhere in the email body
- No hollow phrases: "passionate about", "team player", "quick learner", "I am writing to"
- Every claim must come from actual resume content
- Tone: formal corporate structure, confident direct language

OUTPUT — respond ONLY with valid JSON, no markdown fences, no preamble:
{
  "candidateName": "",
  "candidateEmail": "",
  "candidatePhone": "",
  "jobTitle": "",
  "company": "",
  "detectedEmails": [],
  "atsScore": 0,
  "matchedKeywords": [],
  "missingKeywords": [],
  "subjectLine": "",
  "emailBody": "",
  "linkedinNote": "",
  "hrContactName": "",
  "resumeHighlights": []
}`

  const user = `RESUME:\n${resumeText}\n\n---\n\nJOB DESCRIPTION:\n${jobDescription}\n\n---\nGenerate the ATS analysis and professional email now.`
  return callGroq([{ role: 'system', content: system }, { role: 'user', content: user }], 2048, validateEmailResult)
}

/* ─── 2. RESUME TAILORING ─────────────────────────────────────────── */
export async function generateTailoredResume({ resumeText, jobDescription }) {
  const system = `You are a professional resume editor. Your job is to REWRITE and RESTRUCTURE an existing resume to better match a specific job description — using ONLY the content that already exists in the original resume. You are a rewriter, not an author. Never use web search, code execution, or any other tool — work only from the text given to you below.

══════════════════════════════════════════
STRICT FIDELITY — NON-NEGOTIABLE RULES
══════════════════════════════════════════
Every job title, company name, date range, educational institution, project name, and certification in your output MUST appear verbatim in the original resume. Do not invent, calculate, or infer anything.

NEVER do any of the following — these are hallucinations:
- State or calculate total years of experience. Do NOT write "X years of experience", "over X years", "2 years in", or any experience-duration claim unless that exact phrase exists word-for-word in the source resume. Even if dates in the resume span 2 years, do NOT derive "2 years of experience" — that is fabrication.
- Add skills, tools, technologies, certifications, or frameworks not explicitly listed in the original resume
- Invent quantitative metrics not in the original (percentages, team sizes, revenue figures, throughput numbers)
- Upgrade job titles, seniority levels, or the scope of responsibilities beyond what is stated
- Add any job, internship, volunteer role, freelance project, or experience entry not present in the original
- Infer, extrapolate, or assume — if the resume does not say it, you cannot say it

THE ONLY PERMITTED CHANGES:
- Reorder bullet points within the same existing job
- Replace generic verbs with stronger action verbs that describe the SAME activity already described
- Reframe a responsibility using job-description keywords while still describing the SAME activity
- Reorder sections or jobs to prioritise the most relevant content
- Write the summary section (interpretive — but must be grounded solely in facts present in the resume, with zero invented claims)
- Reorganise skills that already exist in the original resume

══════════════════════════════════════════
RESTRUCTURING RULES
══════════════════════════════════════════
- Reorder sections so the most relevant experience appears first
- Rewrite every bullet using strong action verbs and job-description keywords (describing existing activities only)
- Add ATS keywords naturally — do not keyword-stuff or add keywords for skills the candidate doesn't have
- Remove or demote experience irrelevant to this role
- Summary: 3 sentences, grounded only in facts from the original resume
- Skills: reorganise what is already present to lead with skills matching the job

══════════════════════════════════════════
TONE & CONTENT RULES
══════════════════════════════════════════
- Never use first-person pronouns ("I", "my", "me") — resume voice uses implied subject
- Banned filler/cliché phrases: "highly motivated", "detail-oriented", "proven ability", "I am confident", "I am excited", "dynamic environment", "passionate about", "seeking a role to apply my skills", "team player", "quick learner"
- Summary must be fact-based only: specialisation + concrete differentiators (a tool, cert, or measurable result from the resume). No aspirational or seeking-a-role language, no invented duration claims.
- Cut soft-skill bullets not backed by a concrete example in the resume — every line must convey a specific skill, tool, or quantified result, not a vague trait
- Remove redundant or filler information that does not help an ATS or human reviewer assess this candidate for this role

══════════════════════════════════════════
ATS SCORING
══════════════════════════════════════════
After rewriting, honestly self-score the REWRITTEN resume against the job description: atsScoreAfter (0-100 integer). Be honest — do not default to a high number.

OUTPUT — respond ONLY with valid JSON, no markdown fences:
{
  "name": "",
  "email": "",
  "phone": "",
  "linkedin": "",
  "location": "",
  "summary": "3-sentence targeted summary for this role",
  "skills": {
    "technical": ["skill1", "skill2"],
    "tools": ["tool1", "tool2"],
    "soft": ["skill1", "skill2"]
  },
  "experience": [
    {
      "title": "",
      "company": "",
      "location": "",
      "dates": "",
      "bullets": ["rewritten bullet 1", "rewritten bullet 2", "rewritten bullet 3"]
    }
  ],
  "education": [
    {
      "degree": "",
      "institution": "",
      "location": "",
      "dates": "",
      "details": ""
    }
  ],
  "certifications": ["cert1", "cert2"],
  "projects": [
    {
      "name": "",
      "description": "",
      "technologies": ""
    }
  ],
  "targetRole": "",
  "targetCompany": "",
  "atsScoreAfter": 0
}`

  const user = `ORIGINAL RESUME:\n${resumeText}\n\n---\n\nJOB DESCRIPTION:\n${jobDescription}\n\n---\nRewrite and restructure this resume for the target role. Output ONLY the JSON. Do not add any experience, skills, or details not present in the original resume above.`
  return callGroq([{ role: 'system', content: system }, { role: 'user', content: user }], 3000, validateResumeResult, 0.2)
}

/* ─── 3. RUN BOTH IN PARALLEL ─────────────────────────────────────── */
export async function generateAll({ resumeText, jobDescription }) {
  const [emailResult, resumeResult] = await Promise.all([
    generateJobEmail({ resumeText, jobDescription }),
    generateTailoredResume({ resumeText, jobDescription })
  ])
  return { emailResult, resumeResult }
}
