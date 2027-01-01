// Small building blocks so these screens run alone. Swap for Person B's components/ui when they are merged.
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import type { Status } from '@briefready/shared'
import { Check, CircleDashed, CircleHelp, PencilLine, X } from 'lucide-react'

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ')
type Kind = 'primary' | 'plain' | 'quiet' | 'danger'
const KIND: Record<Kind, string> = {
  primary: 'bg-strong text-[#fff] hover:opacity-90', plain: 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50',
  quiet: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900', danger: 'border border-red-300 bg-white text-red-700 hover:bg-red-50',
}
export const Button = ({ kind = 'plain', className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: Kind }) =>
  <button type="button" {...rest} className={cx('inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45', KIND[kind], className)} />

export const Card = ({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) =>
  <section className={cx('rounded-xl border border-slate-200 bg-white p-5', className)}>
    {(title || action) && <div className="mb-3 flex flex-wrap items-center justify-between gap-2">{title && <h2 className="text-base font-semibold text-slate-900">{title}</h2>}{action}</div>}
    {children}
  </section>

const LOOK = {
  confirmed: ['Confirmed', 'bg-emerald-50 text-emerald-800', Check], unclear: ['Unclear', 'bg-amber-50 text-amber-800', CircleHelp],
  missing: ['Missing', 'bg-red-50 text-red-700', CircleDashed], manual: ['Added by you', 'bg-slate-100 text-slate-700', PencilLine],
} as const
export function StatusBadge({ status, label }: { status: Status | 'manual'; label?: string }) {
  const [text, look, Icon] = LOOK[status]
  return <span className={cx('inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium', look)}><Icon size={12} aria-hidden />{label ?? text}</span>
}
export const Tag = ({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'red' | 'amber' | 'green' }) =>
  <span className={cx('inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium', { slate: 'bg-slate-100 text-slate-700', red: 'bg-red-50 text-red-700', amber: 'bg-amber-50 text-amber-800', green: 'bg-emerald-50 text-emerald-800' }[tone])}>{children}</span>
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) =>
  <div className="rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center"><p className="font-medium text-slate-800">{title}</p>{children && <div className="mx-auto mt-1 max-w-md text-sm text-slate-600">{children}</div>}</div>
export const Notice = ({ tone = 'amber', children }: { tone?: 'amber' | 'red'; children: ReactNode }) =>
  <div role="status" className={cx('rounded-lg px-4 py-3 text-sm', tone === 'red' ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-900')}>{children}</div>
export const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-500 sm:text-sm'

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (t: T) => void; label: string }) {
  const move = (e: React.KeyboardEvent, i: number) => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!by) return
    const next = tabs[(i + by + tabs.length) % tabs.length]; onChange(next.id)
    ;(e.currentTarget.parentElement?.children[tabs.indexOf(next)] as HTMLElement)?.focus()
  }
  return <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-slate-200">
    {tabs.map((t, i) => <button key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={t.id === value} aria-controls={`panel-${t.id}`} tabIndex={t.id === value ? 0 : -1} onClick={() => onChange(t.id)} onKeyDown={e => move(e, i)}
      className={cx('min-h-11 shrink-0 border-b-2 px-3 text-sm font-medium', t.id === value ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-600 hover:text-slate-900')}>{t.label}{!!t.count && <span className="ml-1.5 text-slate-500">{t.count}</span>}</button>)}
  </div>
}
export function Drawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId()
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  return <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose() }} className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-lg overflow-y-auto bg-white p-0 text-ink backdrop:bg-[#000]/50">
    <div className="p-5"><div className="mb-4 flex items-center justify-between gap-3"><h2 id={id} className="text-lg font-semibold">{title}</h2><Button kind="quiet" aria-label="Close" onClick={onClose}><X size={18} /></Button></div>{open && children}</div>
  </dialog>
}
/** Text that turns into an input when you click Edit. Enter saves, Escape cancels. */
export function EditableText({ value, onSave, label, placeholder, className, canClear }: { value: string; onSave: (v: string) => void; label: string; placeholder?: string; className?: string; canClear?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null)
  const cancelled = useRef(false)
  if (draft === null) return <span className={cx('group inline-flex min-w-0 items-start gap-1', className)}><span className="min-w-0 break-words">{value || <span className="text-slate-500">{placeholder}</span>}</span><button type="button" aria-label={`Edit ${label}`} onClick={() => { cancelled.current = false; setDraft(value) }} className="-my-1 shrink-0 rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><PencilLine size={14} /></button></span>
  const done = () => { if (!cancelled.current && (draft.trim() || canClear) && draft.trim() !== value) onSave(draft.trim()); setDraft(null) }
  return <input autoFocus aria-label={label} className={inputClass} value={draft} onChange={e => setDraft(e.target.value)} onBlur={done} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { cancelled.current = true; e.currentTarget.blur() } }} />
}
export function CopyButton({ text, children, kind }: { text: () => string; children: ReactNode; kind?: Kind }) {
  const [state, setState] = useState<'idle' | 'ok' | 'failed'>('idle')
  useEffect(() => { if (state === 'idle') return; const t = setTimeout(() => setState('idle'), 1800); return () => clearTimeout(t) }, [state])
  const copy = async () => {
    try { await navigator.clipboard.writeText(text()); setState('ok') }
    catch {
      const a = document.createElement('textarea'); a.value = text(); document.body.append(a); a.select()
      setState(document.execCommand('copy') ? 'ok' : 'failed'); a.remove()
    }
  }
  return <Button kind={kind} onClick={copy}><span aria-live="polite">{state === 'ok' ? 'Copied' : state === 'failed' ? 'Copy failed' : children}</span></Button>
}
export const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
export function AddLine({ label, placeholder, onAdd }: { label: string; placeholder: string; onAdd: (t: string) => void }) {
  const [text, setText] = useState('')
  return <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); if (text.trim()) { onAdd(text); setText('') } }}><input aria-label={label} className={inputClass} placeholder={placeholder} value={text} onChange={e => setText(e.target.value)} /><Button type="submit" disabled={!text.trim()}>Add</Button></form>
}
