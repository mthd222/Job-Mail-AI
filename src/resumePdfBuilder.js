import { jsPDF } from 'jspdf'

// ── Colour palette ──────────────────────────────────────────────────
const C = {
  navy:    [15,  40,  80],
  accent:  [42, 127, 255],
  dark:    [30,  30,  35],
  mid:     [80,  90, 105],
  light:   [130, 140, 155],
  rule:    [220, 225, 235],
  bg:      [248, 250, 253],
  white:   [255, 255, 255],
}

// ── Page constants ──────────────────────────────────────────────────
const PW   = 210   // A4 width mm
const PH   = 297   // A4 height mm
const ML   = 18    // margin left
const MR   = 18    // margin right
const TW   = PW - ML - MR  // text width
const LBAR = 62    // left sidebar width

function rgb(arr) { return { r: arr[0], g: arr[1], b: arr[2] } }

/**
 * Build a professional two-column PDF resume from structured AI data.
 * Returns a jsPDF instance.
 */
export function buildResumePDF(data) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  // ── fonts ──────────────────────────────────────────────────────────
  // jsPDF ships Helvetica as default — we use it throughout
  let y = 0

  // ═══════════════════════════════════════════════════════════════════
  // HEADER BAND
  // ═══════════════════════════════════════════════════════════════════
  doc.setFillColor(...C.navy)
  doc.rect(0, 0, PW, 42, 'F')

  // Name
  doc.setTextColor(...C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.text(data.name || 'Candidate Name', ML, 16)

  // Target role tag
  if (data.targetRole) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(160, 195, 255)
    doc.text(data.targetRole.toUpperCase(), ML, 23)
  }

  // Contact line
  const contacts = [data.email, data.phone, data.location, data.linkedin]
    .filter(Boolean)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(200, 215, 240)
  doc.text(contacts.join('   |   '), ML, 35)

  y = 50

  // ═══════════════════════════════════════════════════════════════════
  // SUMMARY
  // ═══════════════════════════════════════════════════════════════════
  if (data.summary) {
    doc.setFillColor(...C.bg)
    doc.rect(ML, y - 2, TW, 1, 'F') // thin top rule
    doc.setDrawColor(...C.accent)
    doc.setLineWidth(0.8)
    doc.line(ML, y - 2, ML + TW, y - 2)

    doc.setFont('helvetica', 'bolditalic')
    doc.setFontSize(9)
    doc.setTextColor(...C.mid)
    doc.text('PROFESSIONAL SUMMARY', ML, y + 4)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(...C.dark)
    const summaryLines = doc.splitTextToSize(data.summary, TW)
    doc.text(summaryLines, ML, y + 11)
    y += 11 + summaryLines.length * 5 + 6
  }

  // ═══════════════════════════════════════════════════════════════════
  // TWO-COLUMN BODY
  // left col: sidebar skills/certs
  // right col: experience + education + projects
  // ═══════════════════════════════════════════════════════════════════
  const BODY_TOP = y
  const COL_GAP  = 6
  const RC_X     = ML + LBAR + COL_GAP   // right column x
  const RC_W     = TW - LBAR - COL_GAP   // right column width

  // ── Left sidebar ───────────────────────────────────────────────────
  let ly = BODY_TOP

  function sideSection(title) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...C.accent)
    doc.text(title.toUpperCase(), ML, ly)
    ly += 1
    doc.setDrawColor(...C.accent)
    doc.setLineWidth(0.4)
    doc.line(ML, ly, ML + LBAR, ly)
    ly += 4
  }

  function sideTag(text) {
    const label = String(text)
    doc.setFillColor(230, 238, 255)
    doc.setDrawColor(...C.accent)
    doc.setLineWidth(0.2)
    const tw = Math.min(doc.getTextWidth(label) + 4, LBAR)
    doc.roundedRect(ML, ly - 3.2, tw, 5, 1, 1, 'FD')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...C.navy)
    doc.text(label, ML + 2, ly + 0.2)
    ly += 6
  }

  function sidePlain(text) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...C.mid)
    const lines = doc.splitTextToSize(String(text), LBAR)
    doc.text(lines, ML, ly)
    ly += lines.length * 4 + 1
  }

  // Skills
  if (data.skills) {
    if (data.skills.technical?.length) {
      sideSection('Technical Skills')
      data.skills.technical.slice(0, 12).forEach(s => sideTag(s))
      ly += 3
    }
    if (data.skills.tools?.length) {
      sideSection('Tools & Platforms')
      data.skills.tools.slice(0, 10).forEach(s => sideTag(s))
      ly += 3
    }
    if (data.skills.soft?.length) {
      sideSection('Core Competencies')
      data.skills.soft.slice(0, 6).forEach(s => sidePlain('• ' + s))
      ly += 3
    }
  }

  // Certifications
  if (data.certifications?.length) {
    sideSection('Certifications')
    data.certifications.forEach(c => sidePlain('• ' + c))
    ly += 3
  }

  // ── Right column ───────────────────────────────────────────────────
  let ry = BODY_TOP
  const BOTTOM = PH - 12

  function checkPageBreak(needed = 20) {
    if (ry + needed > BOTTOM) {
      doc.addPage()
      ry = 18
    }
  }

  function rightSection(title) {
    checkPageBreak(13)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...C.accent)
    doc.text(title.toUpperCase(), RC_X, ry)
    ry += 1
    doc.setDrawColor(...C.accent)
    doc.setLineWidth(0.4)
    doc.line(RC_X, ry, RC_X + RC_W, ry)
    ry += 4
  }

  // ── Experience ─────────────────────────────────────────────────────
  if (data.experience?.length) {
    rightSection('Professional Experience')
    data.experience.forEach(exp => {
      const headHeight = 4.5 + (exp.company || exp.location ? 5 : 0)
      checkPageBreak(headHeight + 4) // at least room for the header + one bullet line

      // Role title + dates on same line
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(...C.dark)
      const titleText = exp.title || ''
      const datesText = exp.dates || ''
      doc.text(titleText, RC_X, ry)
      if (datesText) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8)
        doc.setTextColor(...C.light)
        doc.text(datesText, RC_X + RC_W, ry, { align: 'right' })
      }
      ry += 4.5

      // Company + location
      const compLine = [exp.company, exp.location].filter(Boolean).join(' — ')
      if (compLine) {
        doc.setFont('helvetica', 'italic')
        doc.setFontSize(8.5)
        doc.setTextColor(...C.accent)
        doc.text(compLine, RC_X, ry)
        ry += 5
      }

      // Bullets — each measured before drawing so a multi-line bullet
      // never gets cut off by the page boundary instead of wrapping page
      ;(exp.bullets || []).forEach(b => {
        const lines = doc.splitTextToSize('•  ' + b, RC_W - 3)
        checkPageBreak(lines.length * 4.5)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8.5)
        doc.setTextColor(...C.dark)
        doc.text(lines, RC_X + 2, ry)
        ry += lines.length * 4.5
      })
      ry += 4
    })
  }

  // ── Education ──────────────────────────────────────────────────────
  if (data.education?.length) {
    rightSection('Education')
    data.education.forEach(edu => {
      const detailLines = edu.details ? doc.splitTextToSize(edu.details, RC_W) : []
      const blockHeight = 4.5 + (edu.institution || edu.location ? 4.5 : 0) + (detailLines.length * 4 + (detailLines.length ? 2 : 0))
      checkPageBreak(blockHeight)

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(...C.dark)
      doc.text(edu.degree || '', RC_X, ry)
      if (edu.dates) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8)
        doc.setTextColor(...C.light)
        doc.text(edu.dates, RC_X + RC_W, ry, { align: 'right' })
      }
      ry += 4.5

      const instLine = [edu.institution, edu.location].filter(Boolean).join(' — ')
      if (instLine) {
        doc.setFont('helvetica', 'italic')
        doc.setFontSize(8.5)
        doc.setTextColor(...C.accent)
        doc.text(instLine, RC_X, ry)
        ry += 4.5
      }
      if (detailLines.length) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8)
        doc.setTextColor(...C.mid)
        doc.text(detailLines, RC_X, ry)
        ry += detailLines.length * 4 + 2
      }
      ry += 3
    })
  }

  // ── Projects ───────────────────────────────────────────────────────
  if (data.projects?.length) {
    rightSection('Projects')
    data.projects.forEach(p => {
      const descLines = p.description ? doc.splitTextToSize(p.description, RC_W) : []
      const blockHeight = 4.5 + (p.technologies ? 4 : 0) + (descLines.length ? descLines.length * 4.5 + 4 : 0)
      checkPageBreak(blockHeight)

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      doc.setTextColor(...C.dark)
      doc.text(p.name || '', RC_X, ry)
      ry += 4.5

      if (p.technologies) {
        doc.setFont('helvetica', 'italic')
        doc.setFontSize(7.5)
        doc.setTextColor(...C.accent)
        doc.text(p.technologies, RC_X, ry)
        ry += 4
      }
      if (descLines.length) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8.5)
        doc.setTextColor(...C.mid)
        doc.text(descLines, RC_X, ry)
        ry += descLines.length * 4.5 + 4
      }
    })
  }

  // ── Vertical divider between sidebar and main ───────────────────────
  // Only page 1 has sidebar content (skills/certs aren't paginated), so
  // continuation pages get no divider — otherwise it's a stray line down
  // an otherwise empty page.
  doc.setPage(1)
  doc.setDrawColor(...C.rule)
  doc.setLineWidth(0.3)
  const divX = ML + LBAR + 3
  doc.line(divX, BODY_TOP - 2, divX, PH - 14)
  const totalPages = doc.getNumberOfPages()

  // ── Footer ─────────────────────────────────────────────────────────
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...C.light)
    doc.text(`${data.name || ''} — Tailored Resume`, ML, PH - 6)
    doc.text(`${p} / ${totalPages}`, PW - MR, PH - 6, { align: 'right' })
  }

  return doc
}

/**
 * Trigger browser download of the resume PDF.
 */
export function downloadResumePDF(data) {
  const doc = buildResumePDF(data)
  const safeName = (data.name || 'Resume').replace(/\s+/g, '_')
  const role = (data.targetRole || 'Application').replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '')
  doc.save(`${safeName}_${role}_Resume.pdf`)
}

/**
 * Return the PDF as a base64 data URI for preview.
 */
export function getResumePDFDataUri(data) {
  const doc = buildResumePDF(data)
  return doc.output('datauristring')
}
