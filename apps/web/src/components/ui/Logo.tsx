/** The BriefReady mark: a client's message with a tick. The same drawing is in public/favicon.svg. */
export function Logo({ size = 28 }: { size?: number }) {
  return <img src="/favicon.svg" alt="" width={size} height={size} className="shrink-0" />;
}
