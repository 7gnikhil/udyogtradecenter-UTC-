import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
let db = new PGlite();
await db.exec(
  `create role authenticated;create role service_role;create schema auth;create schema storage;create table storage.buckets(id text,name text,public boolean);create table storage.objects(name text,bucket_id text);alter table storage.objects enable row level security;grant usage on schema auth,storage to authenticated;grant select,insert on storage.objects to authenticated;create table auth.users(id uuid,email text,email_confirmed_at timestamp);create function auth.uid() returns uuid language sql as $$select '00000000-0000-0000-0000-000000000001'::uuid$$;create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;insert into auth.users values(auth.uid(),'a@b.com',now());` +
    fs.readFileSync("schema.sql", "utf8"),
);
await db.exec(
  `set role authenticated; select register_company('First','first'); reset role;insert into companies(name,slug) values ('Other','other');insert into entries(company_id,kind,data) select company_id,'Invoices','{}' from companies;insert into storage.objects select company_id||'/Expenses/file','private' from companies;set role authenticated;`,
);
for (let table of ["companies", "entries", "storage.objects"])
  if ((await db.query("select * from " + table)).rows.length !== 1)
    throw Error(table);
await db.exec(
  "update entries set data='{}';reset role;update members set role='Editor';set role authenticated;",
);
if ((await db.query("select * from entries")).rows.length)
  throw Error("editor");
console.log("Isolation checks passed");
await db.exec(
  "reset role;update members set role='Head';set role authenticated",
);
const other = await (async () => {
  await db.exec("reset role");
  const c = (
    await db.query("select company_id from companies where slug='other'")
  ).rows[0].company_id;
  await db.exec("set role authenticated");
  return c;
})();
for (const q of [
  "insert into entries(company_id,kind,data) values ('" +
    other +
    "','Invoices','{}')",
  "update entries set company_id='" + other + "'",
  "insert into storage.objects values ('" + other + "/Expenses/a','private')",
  "insert into members values ('" + other + "','a@b.com','Head')",
]) {
  try {
    await db.exec(q);
    throw Error("Unsafe " + q);
  } catch (e) {
    if (e.code !== "42501") throw e;
  }
}
await db.exec(
  `reset role;update members set role='Employee';insert into entries(company_id,kind,data) select company_id,'Attendance',jsonb_build_object('Employee',email) from companies cross join (values ('a@b.com'),('b@c.com')) as e(email);set role authenticated;`,
);
if ((await db.query("select * from entries")).rows.length !== 1)
  throw Error("Attendance leak");
console.log("Write isolation and employee read checks passed");
await db.exec(
  "reset role;update members set role='Viewer';set role authenticated",
);
if (
  (await db.query("select * from entries")).rows.length !== 1 ||
  (await db.query("update entries set data='{}' returning id")).rows.length
)
  throw Error("Viewer permissions");
await db.exec(
  "reset role;update members set role='Accountant';set role authenticated",
);
if (
  (await db.query("update entries set data='{}' returning id")).rows.length !==
  1
)
  throw Error("Accountant permissions");
if (
  (await db.query("update companies set approved=true returning company_id"))
    .rows.length
)
  throw Error("Self approval");
console.log("Viewer, accountant and approval tests passed");
await db.exec(
  "reset role;insert into entries(company_id,kind,data) select company_id,k,'{}' from companies cross join (values ('Inventory'),('Manufacturing'),('Journal'),('Stock movements'),('Employees')) kinds(k)",
);
for (const role of ["Head", "Editor", "Accountant", "Viewer", "Employee"]) {
  await db.exec(
    "reset role; update members set role='" + role + "';set role authenticated",
  );
  const visible = await db.query(
    "select * from entries where kind in ('Inventory','Manufacturing','Journal','Stock movements','Employees')",
  );
  if (visible.rows.length !== (role === "Head" ? 5 : 0))
    throw Error("Private operations access " + role);
}
console.log("Operations access checks passed");
await db.close();
