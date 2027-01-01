import { useState } from 'react';
import { isDomain, type ProjectType, type Requirement } from '@briefready/shared';
import { countIn, type Block } from './buildModel';

const frame = 'rounded-lg border-2 border-slate-400 bg-white text-slate-900';
const slot = 'rounded border border-dashed border-slate-400 p-3 text-sm';

/** A simple drawing made only from confirmed points. Anything else is an empty slot. */
export default function Preview({ type, blocks, onSelect }: { type: ProjectType; blocks: Block[]; onSelect: (id: string) => void }) {
  const real = blocks.filter(b => b.kind !== 'hole' && b.kind !== 'left_out');
  const find = (category: string) => real.find(b => b.req.category === category)?.req;
  const all = (category: string) => real.filter(b => b.req.category === category).map(b => b.req);
  const part = (r: Requirement, text = r.title) => <button key={r.id} type="button" className={`${slot} text-left hover:bg-slate-100`} onClick={() => onSelect(r.id)}>{text}</button>;

  if (type === 'website' || type === 'mobile_app') return <Screens type={type} real={real} onSelect={onSelect} />;
  if (isDomain(type)) return <Plan real={real} part={part} />;
  const made = all('deliverable');
  if (!made.length) return null;

  if (type === 'video_editing') {
    const ratio = find('ratio'), duration = find('duration');
    const tall = /vertical|9:16/i.test(ratio?.quote ?? ''), square = /1:1/.test(ratio?.quote ?? '');
    return <div className={`${frame} space-y-3 p-4`}>
      <h3 className="font-semibold">Storyboard</h3>
      <div className="flex flex-wrap items-end gap-3">
        {['Start', 'Middle', 'End'].map(x => <div key={x} className={`${slot} flex items-center justify-center text-center ${tall ? 'h-40 w-24' : square ? 'size-32' : 'h-24 w-40'}`}>{x}: scene to be confirmed</div>)}
      </div>
      <div className="flex flex-wrap gap-2">{[...made, ratio, duration].filter(r => !!r).map(r => part(r, r.quote ?? r.description))}{!duration && <span className={slot}>Length: to be confirmed</span>}{!ratio && <span className={slot}>Shape: to be confirmed</span>}</div>
    </div>;
  }
  if (type === 'graphic_design') {
    const concepts = find('concepts'), n = Math.min(countIn(concepts?.quote ?? concepts?.description) ?? 1, 6);
    return <div className={`${frame} space-y-3 p-4`}>
      <h3 className="font-semibold">Asset preview</h3>
      <div className="flex flex-wrap gap-3">{Array.from({ length: n }, (_, i) => <div key={i} className={`${slot} flex size-32 items-center justify-center text-center`}>{concepts ? `Concept ${i + 1}` : made[0].title}: artwork to be confirmed</div>)}</div>
      <div className="flex flex-wrap gap-2">{[...made, ...all('formats')].map(r => part(r, r.quote ?? r.description))}{!concepts && <span className={slot}>Number of concepts: to be confirmed</span>}</div>
    </div>;
  }
  const length = find('length');
  return <div className={`${frame} space-y-3 p-4`}>
    <h3 className="font-semibold">Deliverable outline</h3>
    {made.map(r => {
      const n = countIn(r.quote);
      return <div key={r.id} className="space-y-2">{part(r)}
        <ol className="grid gap-2 sm:grid-cols-2">{Array.from({ length: Math.min(n ?? 1, 12) }, (_, i) => <li key={i} className={slot}>Item {i + 1}: topic to be confirmed{length ? ` (${length.quote ?? length.description})` : ''}</li>)}</ol>
        {(n ?? 0) > 12 && <p className="text-sm">Showing 12 of {n}.</p>}
      </div>;
    })}
  </div>;
}

/** One page for a large project: what, where, how big, and the road from start to finish. */
function Plan({ real, part }: { real: Block[]; part: (r: Requirement, text?: string) => React.ReactNode }) {
  const of = (test: (category: string) => boolean) => real.filter(b => test(b.req.category)).map(b => b.req);
  const said = (r: Requirement) => part(r, r.quote ?? r.description);
  const list = (title: string, items: Requirement[], empty: string) => <div><h4 className="mb-2 text-sm font-medium">{title}</h4><div className="flex flex-wrap gap-2">{items.length ? items.map(said) : <span className={slot}>{empty}: to be confirmed</span>}</div></div>;
  const phases = of(c => c === 'phases')[0], n = Math.min(countIn(phases?.quote ?? phases?.description) ?? 1, 6);
  const start = of(c => c === 'start_date')[0], end = of(c => c === 'timeline' || c === 'deadline');
  return <div className={`${frame} space-y-5 p-4`}>
    <h3 className="font-semibold">Project plan</h3>
    {list('What will be made', of(c => c === 'deliverable'), 'The main result')}
    <div className="grid gap-5 sm:grid-cols-2">{list('Place', of(c => c === 'location'), 'Place')}{list('Size', of(c => c.startsWith('size_')), 'Size')}</div>
    {list('What it includes', of(c => c === 'feature'), 'Parts')}
    <div><h4 className="mb-2 text-sm font-medium">From start to finish</h4>
      <ol className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-stretch">
        <li className={slot}>Start: {start ? said(start) : 'to be confirmed'}</li>
        {Array.from({ length: n }, (_, i) => <li key={i} className={`${slot} flex-1`}>{phases ? `Phase ${i + 1}: work to be confirmed` : 'Phases: to be confirmed'}</li>)}
        <li className={slot}>Finish: {end.length ? end.map(said) : 'to be confirmed'}</li>
      </ol>
    </div>
  </div>;
}

function Screens({ type, real, onSelect }: { type: ProjectType; real: Block[]; onSelect: (id: string) => void }) {
  const pages = real.filter(b => b.kind === 'page');
  const [open, setOpen] = useState(0);
  const page = pages[Math.min(open, pages.length - 1)];
  const features = real.filter(b => b.req.category === 'feature');
  const photos = real.find(b => b.kind === 'photos');
  if (!pages.length && !features.length && !photos) return null;
  return <div className={`${frame} ${type === 'mobile_app' ? 'mx-auto max-w-xs rounded-3xl' : ''}`} aria-label="Preview">
    <div className="flex flex-wrap gap-1 border-b border-slate-300 p-2" role="group" aria-label="Pages">
      {pages.map((b, i) => <button key={b.req.id} type="button" aria-pressed={b === page} className={`rounded px-3 py-1 text-sm ${b === page ? 'bg-slate-900 text-white' : 'hover:bg-slate-100'}`} onClick={() => { setOpen(i); onSelect(b.req.id); }}>{b.req.title}</button>)}
      {!pages.length && <span className="px-2 py-1 text-sm">Pages: to be confirmed</span>}
    </div>
    <div className="space-y-3 p-4">
      {page && <p className={slot}>{page.req.title}: text to be confirmed</p>}
      {photos && <button type="button" className="grid w-full grid-cols-3 gap-2" onClick={() => onSelect(photos.req.id)} aria-label={`Photo slots: ${photos.req.title}`}>{[1, 2, 3].map(i => <span key={i} className="flex h-16 items-center justify-center rounded bg-slate-200 text-xs">Client’s photo</span>)}</button>}
      {features.length > 0 && <>
        <p className="text-sm">Asked for, but the page is not decided:</p>
        <div className="grid gap-2 sm:grid-cols-2">{features.map(b => <button key={b.req.id} type="button" className={`${slot} text-left hover:bg-slate-100`} onClick={() => onSelect(b.req.id)}>
          <strong className="block">{b.req.title}</strong>{b.kind === 'form' ? 'Fields: to be confirmed' : 'Details: to be confirmed'}
        </button>)}</div>
      </>}
    </div>
  </div>;
}
