import { Link } from "react-router-dom";
import { Card } from "@/components/ui";

export function PlaceholderPage({ owner, title }: { owner: string; title: string }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <Card>
        <h1 className="font-display text-3xl">{title}</h1>
        <p className="mt-3 text-muted">
          This route is wired so refresh and deep links work. The screen itself is owned by {owner}. Analysis and landing are ready in Person B’s folders.
        </p>
        <Link to="/analysis" className="mt-4 inline-block text-sm text-accent">
          Back to analysis
        </Link>
      </Card>
    </div>
  );
}
