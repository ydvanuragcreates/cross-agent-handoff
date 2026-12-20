import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import { navigate, usePoll } from "../hooks";
import { useToken } from "../components/Token";
import { Card, ErrorNote, Field } from "../components/ui";

/** One item per non-empty line. */
export const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/**
 * The plan's "manual button": the developer starts a handoff, for an agent
 * with no usage-limit signal or whenever they want to switch. The server
 * captures the real git state; the result waits for approval like any other.
 */
export function NewHandoff() {
  const token = useToken();
  const agents = usePoll(() => api.agents(), [], 0);
  const [source, setSource] = useState("");
  const [objective, setObjective] = useState("");
  const [summary, setSummary] = useState("");
  const [completed, setCompleted] = useState("");
  const [pending, setPending] = useState("");
  const [next, setNext] = useState("");
  const [constraints, setConstraints] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!source && agents.data?.length) setSource((agents.data.find((a) => a.installed) ?? agents.data[0]).agent);
  }, [agents.data, source]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!objective.trim() || !source) return;
    if (!(await token.ensure())) return;
    setBusy(true);
    setError(null);
    try {
      const s = await api.createManual({
        source_agent: source,
        input: {
          objective: objective.trim(),
          summary: summary.trim(),
          completed_tasks: lines(completed),
          pending_tasks: lines(pending),
          next_steps: lines(next),
          constraints: lines(constraints),
        },
      });
      navigate(`/handoffs/${s.handoff_id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        token.clear();
        setError("Your developer token is no longer valid (the server may have restarted). Enter the new one and try again.");
      } else setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <a className="back" href="#/handoffs">
        ← Handoffs
      </a>
      <header className="page-head">
        <div>
          <h1>New handoff</h1>
          <p className="muted">
            Save where an agent stopped so another one can continue. The current git state is captured for you, secrets are
            removed, and nothing is sent until you approve it on the next screen.
          </p>
        </div>
      </header>
      <ErrorNote error={error ?? agents.error} />
      <form onSubmit={submit}>
        <Card>
          <div className="stack">
            <Field label="Agent that was working on it">
              <select className="input" value={source} onChange={(e) => setSource(e.target.value)} required>
                {(agents.data ?? []).map((a) => (
                  <option key={a.agent} value={a.agent}>
                    {a.display_name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Objective">
              <input
                className="input"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="e.g. Add rate limiting to the public API"
                required
                autoFocus
              />
            </Field>
            <Field label="Where it stopped" hint="Optional. A sentence or two on the state of the work.">
              <textarea className="input" rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} />
            </Field>
            <div className="grid-2">
              <Field label="Done so far" hint="One per line.">
                <textarea className="input" rows={4} value={completed} onChange={(e) => setCompleted(e.target.value)} />
              </Field>
              <Field label="Still to do" hint="One per line.">
                <textarea className="input" rows={4} value={pending} onChange={(e) => setPending(e.target.value)} />
              </Field>
              <Field label="Next steps for the next agent" hint="One per line.">
                <textarea className="input" rows={4} value={next} onChange={(e) => setNext(e.target.value)} />
              </Field>
              <Field label="Constraints" hint="One per line, e.g. “don’t change the public API”.">
                <textarea className="input" rows={4} value={constraints} onChange={(e) => setConstraints(e.target.value)} />
              </Field>
            </div>
            <div className="row end">
              <a className="btn btn-ghost" href="#/handoffs">
                Cancel
              </a>
              <button className="btn btn-primary" type="submit" disabled={busy || !objective.trim() || !source}>
                {busy ? "Saving checkpoint…" : "Save checkpoint for review"}
              </button>
            </div>
          </div>
        </Card>
      </form>
    </div>
  );
}
