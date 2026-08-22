import { jsPDF } from 'jspdf'

// ── Colour palette ──────────────────────────────────────────────────
const C = {
  navy:    [15,  40,  80],
  dark:    [30,  30,  35],
  mid:     [90, 100, 115],
  light:   [140, 148, 162],
  rule:    [15,  40,  80],
}

// ── Page constants ──────────────────────────────────────────────────
const PW = 210   // A4 width mm
const PH = 297   // A4 height mm
const ML = 18    // margin left
const MR = 18    // margin right
const TW = PW - ML - MR  // text width
const BOTTOM = PH - 14

/**
 * Build a single-column, traditional/ATS-friendly PDF resume from
 * structured AI data — mirrors a classic centered-header resume layout.
 * Returns a jsPDF instance.
 */
export function buildResumePDF(data) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  let y = 16

  function checkPageBreak(needed = 12) {
    if (y + needed > BOTTOM) {
      doc.addPage()
      y = 18
    }
  }

  // ═══════════════════════════════════════════════════════════════════
  // HEADER — centered name, tagline, contact line
  // ═══════════════════════════════════════════════════════════════════
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(19)
  doc.setTextColor(...C.navy)
  doc.text((data.name || 'Candidate Name').toUpperCase(), PW / 2, y, { align: 'center' })
  y += 6.5

  if (data.targetRole) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(10.5)
    doc.setTextColor(...C.mid)
    doc.text(data.targetRole, PW / 2, y, { align: 'center' })
    y += 6
  }

  const contacts = [data.location, data.phone, data.email, data.linkedin].filter(Boolean)
  if (contacts.length) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...C.dark)
    doc.text(contacts.join('   |   '), PW / 2, y, { align: 'center' })
    y += 4
  }

  y += 2
  doc.setDrawColor(...C.rule)
  doc.setLineWidth(0.6)
  doc.line(ML, y, ML + TW, y)
  y += 7

  // ── Section header helper ────────────────────────────────────────
  function section(title) {
    checkPageBreak(14)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.setTextColor(...C.navy)
    doc.text(title.toUpperCase(), ML, y)
    y += 1.6
    doc.setDrawColor(...C.rule)
    doc.setLineWidth(0.4)
    doc.line(ML, y, ML + TW, y)
    y += 5
  }

  // ── Bullet line helper (wraps, hanging indent) ───────────────────
  function bullet(text, { bold = false } = {}) {
    const lines = doc.splitTextToSize(String(text), TW - 4)
    checkPageBreak(lines.length * 4.6 + 1)
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(...C.dark)
    doc.text('•', ML, y)
    doc.text(lines, ML + 4, y)
    y += lines.length * 4.6
  }

  // ── Plain wrapped paragraph (no bullet) ──────────────────────────
  function paragraph(text, size = 9.5) {
    const lines = doc.splitTextToSize(String(text), TW)
    checkPageBreak(lines.length * 4.6 + 1)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(size)
    doc.setTextColor(...C.dark)
    doc.text(lines, ML, y)
    y += lines.length * 4.6
  }

  // ── Row with left (bold) label + right-aligned (bold) value ─────
  function headRow(left, leftItalic, right) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(...C.dark)
    doc.text(left || '', ML, y)
    const leftW = left ? doc.getTextWidth(left) : 0

    if (leftItalic) {
      doc.setFont('helvetica', 'italic')
      doc.setFontSize(9.5)
      doc.setTextColor(...C.mid)
      doc.text('  |  ' + leftItalic, ML + leftW, y)
    }

    if (right) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      doc.setTextColor(...C.mid)
      doc.text(right, ML + TW, y, { align: 'right' })
    }
    y += 5
  }

  // ═══════════════════════════════════════════════════════════════════
  // PROFESSIONAL SUMMARY
  // ═══════════════════════════════════════════════════════════════════
  if (data.summary) {
    section('Professional Summary')
    paragraph(data.summary)
    y += 5
  }

  // ═══════════════════════════════════════════════════════════════════
  // TECHNICAL SKILLS
  // ═══════════════════════════════════════════════════════════════════
  const skillLines = []
  if (data.skills?.technical?.length) skillLines.push(['Technical Skills', data.skills.technical])
  if (data.skills?.tools?.length) skillLines.push(['Tools & Platforms', data.skills.tools])
  if (data.skills?.soft?.length) skillLines.push(['Core Competencies', data.skills.soft])
  if (skillLines.length) {
    section('Technical Skills')
    skillLines.forEach(([label, items]) => {
      const labelPrefix = `${label}:`
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
      const lines = doc.splitTextToSize(`${labelPrefix} ${items.join(', ')}`, TW - 4)
      checkPageBreak(lines.length * 4.6 + 1)
      doc.setTextColor(...C.dark)
      doc.text('•', ML, y)

      if (lines[0].startsWith(labelPrefix)) {
        doc.setFont('helvetica', 'bold')
        doc.text(labelPrefix, ML + 4, y)
        const labelW = doc.getTextWidth(labelPrefix)
        doc.setFont('helvetica', 'normal')
        doc.text(lines[0].slice(labelPrefix.length), ML + 4 + labelW, y)
      } else {
        doc.text(lines[0], ML + 4, y)
      }
      for (let i = 1; i < lines.length; i++) doc.text(lines[i], ML + 4, y + i * 4.6)
      y += lines.length * 4.6
    })
    y += 5
  }

  // ═══════════════════════════════════════════════════════════════════
  // EXPERIENCE
  // ═══════════════════════════════════════════════════════════════════
  if (data.experience?.length) {
    section('Professional Experience')
    data.experience.forEach((exp, i) => {
      checkPageBreak(10)
      headRow(exp.title, [exp.company, exp.location].filter(Boolean).join(', '), exp.dates)
      ;(exp.bullets || []).forEach(b => bullet(b))
      if (i < data.experience.length - 1) y += 4
    })
    y += 5
  }

  // ═══════════════════════════════════════════════════════════════════
  // PROJECTS
  // ═══════════════════════════════════════════════════════════════════
  if (data.projects?.length) {
    section('Projects')
    data.projects.forEach((p, i) => {
      checkPageBreak(10)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(...C.dark)
      doc.text(p.name || '', ML, y)
      y += 5
      if (p.technologies) {
        doc.setFont('helvetica', 'italic')
        doc.setFontSize(8.5)
        doc.setTextColor(...C.mid)
        const techLines = doc.splitTextToSize(p.technologies, TW)
        checkPageBreak(techLines.length * 4.2)
        doc.text(techLines, ML, y)
        y += techLines.length * 4.2 + 1
      }
      if (p.description) bullet(p.description)
      if (i < data.projects.length - 1) y += 4
    })
    y += 5
  }

  // ═══════════════════════════════════════════════════════════════════
  // EDUCATION
  // ═══════════════════════════════════════════════════════════════════
  if (data.education?.length) {
    section('Education')
    data.education.forEach((edu, i) => {
      checkPageBreak(10)
      headRow(edu.degree, [edu.institution, edu.location].filter(Boolean).join(', '), edu.dates)
      if (edu.details) paragraph(edu.details, 9)
      if (i < data.education.length - 1) y += 3
    })
    y += 5
  }

  // ═══════════════════════════════════════════════════════════════════
  // CERTIFICATIONS
  // ═══════════════════════════════════════════════════════════════════
  if (data.certifications?.length) {
    section('Certifications')
    data.certifications.forEach(c => bullet(c))
  }

  // ── Footer ─────────────────────────────────────────────────────────
  const totalPages = doc.getNumberOfPages()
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
