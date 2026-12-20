import {
  CheckCircle,
  PersonSimpleWalk,
  SunHorizon,
  UserPlus,
  XCircle,
} from "./icons";
import { useState } from "react";

import { day, Row } from "../model";

export function Attendance({
  staff,
  entries,
  period,
  setPeriod,
  mark,
  add,
}: {
  staff: Row[];
  entries: Row[];
  period: string;
  setPeriod: (v: string) => void;
  mark: (
    email: string,
    date: string,
    status: string,
    existing?: Row,
  ) => Promise<void>;
  add: () => void;
}) {
  const today = day();
  const [selected, select] = useState(today);
  const date = selected.startsWith(period)
    ? selected
    : today.startsWith(period)
      ? today
      : period + "-01";
  const [query, search] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const key = (s: string) => s.trim().toLowerCase();
  const marks = new Map(
    entries
      .filter((r) => r.data.Date === date)
      .map((r) => [key(r.data.Employee), r]),
  );
  const roster = staff
    .filter(
      (r) =>
        (!r.data.Joining || r.data.Joining <= date) &&
        (!r.data.LastDay || date <= r.data.LastDay),
    )
    .sort((a, b) => a.data.Name.localeCompare(b.data.Name));
  const counts = new Map<string, number>();
  for (const r of roster) {
    const email = key(r.data.Email);
    counts.set(email, (counts.get(email) || 0) + 1);
  }
  const visible = roster.filter(({ data: d }) =>
    key([d.Name, d.Department, d.Email].join(" ")).includes(key(query)),
  );
  const states = Array.from(
    counts.keys(),
    (email) => marks.get(email)?.data.Status || "Unmarked",
  );
  return (
    <section className="panel roll">
      <header>
        <div>
          <h2>Daily attendance</h2>
          <p>Tap a status to save. Tap another to correct it.</p>
        </div>
        <input
          type="date"
          aria-label="Attendance date"
          value={date}
          max={today}
          disabled={!!pending}
          onChange={(e) => {
            const v = e.target.value;
            if (v && v <= today) {
              select(v);
              setPeriod(v.slice(0, 7));
              setError("");
            }
          }}
        />
      </header>
      <div className="roll-stats" aria-live="polite">
        {["Present", "Absent", "Unmarked"].map((s) => (
          <div key={s}>
            {s}
            <strong>{states.filter((v) => v === s).length}</strong>
          </div>
        ))}
      </div>
      <p>
        {states.length - states.filter((v) => v === "Unmarked").length} of{" "}
        {states.length} marked · Includes leave and half-days
      </p>
      {!staff.length ? (
        <button className="primary mt-4" onClick={add}>
          <UserPlus /> Add your first employee
        </button>
      ) : !roster.length ? (
        <p>No employees were active on this date.</p>
      ) : (
        <>
          <input
            className="my-4"
            type="search"
            placeholder="Find employee or department"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {!visible.length && <p>No matching employees</p>}
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          {visible.map(({ id, data: d }) => {
            const email = key(d.Email),
              existing = marks.get(email),
              status = existing?.data.Status;
            return (
              <div className="roll-person" key={id}>
                <div>
                  <b>{d.Name}</b>
                  <p>
                    {d.Department || d.Role || d.Email} ·{" "}
                    {pending === email ? "Saving…" : status || "Unmarked"}
                  </p>
                </div>
                {counts.get(email)! > 1 ? (
                  <p>Give each employee a unique email in Employees.</p>
                ) : (
                  <div
                    className="roll-actions"
                    role="group"
                    aria-label={d.Name}
                  >
                    {["Present", "Absent", "Leave", "Half-day"].map((s, i) => (
                      <button
                        key={s}
                        disabled={!!pending}
                        aria-pressed={status === s}
                        onClick={async () => {
                          if (pending || status === s) return;
                          setPending(email);
                          setError("");
                          try {
                            await mark(d.Email, date, s, existing);
                          } catch {
                            setError(
                              "Couldn’t save attendance for " +
                                d.Name +
                                ". Refresh and try again.",
                            );
                          } finally {
                            setPending("");
                          }
                        }}
                      >
                        {
                          [
                            <CheckCircle key="p" />,
                            <XCircle key="a" />,
                            <PersonSimpleWalk key="l" />,
                            <SunHorizon key="h" />,
                          ][i]
                        }
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}
