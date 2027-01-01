import { Link } from '@/components/ui/Link'
import { lazy, Suspense, useState } from 'react'
import { useBrief, type Project } from '../../store'
import { useHandover } from '../analysis/handover'
import { ReadinessDashboard } from '../readiness/Readiness'
import { RepliesPanel } from '../replies/RepliesPanel'
import { RiskRadarDrawer } from '../risk-radar/RiskRadar'
import { BriefEditor } from './BriefEditor'
import { buildBrief } from './buildBrief'
import { ChecklistPanel } from './ChecklistPanel'
import { MessagesPanel } from './MessagesPanel'
import { briefText, checklistText, everythingText, questionsText, type Format } from './exportText'
import { exportPdf, exportWord } from './exportFiles'
import { Button, Card, CopyButton, Empty, Notice, Tabs, inputClass } from './kit'

const DependencyGraph = lazy(() => import('../dependencies/DependencyGraph').then(m => ({ default: m.DependencyGraph })))
type Tab = 'brief' | 'checklist' | 'replies' | 'messages' | 'decisions'

function CopyAndExport({ p }: { p: Project }) {
  const [format, setFormat] = useState<Format>('text'), [busy, setBusy] = useState(''), [note, setNote] = useState('')
  const run = async (name: string, fn: () => Promise<unknown>) => { setBusy(name); setNote(''); try { if (await fn() === 'print') setNote('This brief has letters our PDF font does not support. Choose “Save as PDF” in the print window.') } catch { setNote(`The ${name} file could not be made. Please try again, or copy the text.`) } finally { setBusy('') } }
  return <Card title="Copy or export">
    <label className="text-sm font-medium">Copy as<select className={`${inputClass} mb-3 mt-1 min-h-10`} value={format} onChange={e => setFormat(e.target.value as Format)}><option value="text">Plain text</option><option value="markdown">Markdown</option></select></label>
    <div className="grid grid-cols-2 gap-2"><CopyButton text={() => briefText(p, format)}>Copy brief</CopyButton><CopyButton text={() => checklistText(p, format)}>Copy checklist</CopyButton><CopyButton text={() => questionsText(p)}>Copy questions</CopyButton><CopyButton text={() => everythingText(p, format)}>Copy all</CopyButton>
      <Button disabled={!!busy} onClick={() => run('PDF', () => exportPdf(p))}>{busy === 'PDF' ? 'Making PDF…' : 'Save PDF'}</Button><Button disabled={!!busy} onClick={() => run('Word', () => exportWord(p))}>{busy === 'Word' ? 'Making file…' : 'Save Word file'}</Button></div>
    {note && <div className="mt-3"><Notice>{note}</Notice></div>}
  </Card>
}
function DataControls() {
  const [sure, setSure] = useState(false)
  return <Card title="Your data"><p className="mb-3 text-sm text-slate-600">This project is saved only in this browser.</p>{sure ? <div className="space-y-2"><p className="text-sm">Delete the messages, brief, history and your AI choice? This cannot be undone.</p><div className="flex gap-2"><Button kind="danger" onClick={() => { useHandover.getState().stop(); useHandover.getState().setAlways(false); useBrief.getState().clearAllData() }}>Delete everything</Button><Button onClick={() => setSure(false)}>Keep it</Button></div></div> : <Button kind="danger" onClick={() => setSure(true)}>Delete project</Button>}</Card>
}
export function BriefPage() {
  const p = useBrief(s => s.project), storageError = useBrief(s => s.storageError)
  const [tab, setTab] = useState<Tab>('brief')
  if (!p) return <Empty title="No project yet">Paste a client request on the <Link className="underline" to="/start">Start page</Link>, and the brief will appear here.</Empty>
  const title = buildBrief(p).sections[0].items[0]?.text
  return <><div className="print:hidden">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h1 className="font-display text-3xl">{title ?? 'Project brief'}</h1><p className="text-slate-600">Only confirmed points count. Everything else says “To be confirmed”.</p></div><RiskRadarDrawer /></div>
    {storageError && <div className="mb-4"><Notice tone="red">{storageError}</Notice></div>}
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0"><Tabs label="Brief workspace" value={tab} onChange={setTab} tabs={[{ id: 'brief', label: 'Brief' }, { id: 'checklist', label: 'Checklist' }, { id: 'replies', label: 'Client replies', count: p.contradictions.filter(c => c.state === 'open').length }, { id: 'messages', label: 'Messages' }, { id: 'decisions', label: 'Decisions' }]} />
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="pt-4">
          {tab === 'brief' && <BriefEditor p={p} />}{tab === 'checklist' && <ChecklistPanel p={p} />}{tab === 'replies' && <RepliesPanel p={p} />}{tab === 'messages' && <MessagesPanel p={p} />}
          {tab === 'decisions' && <Suspense fallback={<p role="status" className="py-8 text-center text-slate-600">Loading the map…</p>}><DependencyGraph /></Suspense>}
        </div></div>
      <aside className="space-y-4"><ReadinessDashboard /><CopyAndExport p={p} /><DataControls /></aside>
    </div></div>
    <pre className="hidden whitespace-pre-wrap font-sans text-sm print:block">{everythingText(p, 'text')}</pre></>
}
