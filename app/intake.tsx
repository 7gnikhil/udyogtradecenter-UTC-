"use client";
import { useState } from "react";
import { LockKeyhole, Plus, Sparkles, X } from "lucide-react";
import { goals, industries, questions, validCategory } from "../industries";
import { Row, money } from "../model";

export const intake = "Business check-in";
type Extra = { label: string; value: string };
function extras(value: string): Extra[] {
  try {
    const a = JSON.parse(value);
    return Array.isArray(a)
      ? a.filter(
          (x) => typeof x?.label === "string" && typeof x.value === "string",
        )
      : [];
  } catch {
    return [];
  }
}
export function Intake({
  rows,
  category,
  save,
}: {
  rows: Row[];
  category: string;

  save: (d: Row["data"]) => Promise<void>;
}) {
  const last = rows[0]?.data;
  const [d, D] = useState<Row["data"]>(
    last || { Industry: category || "", Goal: goals[0] },
  );
  const [extra, E] = useState<Extra[]>(extras(last?.Extra)),
    [ideas, I] = useState<string[]>([]),
    [pending, P] = useState(false),
    [message, M] = useState(""),
    [busy, B] = useState(false),
    [error, S] = useState("");
  const change = (k: string, v: string) => {
    D({ ...d, [k]: v });
    S("");
    if (["Industry", "Goal", "Summary"].includes(k)) {
      I([]);
      M("");
    }
  };
  const prompts = questions(d.Industry, d.Goal);
  async function suggest() {
    P(true);
    M("");
    try {
      const response = await fetch("/api/questions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          category: d.Industry.trim(),
          goal: d.Goal,
          summary: d.Summary || "",
        }),
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      const fresh = result.questions.filter(
        (q: string) => !extra.some((x) => x.label === q),
      );
      I(fresh);
      M(
        !fresh.length
          ? "All suggested questions have been added."
          : result.topics.length
            ? "Matched topics · " + result.topics.join(", ")
            : "General suggestions for your goal",
      );
    } catch {
      M(
        "Suggestions are unavailable right now. The built-in questions and custom fields still work.",
      );
    } finally {
      P(false);
    }
  }
  const metrics = ["Monthly sales", "Monthly expenses"];
  const surplus = (r: Row["data"]) =>
    metrics.every((k) => r[k]?.trim() && Number.isFinite(+r[k]))
      ? +r[metrics[0]] - +r[metrics[1]]
      : null;
  const net = surplus(d),
    previous = last ? surplus(last) : null;
  return (
    <div className="intake">
      <form
        className="panel"
        onSubmit={async (e) => {
          e.preventDefault();
          B(true);
          S("");
          try {
            if (!validCategory(d.Industry.trim()))
              throw Error(
                "Enter a business category using words, up to 80 characters.",
              );
            const data = Object.fromEntries(
              [
                "Industry",
                "Goal",
                "Summary",
                "Period",
                ...metrics,
                ...prompts,
              ].map((k) => [k, d[k]?.trim() || ""]),
            );
            if (extra.some((x) => !x.label.trim()))
              throw Error("Name or remove each custom field.");
            await save({ ...data, Extra: JSON.stringify(extra) });
            S("Check-in saved. You can come back and update your answers.");
          } catch (e: any) {
            S(e.message);
          } finally {
            B(false);
          }
        }}
      >
        <h2>Tell us about your business</h2>
        <p>
          Start with your main activity. Skip any optional questions and return
          later. Each save keeps a dated copy.
        </p>
        <fieldset disabled={pending || busy}>
          <label>
            Industry or business type
            <input
              list="industries"
              required
              maxLength={80}
              placeholder="Choose or type your own"
              value={d.Industry}
              onChange={(e) => change("Industry", e.target.value)}
            />
          </label>
          <datalist id="industries">
            {industries.map((i) => (
              <option key={i} value={i} />
            ))}
          </datalist>
          <label>
            Main goal
            <select
              value={d.Goal}
              onChange={(e) => change("Goal", e.target.value)}
            >
              {goals.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label>
            Short business description
            <textarea
              rows={3}
              maxLength={300}
              placeholder="Example — We rent tractors by the day to farmers in Telangana."
              value={d.Summary || ""}
              onChange={(e) => change("Summary", e.target.value)}
            />
          </label>
          <div className="suggest">
            <h3>
              <Sparkles /> Find follow-up questions
            </h3>
            <p>
              UTC matches your business type, description and goal to suggested
              questions. Choose the ones you want to answer.
            </p>
            <button
              type="button"
              className="link"
              disabled={!validCategory(d.Industry.trim())}
              onClick={suggest}
            >
              {pending ? "Finding questions…" : "Suggest questions"}
            </button>
            <p role="status">{message}</p>
            {ideas.map((q, i) => (
              <button
                type="button"
                key={i}
                onClick={() => {
                  E([...extra, { label: q, value: "" }]);
                  I(ideas.filter((x) => x !== q));
                }}
              >
                <Plus />
                {q}
              </button>
            ))}
          </div>
          <h2>Private answers</h2>
          {prompts.map((q) => (
            <label key={q}>
              {q}
              <input
                value={d[q] || ""}
                maxLength={500}
                onChange={(e) => change(q, e.target.value)}
              />
            </label>
          ))}
          {extra.map((x, i) => (
            <div className="custom" key={i}>
              {(["label", "value"] as const).map((k) => (
                <input
                  aria-label={k === "label" ? "Field name" : "Answer"}
                  key={k}
                  maxLength={500}
                  placeholder={k === "label" ? "Field name and unit" : "Answer"}
                  value={x[k]}
                  onChange={(e) => {
                    E(
                      extra.map((v, j) =>
                        i === j ? { ...v, [k]: e.target.value } : v,
                      ),
                    );
                    S("");
                  }}
                />
              ))}
              <button
                type="button"
                aria-label="Remove field"
                onClick={() => E(extra.filter((_, j) => j !== i))}
              >
                <X />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="link"
            onClick={() => E([...extra, { label: "", value: "" }])}
          >
            <Plus />
            Add custom field
          </button>
          <h2>Monthly figures</h2>
          <label>
            Reporting month
            <input
              type="month"
              value={d.Period || ""}
              required={metrics.some((k) => !!d[k])}
              onChange={(e) => change("Period", e.target.value)}
            />
          </label>
          <div className="grid sm:grid-cols-2 gap-3">
            {metrics.map((k) => (
              <label key={k}>
                {k} (₹)
                <input
                  type="number"
                  min="0"
                  step=".01"
                  value={d[k] || ""}
                  onChange={(e) => change(k, e.target.value)}
                />
              </label>
            ))}
          </div>
          <button className="primary">
            {busy ? "Saving…" : "Save check-in"}
          </button>
          <p role="status">{error}</p>
        </fieldset>
      </form>
      <div>
        <section className="panel">
          <h2>
            <LockKeyhole /> Workspace only
          </h2>
          <p>
            Company heads and platform administrators can see these answers.
            They never appear in the buyer directory.
          </p>
          <h2>Quick review</h2>
          <p>
            {prompts.filter((q) => d[q]?.trim()).length} of {prompts.length}{" "}
            suggested questions answered
          </p>
          {net === null ? (
            <p>Enter monthly sales and expenses to see the difference.</p>
          ) : (
            <>
              <strong className="big">{money(net)}</strong>
              <p>Sales less expenses · {d.Period || "Choose a month"}</p>
              {previous !== null && (
                <p>Change since last save · {money(net - previous)}</p>
              )}
              <p>
                {net < 0
                  ? "Expenses exceed sales. Check your largest costs and unpaid orders."
                  : "Check outstanding customer payments before committing funds."}
              </p>
            </>
          )}
          <h2>Suggested next step</h2>
          <p>
            {
              [
                "List three prospects in your target district and record how they found you.",
                "Compare quotes for your fastest-growing expense using the same quantity and delivery terms.",
                "Sort overdue invoices by due date and follow up on the oldest first.",
                "Compare actual output with available capacity before expanding.",
                "Pick one measurable result and review it at the next check-in.",
              ][goals.indexOf(d.Goal)]
            }
          </p>
        </section>
        <section className="panel">
          <h2>Saved check-ins</h2>
          {!rows.length && <p>Your first saved answers will appear here.</p>}
          {rows.map((r) => (
            <details key={r.id}>
              <summary>
                {r.data.Industry} ·{" "}
                {new Date(r.created_at).toLocaleString("en-IN")}
              </summary>
              {Object.entries(r.data)
                .filter(([k, v]) => k !== "Extra" && v)
                .map(([k, v]) => (
                  <p key={k}>
                    <strong>{k}</strong> · {v}
                  </p>
                ))}
              {extras(r.data.Extra).map((x, i) => (
                <p key={i}>
                  {x.label} · {x.value}
                </p>
              ))}
            </details>
          ))}
        </section>
      </div>
    </div>
  );
}
