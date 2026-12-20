"use client";
import {
  ArrowRight,
  ArrowSquareOut,
  ArrowUpRight,
  Bell,
  CalendarDays,
  ChevronDown,
  ChevronsUpDown,
  Download,
  Globe,
  LogOut,
  PanelLeft,
  Plus,
  Printer,
  Search,
  SectionIcon,
  Trash,
  X,
} from "./icons";
import { Brand } from "./brand";
import { useEffect, useState, useRef } from "react";
import { createClient } from "@supabase/supabase-js";

import {
  Row,
  fields,
  blank,
  month,
  day,
  money,
  tax,
  total,
  gstSummary,
  statuses,
  web,
} from "../model";
import { Intake, intake } from "./intake";
import { industries } from "../industries";
import { Welcome, Login } from "./welcome";
import { Operations, modules, tools } from "./operations";
import { accounts, validateOperation } from "../operations";
import { Trade, trade } from "./trade";
import { docs, inventory, lots } from "../operations";
import { Pay } from "./pay";
import { rateFor } from "../payroll";
import { Attendance } from "./attendance";
import { Dashboard } from "./dashboard";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Read only the error code before Supabase consumes the callback fragment.
const callback =
  typeof window === "undefined"
    ? ""
    : (() => {
        const fragment = new URLSearchParams(location.hash.slice(1));
        if (!fragment.has("error") && !fragment.has("error_code")) return "";
        return fragment.get("error_code") === "otp_expired"
          ? "This email link has expired or was already used. Request a fresh link below and open only the newest email."
          : "Sign-in wasn’t completed. Try again or request an email link.";
      })();
const db = url
  ? createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
const groups = [
  ["", "Dashboard", "Analytics", intake],
  [
    "Company",
    trade,
    "Employees",
    "Attendance",
    "Sales",
    "Expenses",
    "GST filings",
  ],
  [
    "Website",
    "Profile",
    "Portfolio",
    "Services",
    "Gallery",
    "News",
    "Jobs",
    "Enquiries",
    "Applications",
  ],
  ["Operations", ...modules],
  ["Administration", "Team", "Audit log", "Companies"],
];
const sales = ["Invoices", "Customers", "Quotations", "Payments"];
const empty = {
  id: "",
  kind: "",
  company_id: "",
  created_at: "",
  data: {} as Row["data"],
};
const download = (blob: Blob, name: string) => {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
};
async function api(f: FormData) {
  const res = await fetch("/api/action", {
    method: "POST",
    body: f,
    headers: {
      Authorization:
        "Bearer " + (await db?.auth.getSession())?.data.session?.access_token,
    },
  });
  const result = await res.json();
  if (result.error) throw Error(result.error);
  return result;
}
function local(key: string, fallback: any) {
  return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
}
const linkHelp =
  "Use lowercase English letters, numbers and hyphens. Add your street address later in Profile.";
const validLink = (s: string) =>
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length <= 80;
function suggestLink(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 80)
    .replace(/^-|-$/g, "");
}
export default function Home() {
  const [loadFailed, showRetry] = useState(false);
  const [former, setFormer] = useState(false);
  const [title, setTitle] = useState("");
  const [customLink, setCustomLink] = useState<string | null>(null);
  const [registrationError, setRegistrationError] = useState("");
  const suggested = suggestLink(title);
  const link = customLink ?? suggested;

  const [companies, C] = useState<(typeof blank)[]>([]),
    [c, choose] = useState(blank),
    [rows, R] = useState<Row[]>([]),
    [page, P] = useState("Dashboard"),
    [q, Q] = useState(""),
    [period, M] = useState(month()),
    [modal, B] = useState(""),
    [item, I] = useState(empty),
    [msg, S] = useState(""),
    [open, O] = useState(false),
    [ready, A] = useState(false),
    [site, W] = useState(false),
    [user, U] = useState(""),
    [role, L] = useState("Head"),
    [admin, H] = useState(!db),
    [preview, V] = useState(false),
    [busy, Z] = useState(false);
  const id = c.company_id,
    kind = item.kind,
    d = item.data;
  const list = (k: string) => rows.filter((r) => r.kind === k);
  const workspace = useRef(id);
  useEffect(() => {
    workspace.current = id;
  }, [id]);
  const profile = list("Profile")[0]?.data;
  const name = profile?.Name || c.name;
  const can = (k: string) =>
    role === "Head"
      ? k !== "Companies" || admin
      : role === "Editor"
        ? [
            ...web,
            "Applications",
            "Enquiries",
            "Attendance",
            "Expenses",
          ].includes(k)
        : ["Viewer", "Accountant"].includes(role)
          ? [...sales, "Sales", "GST filings", "Expenses"].includes(k)
          : k === "Attendance";
  function go(k: string) {
    P(k === "Sales" ? "Invoices" : k);
    Q("");
    B("");
    O(false);
    window.scrollTo(0, 0);
  }
  async function commitTrade(batch: Row[]) {
    if (
      role !== "Head" ||
      !batch.length ||
      batch.some((x) => x.company_id !== id)
    )
      throw Error("Invalid workspace.");
    const merged = [...batch, ...rows];
    const items = inventory(merged);
    if (
      new Set(items.map((i) => i.SKU.toLowerCase())).size !== items.length ||
      lots(merged).some((x) => x.qty < 0)
    )
      throw Error("Duplicate SKU or insufficient stock.");
    const numbers = merged
      .filter((r) => docs.includes(r.kind))
      .map((r) => JSON.stringify([r.kind, r.data.Number]));
    if (new Set(numbers).size !== numbers.length)
      throw Error("Duplicate document number.");
    if (db) {
      await db.from("entries").insert(batch).throwOnError();
      if (workspace.current === id) R((old) => [...batch, ...old]);
    } else persist(merged);
  }
  function edit(r: Row) {
    if (
      role === "Head" &&
      ((r.kind === "Invoices" && r.data.Lines) ||
        docs.slice(1).includes(r.kind) ||
        ["Print settings", "Government receipt"].includes(r.kind))
    ) {
      I(r);
      go(trade);
      return;
    }

    if (r.kind === intake) return go(intake);
    if (["Viewer", "Employee"].includes(role)) return;
    I(r);
    B(r.kind === "Employees" && r.id ? "Employee dashboard" : "edit");
    V(false);
  }
  function add(k: string, data: Row["data"] = {}) {
    if (k === "Profile" && profile) return edit(list(k)[0]);
    edit({
      ...empty,
      kind: k,
      company_id: id,
      data: {
        ...Object.fromEntries(
          fields[k]
            .split(" ")
            .map((key) => [
              key,
              options(k, key)?.[0] ||
                (["Date", "Joining", "Due"].includes(key)
                  ? day()
                  : key === "GST"
                    ? "18"
                    : key === "Period"
                      ? period
                      : ""),
            ]),
        ),
        ...data,
      },
    });
  }
  function options(k: string, key: string) {
    if (key === "Direction") return ["In", "Out"];
    if (key === "Stage") return ["Planned", "In progress", "Completed"];
    if (key === "Debit" || key === "CreditAccount") return ["", ...accounts];
    if (
      (key === "SKU" && k === "Stock movements") ||
      (["Material", "Product"].includes(key) && k === "Manufacturing")
    )
      return ["", ...list("Inventory").map((r) => r.data.SKU)];

    if (key === "Status")
      return web.includes(k)
        ? ["Draft", "Published"]
        : k === "Enquiries"
          ? statuses
          : k === "Attendance"
            ? ["Present", "Absent", "Leave", "Half-day"]
            : k === "Applications"
              ? ["New", "Shortlisted", "Hired", "Rejected"]
              : ["Pending", "Filed"];
    if (key === "Role" && k === "Team")
      return admin
        ? ["Head", "Editor", "Employee", "Accountant", "Viewer"]
        : ["Editor", "Employee", "Accountant", "Viewer"];
    if (key === "Supply") return ["Local", "Interstate"];
    if (key === "Credit") return ["No", "Yes"];
    if (key === "Invoice")
      return ["", ...list("Invoices").map((r) => r.data.Number)];
    if (key === "Customer")
      return ["", ...list("Customers").map((r) => r.data.Name)];
    if (key === "Employee" && role === "Head")
      return ["", ...list("Employees").map((r) => r.data.Email)];
    if (key === "Return") return ["GSTR-1", "GSTR-3B"];
  }
  const fail = (e: any) => {
    S(e.message || String(e));
    A(true);
  };
  async function load(target?: typeof c) {
    const slug = new URLSearchParams(location.search).get("site");
    W(!!slug);
    if (!db) {
      const cs = local("companies", []),
        co =
          target ||
          cs.find((x: typeof c) => x.slug === slug) ||
          cs.find((x: typeof c) => x.company_id === localStorage.active) ||
          cs[0] ||
          blank;
      if (slug && co.slug !== slug) throw Error("Company unavailable");
      choose(co);
      C(cs);
      R(local(co.company_id, []));
      U("Owner");
      A(true);
      return;
    }
    if (slug) {
      let f = new FormData();
      f.set("slug", slug);
      f.set("kind", "site");
      let res = await api(f);
      R(res.data);
      choose(res.c);
      A(true);
      return;
    }
    const {
      data: { user },
      error: authError,
    } = await db.auth.getUser();
    if (
      authError &&
      (authError.name === "AuthRetryableFetchError" ||
        authError.status >= 500 ||
        authError.status === 429)
    )
      throw authError;
    if (!user) {
      A(true);
      return;
    }
    const owner = user.app_metadata.platform === "admin";
    H(owner);
    const cs = (await db.from("companies").select().throwOnError()).data!;
    const co =
      target || cs.find((x) => x.company_id === localStorage.active) || cs[0];
    if (!co) {
      U(user.email!);
      A(true);
      return;
    }
    const members = (
      await db
        .from("members")
        .select()
        .eq("company_id", co.company_id)
        .throwOnError()
    ).data!;
    const role = owner
      ? "Head"
      : members.find((m) => m.email === user.email?.toLowerCase())?.role;
    let data: Row[] = [];
    for (let i = 0; ; i += 500) {
      const chunk = (
        await db
          .from("entries")
          .select()
          .eq("company_id", co.company_id)
          .order("created_at", { ascending: false })
          .order("id")
          .range(i, i + 499)
          .throwOnError()
      ).data!;
      data.push(...chunk);
      if (chunk.length < 500) break;
    }
    const hist =
      role === "Head"
        ? (
            await db
              .from("audit")
              .select()
              .eq("company_id", co.company_id)
              .order("created_at", { ascending: false })
              .limit(200)
              .throwOnError()
          ).data!
        : [];
    R([
      ...data,
      ...members.map((m) => ({
        ...empty,
        id: m.email,
        kind: "Team",
        data: { Email: m.email, Role: m.role },
      })),
      ...hist.map((a, i) => ({
        ...empty,
        id: "h" + i,
        kind: "Audit log",
        data: {
          Action: a.action,
          Target: a.target,
          Actor: a.actor || "Public",
          Time: a.created_at,
        },
      })),
    ]);
    L(role);
    if (role !== "Head")
      go(
        role === "Employee"
          ? "Attendance"
          : role === "Editor"
            ? "Enquiries"
            : "Invoices",
      );
    C(cs);
    choose(co);
    U(user.email!);
    A(true);
  }
  useEffect(() => {
    if (callback)
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search,
      );
    load().catch(() => {
      showRetry(true);
      A(true);
    });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") B("");
      if ((e.metaKey || e.ctrlKey) && e.key === "k" && !site) {
        e.preventDefault();
        Q("");
        B("Search");
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [site]);
  useEffect(() => {
    if (!db || !ready || loadFailed) return;
    // An email link may open in another tab. Never leave the previous user's data visible.
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((event, session) => {
      if (
        (event === "SIGNED_IN" &&
          session?.user.email &&
          session.user.email !== user) ||
        (event === "SIGNED_OUT" && user)
      )
        location.reload();
    });
    return () => subscription.unsubscribe();
  }, [ready, user, loadFailed]);
  function persist(next: Row[]) {
    localStorage.setItem(id, JSON.stringify(next));
    R(next);
  }
  async function markAttendance(
    email: string,
    date: string,
    status: string,
    existing?: Row,
  ) {
    if (role !== "Head" || (existing && existing.company_id !== id))
      throw Error("Company head required");
    const data = {
      Employee: existing?.data.Employee || email,
      Date: date,
      Status: status,
    };
    const row = { company_id: id, kind: "Attendance", data };
    if (db) {
      const table = db.from("entries");
      const { data: saved } = await (
        existing
          ? table
              .update({ data })
              .eq("company_id", id)
              .eq("kind", "Attendance")
              .eq("id", existing.id)
          : table.insert(row)
      )
        .select()
        .single()
        .throwOnError();
      R((old) =>
        workspace.current !== id
          ? old
          : [saved, ...old.filter((r) => r.id !== saved.id)],
      );
    } else {
      const now = new Date().toISOString();
      persist([
        {
          ...row,
          id: existing?.id || crypto.randomUUID(),
          created_at: existing?.created_at || now,
        },
        {
          ...empty,
          id: crypto.randomUUID(),
          company_id: id,
          kind: "Audit log",
          data: {
            Action: "Saved Attendance",
            Actor: user,
            Target: email,
            Time: now,
          },
        },
        ...rows.filter((r) => r.id !== existing?.id),
      ]);
    }
  }
  async function saveCheckin(data: Row["data"]) {
    if (role !== "Head") throw Error("Company head required");
    const row = { kind: intake, company_id: id, data };
    if (db) {
      const { data: saved } = await db
        .from("entries")
        .insert(row)
        .select()
        .single()
        .throwOnError();
      R((old) => [saved, ...old]);
    } else
      persist([
        {
          ...row,
          id: crypto.randomUUID(),
          created_at: new Date().toISOString(),
        },
        ...rows,
      ]);
  }
  async function save(
    f: FormData,
    remove = false,
    publish = false,
    changes = d,
  ) {
    Z(true);
    try {
      const data = { ...changes };
      if (kind === "Invoices" && data.Lines)
        throw Error("Use Billing & stock for counter invoices.");

      if (modules.includes(kind)) {
        if (data.SKU) data.SKU = data.SKU.trim();
        validateOperation(rows, { ...item, data }, remove);
      }
      if (kind === "Employees") {
        data.Email = data.Email.trim().toLowerCase();
        if (
          list("Employees").some(
            (r) =>
              r.id !== item.id && r.data.Email.toLowerCase() === data.Email,
          )
        )
          throw Error("Use a unique email for each employee.");
      }
      if (["Gallery", "Portfolio"].includes(kind) && !data.Image)
        throw Error("Choose an image first");
      if (publish) data.Status = "Published";
      const file = f.get("File");
      if (file instanceof File && file.size) {
        if (file.size > 4000000) throw Error("Maximum attachment size is 4 MB");
        if (!db)
          data.File = await new Promise<string>((resolve, reject) => {
            const a = new FileReader();
            a.onload = () => resolve(String(a.result));
            a.onerror = reject;
            a.readAsDataURL(file);
          });
        else if (!site) {
          data.File = id + "/" + kind + "/" + crypto.randomUUID();
          await db.storage
            .from("private")
            .upload(data.File, file)
            .then(({ error }) => {
              if (error) throw error;
            });
        }
      }
      let message = site
        ? "Submitted"
        : remove
          ? "Deleted"
          : publish
            ? "Published"
            : "Saved";
      if (site && db) {
        f.set("slug", c.slug);
        f.set("kind", kind);
        message = (await api(f)).message;
      } else if (kind === "Companies") {
        if (!validLink(data.Slug)) throw Error(linkHelp);
        let co = {
          ...blank,
          company_id: crypto.randomUUID(),
          name: data.Name,
          slug: data.Slug,
        };
        if (companies.some((x) => x.slug === co.slug))
          throw Error("Slug already taken");
        if (db)
          co = (
            await db
              .from("companies")
              .insert({ name: data.Name, slug: data.Slug })
              .select()
              .single()
              .throwOnError()
          ).data!;
        else {
          localStorage.companies = JSON.stringify([...companies, co]);
        }
        localStorage.active = co.company_id;
        go("Team");
        await load(co);
      } else if (db) {
        if (kind === "Team") {
          if (remove)
            await db
              .from("members")
              .delete()
              .eq("company_id", id)
              .eq("email", data.Email)
              .throwOnError();
          else {
            f.set("kind", "invite");
            f.set("slug", c.slug);
            f.set("email", data.Email);
            f.set("role", data.Role);
            message = (await api(f)).message;
          }
        } else {
          const query = db.from("entries");
          await (
            remove
              ? query.delete().eq("id", item.id)
              : item.id
                ? query.update({ data }).eq("id", item.id)
                : query.insert({ company_id: id, kind, data })
          )
            .select()
            .single()
            .throwOnError();
        }
        await load(c);
      } else {
        const rest = rows.filter((r) => r.id !== item.id);
        if (
          rest.some(
            (r) =>
              r.kind === kind &&
              ((kind === "Attendance" &&
                r.data.Date === data.Date &&
                r.data.Employee === data.Employee) ||
                (kind === "Invoices" && r.data.Number === data.Number)),
          )
        )
          throw Error("Duplicate record");
        if (!remove)
          rest.unshift({
            ...item,
            data,
            id: item.id || crypto.randomUUID(),
            created_at: item.created_at || new Date().toISOString(),
          });
        persist([
          {
            ...empty,
            id: crypto.randomUUID(),
            company_id: id,
            kind: "Audit log",
            data: {
              Action: message + " " + kind,
              Actor: user,
              Target: Object.values(data)[0],
              Time: new Date().toLocaleString(),
            },
          },
          ...rest,
        ]);
        if (kind === "Team")
          message = "Demo saved locally. No invitation sent.";
      }
      B("");
      S(message);
    } catch (e) {
      fail(e);
    } finally {
      Z(false);
    }
  }
  async function resize(file: File) {
    try {
      Z(true);
      const img = await createImageBitmap(file),
        canvas = document.createElement("canvas"),
        scale = Math.min(1, 1400 / Math.max(img.width, img.height));
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas
        .getContext("2d")!
        .drawImage(img, 0, 0, canvas.width, canvas.height);
      I({
        ...item,
        data: { ...d, Image: canvas.toDataURL("image/webp", 0.8) },
      });
    } catch {
      S("Choose a valid image");
    } finally {
      Z(false);
    }
  }
  const filtered = (a: Row[]) =>
    a.filter((r) =>
      Object.values(r.data).some((v) =>
        String(v).toLowerCase().includes(q.toLowerCase()),
      ),
    );
  const records = filtered(
    page === "Companies"
      ? companies.map((x) => ({
          ...empty,
          id: x.company_id,
          kind: page,
          data: { Name: x.name, Slug: x.slug },
        }))
      : page === "Employees"
        ? list(page).filter((r) => !!r.data.LastDay === former)
        : list(page),
  ).filter((r) => page !== "Attendance" || r.data.Date.startsWith(period));
  function display(r: Row) {
    const a = { ...r.data };
    if (a.GST) {
      a.Tax = money(tax(a));
      a.Total = money(total(a));
      if (a.Supply === "Local") a.CGST = a.SGST = money(tax(a) / 2);
      if (a.Supply === "Interstate") a.IGST = a.Tax;
    }
    if (r.kind === "Invoices")
      a.Outstanding = money(
        total(a) -
          rows
            .filter(
              (r) =>
                ["Sales return", "Credit note"].includes(r.kind) &&
                r.data.Reference === a.Number,
            )
            .reduce((n, r) => n + total(r.data), 0) -
          list("Payments")
            .filter((p) => p.data.Invoice === a.Number)
            .reduce((n, p) => n + +p.data.Amount, 0),
      );
    if (a.Amount) a.Amount = money(+a.Amount);
    if (r.kind === "Employees") {
      a.Salary = money(rateFor(a, a.LastDay?.slice(0, 7) || month()).salary);
      delete a.PayInputs;
      delete a.Calendar;
      delete a.Rates;
      delete a.BaseSalary;
      if (!a.LastDay) delete a.LastDay;
    }
    delete a.Lines;
    delete a.Image;
    delete a.File;
    return a;
  }
  const keys = Array.from(
    new Set(records.flatMap((r) => Object.keys(display(r)))),
  );
  function csv(a: Row[], title: string) {
    const cols = Array.from(new Set(a.flatMap((r) => Object.keys(display(r)))));
    download(
      new Blob(
        [
          "\ufeff" +
            [cols, ...a.map((r) => cols.map((k) => display(r)[k] || ""))]
              .map((line) =>
                line
                  .map(
                    (v) =>
                      '"' +
                      v.replace(/^[=+@-]/, "'$&").replaceAll('"', '""') +
                      '"',
                  )
                  .join(","),
              )
              .join("\n"),
        ],
        { type: "text/csv" },
      ),
      title + ".csv",
    );
  }
  const customer = list("Customers").find(
    (r) => r.data.Name === d.Customer,
  )?.data;
  const invoice = kind === "Invoices" || kind === "Quotations";
  const periodPicker = (
    <label className="select">
      <CalendarDays />
      {new Date(period + "-10").toLocaleString("en", {
        month: "long",
        year: "numeric",
      })}
      <ChevronDown />
      <select
        aria-label="Month"
        value={period}
        onChange={(e) => M(e.target.value)}
      >
        {Array.from({ length: 60 }, (_, i) => (
          <option key={i}>{month(-i)}</option>
        ))}
      </select>
    </label>
  );
  const notice = msg && (
    <button className="notice" onClick={() => S("")}>
      {msg}
      <X />
    </button>
  );
  if (loadFailed)
    return (
      <Welcome>
        <h2>Couldn’t load your workspace</h2>
        <p>
          Check your connection and retry. You don’t need to request another
          email link.
        </p>
        <button className="orange mt-4" onClick={() => location.reload()}>
          Retry
        </button>
      </Welcome>
    );
  if (
    ready &&
    user &&
    (!id || new URLSearchParams(location.search).get("dashboard") === "new")
  )
    return (
      <Welcome>
        <small>{db ? "EMAIL VERIFIED" : "DEMO WORKSPACE"}</small>
        {db && (
          <>
            <p>Signed in as {user}</p>
            <button
              className="link"
              onClick={async () => {
                await db.auth.signOut({ scope: "local" });
                location.replace("/?dashboard=1");
              }}
            >
              Switch account
            </button>
          </>
        )}
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              name = String(f.get("title")).trim(),
              slug = String(f.get("slug")).trim().toLowerCase();
            if (busy) return;
            if (name.length < 2)
              return setRegistrationError(
                "Enter at least two characters for your company name.",
              );
            if (!validLink(slug)) return setRegistrationError(linkHelp);
            Z(true);
            setRegistrationError("");
            try {
              if (db) {
                localStorage.active = (
                  await db
                    .rpc("register_company", { title: name, handle: slug })
                    .throwOnError()
                ).data;
              } else {
                if (companies.some((x) => x.slug === slug))
                  throw Object.assign(new Error(), { code: "23505" });
                const company_id = crypto.randomUUID();
                localStorage.companies = JSON.stringify([
                  ...companies,
                  { ...blank, name, slug, company_id },
                ]);
                localStorage.active = company_id;
              }
              location.href = "/?dashboard=1";
            } catch (err) {
              Z(false);
              const code =
                err && typeof err === "object" && "code" in err ? err.code : "";
              setRegistrationError(
                code === "23505"
                  ? "That storefront link is taken. Try adding your city or a number."
                  : code === "23514"
                    ? linkHelp
                    : "We couldn't create the workspace. Check your connection and try again.",
              );
            }
          }}
        >
          <h2>List your company for free</h2>
          <p>
            {db
              ? "Publish your profile for manual review."
              : "Local demo only. Use test data."}
          </p>
          <label>
            Company name
            <input
              required
              minLength={2}
              maxLength={120}
              name="title"
              autoComplete="organization"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setRegistrationError("");
              }}
            />
          </label>
          <label>
            Storefront link
            <input
              name="slug"
              value={link}
              maxLength={80}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="your-company"
              aria-describedby="link-hint"
              onChange={(e) => {
                setCustomLink(e.target.value.toLowerCase());
                setRegistrationError("");
              }}
            />
          </label>
          <div id="link-hint" className="link-hint">
            {validLink(link) ? (
              <div>
                {location.host}/?site=<strong>{link}</strong>
              </div>
            ) : null}
            {registrationError === linkHelp
              ? null
              : link && !validLink(link)
                ? linkHelp
                : "We suggest a web link from your company name. Enter your street address later in Profile."}
            {customLink !== null && suggested && link !== suggested && (
              <button
                type="button"
                onClick={() => {
                  setCustomLink(null);
                  setRegistrationError("");
                }}
              >
                Use {suggested}
              </button>
            )}
          </div>
          {registrationError && <p role="alert">{registrationError}</p>}
          <button className="orange" disabled={busy}>
            {busy ? "Creating workspace…" : "Create workspace"}
          </button>
        </form>
        {notice}
      </Welcome>
    );
  async function review(change: Partial<typeof blank>) {
    try {
      if (db)
        await db
          .from("companies")
          .update(change)
          .eq("company_id", id)
          .select()
          .single()
          .throwOnError();
      else
        localStorage.companies = JSON.stringify(
          companies.map((x) => (x.company_id === id ? { ...x, ...change } : x)),
        );
      location.reload();
    } catch (err) {
      fail(err);
    }
  }
  if (site && db && !rows.length && msg) return <center>{msg}</center>;
  if (!ready) return <center>Loading workspace…</center>;
  if (!site && !user && db)
    return (
      <>
        <Login
          client={db}
          callbackError={callback}
          listing={
            new URLSearchParams(location.search).get("dashboard") === "new"
          }
        />
        {notice}
      </>
    );
  const checkin = page === intake && role === "Head";
  const dash = ["Dashboard", "Analytics"].includes(page);
  const pub = (r: Row) => (
    <article key={r.id}>
      {r.data.Image && <img src={r.data.Image} alt="" />}
      <h2>{r.data.Title || r.data.Name}</h2>
      {Object.entries(r.data)
        .filter(
          ([k, v]) => v && !["Image", "Name", "Title", "Status"].includes(k),
        )
        .map(([k, v]) => (
          <p key={k}>
            {k} · {v}
          </p>
        ))}
    </article>
  );
  const quick = [
    "Invoices",
    "Expenses",
    "Enquiries",
    "Portfolio",
    "Employees",
    "Attendance",
    "Customers",
    "Payments",
  ];

  return (
    <>
      {notice}
      {site ? (
        <main className="public">
          <header>
            <h1>{name}</h1>
            <button className="primary" onClick={() => add("Enquiries")}>
              Request a quote
            </button>
          </header>
          {web.map((k) => {
            let items = list(k).filter((r) => r.data.Status === "Published");
            return (
              items.length > 0 && (
                <section className="panel" key={k}>
                  <h2>{k}</h2>
                  <div className="grid md:grid-cols-3 gap-5">
                    {items.map(pub)}
                  </div>
                  {k === "Jobs" && (
                    <button
                      className="primary"
                      onClick={() => add("Applications")}
                    >
                      Apply now
                    </button>
                  )}
                </section>
              )
            );
          })}
        </main>
      ) : (
        <>
          {open && (
            <button className="shade md:hidden" onClick={() => O(false)} />
          )}
          <nav className={open ? "open" : ""}>
            <Brand />
            <button className="company" onClick={() => B("Workspaces")}>
              <i>
                {name
                  .split(" ")
                  .map((x) => x[0])
                  .join("")
                  .slice(0, 2)}
              </i>
              <div>
                {name}
                <small>{db ? "Workspace" : "Demo workspace"}</small>
              </div>
              <ChevronsUpDown />
            </button>
            <div className="links">
              {groups.map(([g, ...items]) => (
                <div key={g}>
                  {g && items.some(can) && <h4>{g}</h4>}
                  {items.map((k) => {
                    return (
                      can(k) && (
                        <button
                          key={k}
                          className={
                            page === k ||
                            (k === "Sales" && sales.includes(page))
                              ? "active"
                              : ""
                          }
                          onClick={() => go(k)}
                        >
                          <SectionIcon name={k} />
                          {k}
                          {k === "Enquiries" && (
                            <small>
                              {
                                list(k).filter((r) => r.data.Status === "New")
                                  .length
                              }
                            </small>
                          )}
                        </button>
                      )
                    );
                  })}
                </div>
              ))}
            </div>
            <a href={"/?site=" + c.slug} target="_blank">
              <Globe />
              View website
              <ArrowUpRight />
            </a>
          </nav>
          <main className={open ? "wide" : ""}>
            <div className="top">
              <button aria-label="Toggle menu" onClick={() => O(!open)}>
                <PanelLeft />
              </button>
              <span>Workspace</span>
              <small>/</small>
              {page}
              <div className="grow" />
              <button
                aria-label="Search workspace"
                className="search"
                onClick={() => {
                  Q("");
                  B("Search");
                }}
              >
                <Search />
                <span>Search anything...</span>
                <kbd>⌘ K</kbd>
              </button>
              <button
                aria-label="Notifications"
                className="bell"
                onClick={() => B("Notifications")}
              >
                <Bell />
                {list("Enquiries").some((r) => r.data.Status === "New") && (
                  <b />
                )}
              </button>
              <button className="avatar" onClick={() => B("Account")}>
                <i>{db ? user.slice(0, 2).toUpperCase() : "UT"}</i>
                <ChevronDown />
              </button>
            </div>
            <div className="body">
              {role === "Head" && (
                <div className="review">
                  <button onClick={() => add("Profile")}>
                    {profile?.Status !== "Published"
                      ? "Complete and publish your profile"
                      : c.approved
                        ? "Listing live"
                        : "Awaiting approval"}{" "}
                    <ArrowRight />
                  </button>
                  {!checkin && (
                    <button onClick={() => go(intake)}>
                      Answer business questions <ArrowRight />
                    </button>
                  )}
                  {admin && profile?.Status === "Published" && (
                    <>
                      <button onClick={() => review({ approved: !c.approved })}>
                        {c.approved ? "Unlist" : "Approve listing"}
                      </button>
                      {["GSTIN", "Udyam"].map((k) => {
                        const key =
                          k === "GSTIN" ? "gst_checked" : "udyam_checked";
                        return (
                          profile[k] && (
                            <button
                              key={k}
                              onClick={() => {
                                if (confirm("Confirm review of " + profile[k]))
                                  review({
                                    [key]:
                                      c[key] === profile[k] ? "" : profile[k],
                                  });
                              }}
                            >
                              {c[key] === profile[k] ? "Revoke" : "Verify"} {k}
                            </button>
                          )
                        );
                      })}
                      <button onClick={() => review({ featured: !c.featured })}>
                        {c.featured ? "Remove feature" : "Feature"}
                      </button>
                    </>
                  )}
                </div>
              )}

              <header className="heading">
                <div>
                  <h1>{page === "Dashboard" ? "Overview" : page}</h1>
                  {page === "Dashboard" && (
                    <p>
                      Welcome back, {user.split(/[ @]/)[0]}. Here’s what’s
                      happening at {name}.
                    </p>
                  )}
                </div>
                <div className="flex gap-3">
                  {(dash ||
                    [
                      "Attendance",
                      "GST filings",
                      "Bank matching",
                      "Ledger",
                      "Journal",
                    ].includes(page)) &&
                    periodPicker}
                  {dash ? (
                    <button className="primary" onClick={() => B("Quick add")}>
                      <Plus />
                      Quick add
                      <ChevronDown />
                    </button>
                  ) : (
                    !checkin &&
                    page !== trade &&
                    !tools.includes(page) &&
                    !["Employee", "Viewer"].includes(role) &&
                    page !== "Audit log" &&
                    !(page === "Attendance" && role === "Head") && (
                      <button className="primary" onClick={() => add(page)}>
                        <Plus />
                        {page === "Profile"
                          ? "Edit profile"
                          : page === "Team"
                            ? "Invite member"
                            : "Add new"}
                      </button>
                    )
                  )}
                </div>
              </header>
              {checkin ? (
                <Intake
                  key={id}
                  category={profile?.Category || ""}
                  rows={list(intake)}
                  save={saveCheckin}
                />
              ) : page === trade && role === "Head" ? (
                <Trade
                  key={id}
                  initial={
                    item.company_id === id && docs.includes(item.kind)
                      ? item
                      : undefined
                  }
                  rows={rows}
                  user={user}
                  id={id}
                  company={name}
                  go={go}
                  commit={commitTrade}
                />
              ) : tools.includes(page) && role === "Head" ? (
                <Operations
                  key={id + page + period}
                  rows={rows}
                  page={page}
                  company={name}
                  period={period}
                  go={go}
                  slug={c.slug}
                />
              ) : dash ? (
                <Dashboard
                  rows={rows}
                  period={period}
                  analytics={page === "Analytics"}
                  go={go}
                  edit={edit}
                />
              ) : (
                <>
                  {page === "Attendance" && role === "Head" && (
                    <Attendance
                      key={id}
                      staff={list("Employees")}
                      entries={list("Attendance")}
                      period={period}
                      setPeriod={M}
                      mark={markAttendance}
                      add={() => add("Employees")}
                    />
                  )}
                  {(modules.includes(page) || page === "GST filings") &&
                    role === "Head" && (
                      <Operations
                        key={id + page + period}
                        rows={rows}
                        page={page}
                        company={name}
                        period={period}
                        go={go}
                        slug={c.slug}
                      />
                    )}
                  {page === "Employees" && (
                    <>
                      <div className="tabs">
                        {["Active employees", "Former employees"].map(
                          (t, i) => (
                            <button
                              key={t}
                              className={former === !!i ? "active" : ""}
                              onClick={() => {
                                setFormer(!!i);
                                Q("");
                              }}
                            >
                              {t}
                            </button>
                          ),
                        )}
                      </div>
                      <p className="mb-3">
                        Select an employee to review attendance, salary and
                        employment status.
                      </p>
                    </>
                  )}
                  {sales.includes(page) && (
                    <div className="tabs">
                      {sales.map((k) => (
                        <button
                          key={k}
                          className={k === page ? "active" : ""}
                          onClick={() => go(k)}
                        >
                          <SectionIcon name={k} />
                          {k}
                        </button>
                      ))}
                    </div>
                  )}
                  <section className="panel">
                    <header>
                      <input
                        placeholder="Search records..."
                        value={q}
                        onChange={(e) => Q(e.target.value)}
                      />
                      <button onClick={() => csv(records, page)}>
                        <Download />
                        Export CSV
                      </button>
                    </header>
                    {page === "GST filings" && (
                      <div className="my-4 rounded-xl bg-slate-50 p-4">
                        <h2>File on the GST portal</h2>
                        <p>
                          UTC tracks returns manually. Review outward supplies
                          for GSTR-1. For GSTR-3B, reconcile credits with
                          GSTR-2B and settle liabilities. Sign on the official
                          portal, then record the acknowledgement reference
                          number (ARN) here.
                        </p>
                        <div className="flex flex-wrap gap-4 mt-3">
                          <a
                            className="link"
                            target="_blank"
                            rel="noopener noreferrer"
                            href="https://services.gst.gov.in/services/login"
                          >
                            Open GST portal <ArrowSquareOut />
                          </a>
                          <a
                            className="link"
                            target="_blank"
                            rel="noopener noreferrer"
                            href="https://tutorial.gst.gov.in/userguide/returns/GSTR_1.htm"
                          >
                            GSTR-1 guide
                          </a>
                          <a
                            className="link"
                            target="_blank"
                            rel="noopener noreferrer"
                            href="https://tutorial.gst.gov.in/userguide/returns/Create_and_Submit_GSTR3B.htm"
                          >
                            GSTR-3B guide
                          </a>
                        </div>
                        <p>
                          Estimated payable ·{" "}
                          {money(gstSummary(rows, period).payable)}
                        </p>
                      </div>
                    )}
                    {page === "GST filings" && (
                      <button
                        className="link"
                        onClick={() =>
                          csv(
                            rows
                              .filter(
                                (r) =>
                                  [
                                    "Invoices",
                                    "Expenses",
                                    "Sales return",
                                    "Credit note",
                                    "Purchase bill",
                                    "Purchase return",
                                    "Debit note",
                                  ].includes(r.kind) &&
                                  r.data.Date.startsWith(period),
                              )
                              .map((r) => ({
                                ...r,
                                data: { Type: r.kind, ...r.data },
                              })),
                            period,
                          )
                        }
                      >
                        <Download /> Download CA report · {period}
                      </button>
                    )}
                    <div className="overflow-auto">
                      <table>
                        <thead>
                          <tr>
                            {keys.map((k) => (
                              <th key={k}>{k}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {records.map((r) => (
                            <tr
                              key={r.id}
                              onClick={() => {
                                if (page === "Companies") {
                                  localStorage.active = r.id;
                                  location.reload();
                                } else if (
                                  page !== "Audit log" &&
                                  !["Employee", "Viewer"].includes(role)
                                )
                                  edit(r);
                              }}
                            >
                              {keys.map((k) => (
                                <td key={k}>{display(r)[k]}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {!records.length && <p>No matching records</p>}
                  </section>
                  {page === "Attendance" && (
                    <section className="panel">
                      <h2>Monthly register</h2>
                      {Array.from(
                        new Set(records.map((r) => r.data.Employee)),
                      ).map((m) => (
                        <header key={m}>
                          {m}{" "}
                          {["Present", "Absent", "Leave", "Half-day"].map(
                            (s) => (
                              <span key={s}>
                                {s}{" "}
                                {
                                  records.filter(
                                    (r) =>
                                      r.data.Employee === m &&
                                      r.data.Status === s,
                                  ).length
                                }
                              </span>
                            ),
                          )}
                        </header>
                      ))}
                    </section>
                  )}
                </>
              )}
            </div>
          </main>
        </>
      )}
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) B("");
          }}
        >
          <section className="panel dialog">
            <header>
              <h2>
                {modal === "edit"
                  ? site
                    ? kind === "Enquiries"
                      ? "Request a quote"
                      : "Apply for a job"
                    : kind
                  : modal}
              </h2>
              <button aria-label="Close dialog" onClick={() => B("")}>
                <X />
              </button>
            </header>
            {modal === "Employee dashboard" && role === "Head" && (
              <Pay
                company={name}
                d={d}
                rows={list("Attendance")}
                edit={() => B("edit")}
                save={(next) => save(new FormData(), false, false, next)}
                busy={busy}
              />
            )}
            {modal === "Quick add" &&
              quick.map((k) => (
                <button key={k} onClick={() => add(k)}>
                  <SectionIcon name={k} />
                  {k}
                </button>
              ))}
            {modal === "Account" && (
              <>
                <p>
                  {user} · Company {role}
                </p>
                {db && (
                  <button
                    onClick={async () => {
                      await db.auth.signOut({ scope: "local" });
                      location.reload();
                    }}
                  >
                    <LogOut />
                    Sign out
                  </button>
                )}
              </>
            )}
            {modal === "Workspaces" && (
              <>
                {companies.map((x) => (
                  <button
                    key={x.slug}
                    onClick={() => {
                      localStorage.active = x.company_id;
                      location.reload();
                    }}
                  >
                    {x.name}
                  </button>
                ))}
                {admin && (
                  <button className="link" onClick={() => add("Companies")}>
                    Create company
                  </button>
                )}
              </>
            )}
            {modal === "Search" && (
              <>
                <input
                  autoFocus
                  placeholder="Search pages and records"
                  value={q}
                  onChange={(e) => Q(e.target.value)}
                />
                {[
                  "Dashboard",
                  "Analytics",
                  intake,
                  ...tools,
                  ...Object.keys(fields),
                ]
                  .filter(
                    (k) => can(k) && k.toLowerCase().includes(q.toLowerCase()),
                  )
                  .map((k) => (
                    <button key={k} onClick={() => go(k)}>
                      {k}
                    </button>
                  ))}
              </>
            )}
            {["Notifications", "Search"].includes(modal) &&
              (() => {
                const results =
                  modal === "Notifications"
                    ? rows.filter(
                        (r) =>
                          (["Enquiries", "Applications"].includes(r.kind) &&
                            r.data.Status === "New") ||
                          (r.kind === "GST filings" &&
                            r.data.Status === "Pending"),
                      )
                    : filtered(rows).slice(0, 15);
                return results.length ? (
                  results.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => {
                        Q("");
                        if (
                          ["Viewer", "Employee"].includes(role) ||
                          r.kind === "Audit log"
                        )
                          go(r.kind);
                        else edit(r);
                      }}
                    >
                      {r.kind} ·{" "}
                      {Object.values(r.data).find((v) => v && v.length < 60)}
                    </button>
                  ))
                ) : (
                  <p>No results</p>
                );
              })()}
            {modal === "edit" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  save(new FormData(e.currentTarget), false, preview);
                }}
              >
                {preview
                  ? pub(item)
                  : fields[kind]
                      .split(" ")
                      .filter(
                        (k) =>
                          !(site && k === "Status") &&
                          !(kind === "Employees" && item.id && k === "Salary"),
                      )
                      .map((k) => {
                        const opts = options(kind, k),
                          change = (v: string) =>
                            I({ ...item, data: { ...d, [k]: v } });
                        const props = {
                          name: k,
                          value: d[k] || "",
                          required: ![
                            "Bill",
                            "ARN",
                            "Details",
                            "Steel",
                            "Cavities",
                            "Material",
                            "About",
                            "Phone",
                            "Stats",
                            "GSTIN",
                            "Udyam",
                            "Certifications",
                            "Reference",
                            "Address",
                            "Location",
                            "Salary",
                            "Department",
                            "Role",
                          ].includes(k),
                          disabled:
                            (kind === "Employees" &&
                              !!item.id &&
                              k === "Email" &&
                              list("Attendance").some(
                                (r) =>
                                  r.data.Employee.toLowerCase() ===
                                  d.Email.toLowerCase(),
                              )) ||
                            (kind === "Team" && !!item.id) ||
                            (!!item.id &&
                              kind === "Invoices" &&
                              k === "Number"),
                          onChange: (e: any) => change(e.target.value),
                        };
                        return (
                          <label key={k}>
                            {k === "Bill"
                              ? "Supplier bill number"
                              : k === "Cost"
                                ? "Unit cost (₹)"
                                : k === "CreditAccount"
                                  ? "Credit account"
                                  : k === "Opening"
                                    ? "Opening quantity"
                                    : k === "Reorder"
                                      ? "Reorder level"
                                      : k === "Material" &&
                                          kind === "Manufacturing"
                                        ? "Input SKU"
                                        : k === "Product"
                                          ? "Output SKU"
                                          : k === "Amount" && kind === "Journal"
                                            ? "Amount (₹)"
                                            : k === "Amount" &&
                                                kind !== "Payments"
                                              ? "Taxable amount (₹)"
                                              : k === "GST"
                                                ? "GST rate (%)"
                                                : k === "File"
                                                  ? kind === "Applications"
                                                    ? "Resume"
                                                    : kind === "Expenses"
                                                      ? "Receipt"
                                                      : kind === "Employees"
                                                        ? "Certificates & personal documents (optional, one file up to 4 MB)"
                                                        : "Drawing"
                                                  : k === "Credit"
                                                    ? "Eligible input tax credit"
                                                    : k === "Steel"
                                                      ? "Steel grade"
                                                      : k === "Employee"
                                                        ? "Employee email"
                                                        : k === "Image" &&
                                                            kind === "Profile"
                                                          ? "Logo"
                                                          : k}
                            {k === "Image" ? (
                              <div
                                className="drop"
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  resize(e.dataTransfer.files[0]);
                                }}
                              >
                                {d.Image && <img src={d.Image} alt="Preview" />}
                                Drop an image or choose a file
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) =>
                                    e.target.files?.[0] &&
                                    resize(e.target.files[0])
                                  }
                                />
                              </div>
                            ) : k === "File" ? (
                              <>
                                <input type="file" name="File" />
                                {d.File && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        download(
                                          db
                                            ? await db.storage
                                                .from("private")
                                                .download(d.File)
                                                .then((r) => {
                                                  if (r.error) throw r.error;
                                                  return r.data;
                                                })
                                            : await (
                                                await fetch(d.File)
                                              ).blob(),
                                          "attachment",
                                        );
                                      } catch (e) {
                                        fail(e);
                                      }
                                    }}
                                  >
                                    <Download /> Download attachment
                                  </button>
                                )}
                              </>
                            ) : k === "Category" && kind === "Profile" ? (
                              <>
                                <input
                                  {...props}
                                  list="business-types"
                                  placeholder="Select or type your own category"
                                  maxLength={80}
                                />
                                <datalist id="business-types">
                                  {industries.map((x) => (
                                    <option key={x} value={x} />
                                  ))}
                                </datalist>
                              </>
                            ) : opts ? (
                              <select {...props}>
                                {opts.map((v) => (
                                  <option key={v} value={v}>
                                    {v || "Select…"}
                                  </option>
                                ))}
                              </select>
                            ) : ["About", "Details"].includes(k) ? (
                              <textarea {...props} />
                            ) : (
                              <input
                                {...props}
                                type={
                                  ["Date", "Due", "Joining"].includes(k)
                                    ? "date"
                                    : k === "Period"
                                      ? "month"
                                      : [
                                            "GST",
                                            "Amount",
                                            "Salary",
                                            "Cavities",
                                            "Cost",
                                            "Reorder",
                                            "Opening",
                                            "Consumed",
                                            "Produced",
                                            "Quantity",
                                          ].includes(k)
                                        ? "number"
                                        : ["Employee", "Email"].includes(k)
                                          ? "email"
                                          : "text"
                                }
                                min="0"
                                step=".01"
                                pattern={
                                  k === "Slug"
                                    ? "[a-z0-9]+(?:-[a-z0-9]+)*"
                                    : undefined
                                }
                              />
                            )}
                          </label>
                        );
                      })}
                {kind === "Enquiries" && d.Phone && (
                  <a
                    href={
                      "https://wa.me/" +
                      d.Phone.replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")
                    }
                  >
                    Reply on WhatsApp
                  </a>
                )}
                {d.GST && (
                  <p>
                    {d.Supply === "Local"
                      ? "CGST + SGST " + money(tax(d) / 2) + " each"
                      : "IGST " + money(tax(d))}{" "}
                    · Total {money(total(d))}
                  </p>
                )}
                {invoice && (
                  <>
                    <article className="invoice">
                      <h1>{name}</h1>
                      <p>
                        {profile?.Address} · GSTIN {profile?.GSTIN}
                      </p>
                      <h2>
                        {kind === "Invoices" ? "Tax invoice" : "Quotation"}{" "}
                        {d.Number}
                      </h2>
                      <p>
                        Bill to {d.Customer} · {customer?.Address} · GSTIN{" "}
                        {customer?.GSTIN}
                      </p>
                      {Object.entries(display(item)).map(([key, v]) => (
                        <header key={key}>
                          {key}
                          <em>{v}</em>
                        </header>
                      ))}
                    </article>
                    <button
                      type="button"
                      className="link"
                      onClick={() => window.print()}
                    >
                      <Printer /> Print / Save PDF
                    </button>
                  </>
                )}
                <footer>
                  {item.id && kind !== "Employees" && !preview && (
                    <button
                      type="button"
                      className="bad"
                      onClick={(e) => {
                        if (confirm("Delete this record?"))
                          save(new FormData(e.currentTarget.form!), true);
                      }}
                    >
                      <Trash /> Delete
                    </button>
                  )}
                  {web.includes(kind) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={(e) => {
                        if (preview || e.currentTarget.form!.reportValidity())
                          V(!preview);
                      }}
                    >
                      {preview ? "Back" : "Preview"}
                    </button>
                  )}
                  {!(kind === "Team" && item.id) && (
                    <button disabled={busy} className="primary">
                      {preview
                        ? "Publish"
                        : site
                          ? "Submit"
                          : kind === "Team"
                            ? "Invite"
                            : "Save"}
                    </button>
                  )}
                </footer>
              </form>
            )}
          </section>
        </div>
      )}
    </>
  );
}
