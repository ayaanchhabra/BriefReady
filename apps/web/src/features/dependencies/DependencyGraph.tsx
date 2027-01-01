import { useMemo, useState } from 'react'
import { Background, Controls, ReactFlow, type Edge, type Node } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useBrief, type NodeState } from '../../store'
import { textOf, topicsOf, type TopicNode } from '../../store/logic/topics'
import { Button, Card, Empty } from '../brief/kit'

const STATES: [NodeState, string][] = [['required', 'Required'], ['not_required', 'Not required'], ['later', 'Discuss later'], ['unsure', 'Unsure']]
const LOOK: Record<NodeState | 'open', string> = { required: 'var(--confirmed)', not_required: 'var(--missing)', later: 'var(--unclear)', unsure: 'var(--unclear)', open: 'var(--muted)' }
type Pick = { requirementId: string; feature: string; node: TopicNode & { key: string } }

export function DependencyGraph() {
  const p = useBrief(s => s.project), [picked, setPicked] = useState<string | null>(null)
  const features = useMemo(() => (p?.requirements ?? []).filter(r => r.status !== 'missing' && r.category !== 'exclusion').flatMap(r => topicsOf(textOf(r)).map(t => ({ r, t }))), [p?.requirements])
  if (!p) return null
  if (!features.length) return <Empty title="Nothing to map yet">When the client asks for something like payments, booking, login or a contact form, the decisions behind it appear here.</Empty>
  const info = new Map<string, Pick>(), nodes: Node[] = [], edges: Edge[] = []
  let y = 0
  for (const { r, t } of features) {
    const root = `${r.id}:${t.key}`, height = t.nodes.length * 64
    nodes.push({ id: root, position: { x: 0, y: y + height / 2 - 32 }, data: { label: r.title }, sourcePosition: 'right' as Node['sourcePosition'], selectable: false, style: { background: 'var(--accent-strong)', color: '#fff', border: 0, borderRadius: 10, width: 170, fontSize: 14, fontWeight: 600 } })
    t.nodes.forEach((n, i) => {
      const key = `${t.key}.${n.key}`, id = `${r.id}:${key}`, state = (p.dependencies[id] ?? 'open') as NodeState | 'open'
      info.set(id, { requirementId: r.id, feature: r.title, node: { ...n, key } })
      nodes.push({ id, position: { x: 260, y: y + i * 64 }, data: { label: <><div>{n.label}</div><div style={{ fontSize: 12, color: LOOK[state] }}>{state === 'open' ? 'Potential' : STATES.find(s => s[0] === state)![1]}</div></> }, targetPosition: 'left' as Node['targetPosition'], ariaLabel: `${n.label}, ${state}`, style: { width: 190, borderRadius: 10, fontSize: 14, padding: 6, background: 'var(--card)', color: 'var(--ink)', borderColor: id === picked ? 'var(--accent)' : LOOK[state], borderWidth: id === picked ? 2 : 1, borderStyle: state === 'open' ? 'dashed' : 'solid', opacity: state === 'not_required' ? 0.6 : 1 } })
      edges.push({ id: `e:${id}`, source: root, target: id, style: { stroke: 'var(--muted)' } })
    })
    y += height + 28
  }
  const now = picked ? info.get(picked) : undefined
  return <Card title="Decisions behind each feature">
    <p className="-mt-2 mb-3 text-sm text-slate-600">Choose a box to say whether it matters. Nothing here becomes confirmed until the client agrees.</p>
    <div className="h-[26rem] rounded-lg border border-slate-200"><ReactFlow nodes={nodes} edges={edges} fitView fitViewOptions={{ maxZoom: 1 }} minZoom={0.3} nodesDraggable={false} nodesConnectable={false} preventScrolling={false} onNodeClick={(_, n) => info.has(n.id) && setPicked(n.id)} onSelectionChange={s => { const id = s.nodes[0]?.id; if (id && info.has(id)) setPicked(id) }}><Background color="var(--line)" /><Controls showInteractive={false} /></ReactFlow></div>
    <div className="mt-3 min-h-24 rounded-lg bg-slate-50 p-4" aria-live="polite">{now && picked ? <><p className="font-medium">{now.feature}: {now.node.label}</p><p className="mb-3 text-sm text-slate-700">{now.node.question}</p><div className="flex flex-wrap gap-2">{STATES.map(([s, label]) => <Button key={s} aria-pressed={p.dependencies[picked] === s} kind={p.dependencies[picked] === s ? 'primary' : 'plain'} onClick={() => useBrief.getState().setDependency(now.requirementId, now.node, s)}>{label}</Button>)}</div>{p.dependencies[picked] && p.dependencies[picked] !== 'not_required' && <p className="mt-2 text-sm text-slate-600">This question is now in your list for the client.</p>}</> : <p className="text-sm text-slate-600">No box chosen yet.</p>}</div>
  </Card>
}
