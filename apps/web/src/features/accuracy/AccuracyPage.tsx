import { Card } from "@/components/ui";
import results from "./results.json";

const show = (v: number | null) => (v === null ? "No cases" : `${v}%`);
const COLUMNS: [string, (r: (typeof results.rows)[number]) => string][] = [
  ["Confirmed: right kind of point", (r) => show(r.rightKind)],
  ["Confirmed: precision", (r) => show(r.confirmedPrecision)],
  ["Confirmed: recall", (r) => show(r.confirmedRecall)],
  ["Parts of messages not found at all", (r) => show(r.nothingFound)],
  ["Unclear: precision", (r) => show(r.unclearPrecision)],
  ["Unclear: recall", (r) => show(r.unclearRecall)],
  ["Missing decisions found", (r) => show(r.missingFound)],
  ["Items with no support", (r) => String(r.invented)],
  ["Average time", (r) => `${r.averageMs} ms`],
];

/** Shows only what the evaluation script saved. Nothing on this page is typed in by hand. */
export function AccuracyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-display text-4xl">How accurate is it?</h1>
      <p className="mt-3 text-muted">
        Measured on {results.testMessages} test messages with {results.testParts} labelled parts, on {results.date}. The messages were made up and labelled for this project, with help from an AI assistant, so real client messages may give different results.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {results.rows.map((row) => (
          <Card key={row.engine}>
            <h2 className="font-display text-xl">{row.engine}</h2>
            <dl className="mt-3 space-y-1 text-sm">
              {COLUMNS.map(([name, value]) => (
                <div key={name} className="flex justify-between gap-3 border-b border-line py-1">
                  <dt className="text-muted">{name}</dt>
                  <dd className="font-medium">{value(row)}</dd>
                </div>
              ))}
            </dl>
          </Card>
        ))}
      </div>
      <Card className="mt-6 space-y-2 text-sm">
        <p><strong>Right kind of point:</strong> of the confirmed points, how many were also sorted correctly, such as a feature and not an exclusion.</p>
        <p><strong>Precision:</strong> of the points marked this way, how many point at words that really have that status. It does not check the kind.</p>
        <p><strong>Recall:</strong> of the points that are really there, how many were found.</p>
        <p><strong>Classifier:</strong> {results.classifierOn ? "on, because it improved these results." : "off. It is switched on only when it improves one status and harms neither."}</p>
        <p><strong>Deep Check:</strong> {results.llm.startsWith("Measured") ? results.llm : "not measured yet, so no number is shown."}</p>
      </Card>
    </div>
  );
}
