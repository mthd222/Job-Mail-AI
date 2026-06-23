# JobMailAI — ATS-Optimized Job Application Email Generator

An AI-powered tool that reads your resume (PDF) once, then generates tailored application emails for any job you paste — analyzing ATS keyword match and writing from an HR perspective.

---

## Features

- **Upload resume once** — persists in session, reused for every job
- **Paste raw job posts** — AI extracts everything automatically
- **Auto-detects recipient emails** from the job post
- **ATS keyword analysis** — match score, matched keywords, gaps
- **HR-optimized email** — written to impress both ATS and humans
- **One-click open in Mail client** with pre-filled To/Subject/Body
- **Powered by Groq** (llama-3.3-70b-versatile) — fast inference

---

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure your Groq API key
Open the `.env` file and replace the placeholder:
```env
VITE_GROQ_API_KEY=gsk_your_actual_key_here
```

Get your free API key at: https://console.groq.com/keys

> ⚠️ The `.env` file is in `.gitignore` — it will never be committed to git.

### 3. Run the app
```bash
npm run dev
```

Open http://localhost:5173 in your browser.

---

## How to Use

1. **Upload your resume** (PDF) — done once per session
2. **Paste the full job description** — including any text with emails
3. Click **Generate Application Email**
4. Review the ATS score, keyword analysis, and generated email
5. Click **Open in Mail** to send directly, or **Copy** to paste manually

---

## File Structure

```
job-email-generator/
├── .env                  ← Your API key (NEVER commit this)
├── .env.example          ← Template for others
├── .gitignore            ← Protects .env from git
├── src/
│   ├── App.jsx           ← Main UI component
│   ├── App.css           ← Styles
│   ├── groqService.js    ← Groq API integration
│   ├── pdfParser.js      ← PDF text extraction
│   ├── index.css         ← Global styles
│   └── main.jsx          ← Entry point
└── index.html
```

---

## Security

- API key is stored in `.env` (local only, never in code)
- PDF is parsed entirely in-browser — never uploaded to any server
- Resume text only goes to Groq API when you click Generate

---

## Tech Stack

- React 18 + Vite
- pdfjs-dist (in-browser PDF parsing)
- Groq API (llama-3.3-70b-versatile)
