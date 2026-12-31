const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
export const remoteReady = Boolean(url && key);

async function call<T>(name: string, body: object): Promise<T> {
  const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key!, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Online session failed (${res.status})`);
  return res.json() as Promise<T>;
}

export interface Session<S, A> { role: 'freelancer' | 'client'; scenarios: S[]; freelancer: A | null; client: A | null }
export const createSession = (scenarios: unknown, answers: unknown) =>
  call<{ owner: string; client: string }>('create_session', { p_scenarios: scenarios, p_answers: answers });
export const viewSession = <S, A>(token: string) => call<Session<S, A> | null>('view_session', { p_token: token });
export const submitClient = (token: string, answers: unknown) => call<boolean>('submit_client', { p_token: token, p_answers: answers });
