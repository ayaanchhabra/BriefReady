import { Link } from "../components/ui/Link";

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="font-display text-3xl">Page not found</h1>
      <p className="mt-3 text-muted">There is no page at this address. Your saved project is not affected.</p>
      <p className="mt-6 flex gap-4 text-sm">
        <Link to="/" className="text-accent underline">Go to Home</Link>
        <Link to="/start" className="text-accent underline">Check a message</Link>
      </p>
    </div>
  );
}
