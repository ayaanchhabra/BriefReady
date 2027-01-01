import type { Project } from '../../store/logic/types'
import { buildBrief, TBC, type BriefSection } from './buildBrief'
import { groupsOf, lineFor } from './exportText'

const none = (s: BriefSection) => (s.key === 'pending' ? 'Nothing is waiting' : s.key === 'questions' ? 'No open questions' : s.key === 'exclusions' ? 'Nothing has been excluded' : TBC)
type Line = { text: string; sub?: string }
function pages(p: Project): { title: string; lines: Line[] }[] {
  return [
    ...buildBrief(p).sections.map(s => ({ title: s.title, lines: s.items.length ? s.items.map((i): Line => ({ text: lineFor(i), sub: i.quote && i.status === 'confirmed' ? `${i.source}: “${i.quote}”` : undefined })) : [{ text: none(s) }] })),
    ...groupsOf(p).filter(([g]) => g !== 'clarification').map(([g, title]) => ({ title: `Checklist: ${title}`, lines: p.checklist.filter(i => i.group === g).map(i => ({ text: `[${i.done ? 'x' : ' '}] ${i.text}${i.proposed ? ' (proposed, not agreed yet)' : ''}` })) })).filter(s => s.lines.length),
  ]
}
const titleOf = (p: Project) => p.edits.title?.trim() || 'Project brief'
/** Windows and Mac do not allow these characters in a file name. */
const fileName = (p: Project, type: string) => `${(p.edits.title?.trim() ? `${p.edits.title.trim()} brief` : 'BriefReady brief').replace(/[\\/:*?"<>|\n]+/g, ' ').replace(/\s+/g, ' ').slice(0, 80).trim()}.${type}`
const save = (blob: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
const plain = (s: string) => s.replace(/₹\s?/g, 'Rs. ').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...')

/** jsPDF's built-in fonts only cover Latin letters. For Hindi, emoji and others, the browser's own "Save as PDF" is used. */
export async function exportPdf(p: Project): Promise<'saved' | 'print'> {
  const data = pages(p)
  if (/[^\u0000-\u00ff]/.test(plain(JSON.stringify(data)))) { window.print(); return 'print' }
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'pt', format: 'a4' }), left = 56, width = 483
  let y = 72
  const write = (text: string, size: number, bold: boolean, colour: number, indent = 0, gap = 4) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(colour)
    for (const line of doc.splitTextToSize(plain(text), width - indent) as string[]) { if (y > 780) { doc.addPage(); y = 64 } doc.text(line, left + indent, y); y += size * 1.35 }
    y += gap
  }
  write(titleOf(p), 24, true, 20, 0, 10)
  for (const s of data) {
    if (y > 720) { doc.addPage(); y = 64 }
    y += 8; write(s.title, 13, true, 20)
    for (const l of s.lines) { write(l.text, 11, false, 40, 0, l.sub ? 0 : 4); if (l.sub) write(l.sub, 9.5, false, 95, 12) }
  }
  doc.setProperties({ title: titleOf(p) })
  doc.save(fileName(p, 'pdf'))
  return 'saved'
}
export async function exportWord(p: Project) {
  const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx')
  const children = [new Paragraph({ text: titleOf(p), heading: HeadingLevel.TITLE }), ...pages(p).flatMap(s => [
    new Paragraph({ text: s.title, heading: HeadingLevel.HEADING_2, spacing: { before: 240 } }),
    ...s.lines.flatMap(l => [new Paragraph({ children: [new TextRun(l.text)] }), ...(l.sub ? [new Paragraph({ indent: { left: 360 }, children: [new TextRun({ text: l.sub, italics: true, color: '555555', size: 19 })] })] : [])]),
  ])]
  save(await Packer.toBlob(new Document({ title: titleOf(p), sections: [{ children }] })), fileName(p, 'docx'))
}
