import React, { useEffect, useState } from "react";
import "./workspace.css";
import { Files } from "./Files.jsx";

async function api(path, method = "GET", body) {
  const result = await fetch("/api/" + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!result.ok) {
    const messages = {
      400: "Check your entries.",
      401: "Sign in with your email and password.",
      403: "Your account does not have access.",
      409: "This record already exists or has changed.",
      410: "This invitation has expired or was already used.",
      429: "Too many attempts. Try again later.",
    };
    throw Error(messages[result.status] || "Unable to complete this request.");
  }
  return result.headers.get("content-type")?.includes("application/json")
    ? result.json()
    : null;
}
const labels = {
  name: "Full name",
  email: "Email",
  password: "Password",
  matric_no: "Matric number",
  programme: "Programme",
  start_date: "Internship starts",
  end_date: "Internship ends",
  hours_spent: "Hours spent",
  check_in: "Check-in time",
  check_out: "Check-out time",
};
function Fields({ names, values = {} }) {
  return names.map((name) => (
    <label key={name}>
      {labels[name] || name[0].toUpperCase() + name.slice(1)}
      {name === "status" ? (
        <select name={name} defaultValue={values[name] || "Present"}>
          {["Present", "Late", "Absent", "Leave"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      ) : ["description", "content", "remarks"].includes(name) ? (
        <textarea
          name={name}
          defaultValue={values[name] || ""}
          required={name !== "remarks"}
        />
      ) : (
        <input
          name={name}
          defaultValue={values[name] ?? ""}
          required={!["check_in", "check_out"].includes(name)}
          type={
            name.includes("date")
              ? "date"
              : name.startsWith("check_")
                ? "time"
                : name === "hours_spent"
                  ? "number"
                  : ["email", "password"].includes(name)
                    ? name
                    : "text"
          }
          step={name === "hours_spent" ? ".01" : undefined}
        />
      )}
    </label>
  ));
}
function Form({ names, onSave, button, values, report }) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        setBusy(true);
        try {
          await onSave(Object.fromEntries(new FormData(form)));
          form.reset();
        } catch (err) {
          report(err.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <Fields names={names} values={values} />
      <button className="button glass" disabled={busy}>
        {busy ? "Saving…" : button}
      </button>
    </form>
  );
}
export function Account({ path }) {
  const [message, setMessage] = useState("");
  const signup = path === "/signup",
    invite = path === "/invite";
  const token = location.hash.slice(1);
  const save = async (v) => {
    if (invite) {
      await api("accept", "POST", { ...v, token });
      sessionStorage.removeItem("pendingInvite");
      location.assign("/login");
    } else if (signup) {
      await api("signup", "POST", v);
      location.assign("/login");
    } else {
      await api("login", "POST", v);
      location.assign(
        sessionStorage.getItem("pendingInvite")
          ? "/invite#" + sessionStorage.getItem("pendingInvite")
          : "/workspace",
      );
    }
  };
  return (
    <main id="content" className="workspace wrap">
      <h1>
        {invite
          ? "Academic supervisor invitation"
          : signup
            ? "Create student account"
            : "Log in"}
      </h1>
      <div className="paper">
        <Form
          names={
            invite
              ? ["name", "password"]
              : signup
                ? [
                    "name",
                    "email",
                    "password",
                    "matric_no",
                    "programme",
                    "start_date",
                    "end_date",
                  ]
                : ["email", "password"]
          }
          button={
            invite ? "Accept and set password" : signup ? "Register" : "Log in"
          }
          report={setMessage}
          onSave={save}
        />
        {invite && (
          <>
            <p>
              Already registered? Sign in to your academic account before
              accepting.
            </p>
            <a
              href="/login"
              onClick={() => sessionStorage.setItem("pendingInvite", token)}
            >
              Log in
            </a>{" "}
            <button
              onClick={async () => {
                try {
                  await api("accept", "POST", { token });
                  sessionStorage.removeItem("pendingInvite");
                  location.assign("/workspace");
                } catch (e) {
                  setMessage(e.message);
                }
              }}
            >
              Accept as signed-in supervisor
            </button>
          </>
        )}
      </div>
      <p role="status">{message}</p>
    </main>
  );
}
const forms = {
  activities: ["date", "title", "description", "hours_spent"],
  attendance: ["date", "status", "remarks", "check_in", "check_out"],
  sops: ["title", "category", "content"],
};
const ids = {
  activities: "activity_id",
  attendance: "attendance_id",
  sops: "sop_id",
  users: "user_id",
};
export function Workspace() {
  const [actor, user] = useState(null),
    [students, list] = useState([]),
    [sid, select] = useState(""),
    [tab, open] = useState("attendance"),
    [rows, show] = useState([]),
    [edit, setEdit] = useState(null),
    [message, report] = useState(""),
    [refresh, reload] = useState(0),
    [search, filter] = useState(""),
    [link, setLink] = useState("");
  useEffect(() => {
    (async () => {
      try {
        const me = await api("me");
        user(me);
        const all = await api("students");
        list(all);
        select(all[0]?.student_id || "");
      } catch {
        location.replace("/login");
      }
    })();
  }, []);
  const base = "students/" + sid + "/",
    url = ["sops", "users"].includes(tab) ? tab : base + tab;
  useEffect(() => {
    let active = true;
    show([]);
    setEdit(null);
    report("");
    if (actor && (sid || ["sops", "users"].includes(tab)) && ids[tab])
      api(url)
        .then((r) => {
          if (active) show(r);
        })
        .catch((e) => {
          if (active) report(e.message);
        });
    return () => {
      active = false;
    };
  }, [actor, url, refresh]);
  if (!actor)
    return (
      <main id="content" className="workspace wrap">
        Opening workspace…
      </main>
    );
  const student = actor.role === "student",
    owner = actor.role === "sv_internship",
    canEdit = tab === "sops" ? owner : student;
  async function change(fn) {
    try {
      await fn();
      reload((n) => n + 1);
    } catch (e) {
      report(e.message);
    }
  }
  const menu = {
    attendance: "Attendance",
    activities: "Daily activities",
    sops: "SOP library",
    ...(student ? { logbook: "Logbook", invite: "Academic supervisor" } : {}),
    ...(owner ? { users: "Accounts" } : {}),
  };
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kuala_Lumpur",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const current = rows.find((row) => row.date === today);
  return (
    <main id="content" className="workspace wrap">
      <div className="spread">
        <h1>{actor.name}</h1>
        <button
          onClick={() =>
            change(async () => {
              await api("logout", "POST", {});
              location.assign("/");
            })
          }
        >
          Log out
        </button>
      </div>
      <nav aria-label="Workspace sections">
        {Object.entries(menu).map(([k, v]) => (
          <button
            className="glass"
            aria-pressed={tab === k}
            key={k}
            onClick={() => open(k)}
          >
            {v}
          </button>
        ))}
      </nav>
      <h2>{menu[tab]}</h2>
      {!student && ["attendance", "activities"].includes(tab) && (
        <label>
          Student
          <select value={sid} onChange={(e) => select(e.target.value)}>
            {students.map((s) => (
              <option key={s.student_id} value={s.student_id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <p role="alert">{message}</p>
      {tab === "attendance" && student && (
        <div className="clock-panel">
          <h3>Today · Kuala Lumpur</h3>
          <p>
            {current?.check_out
              ? "Checked out at"
              : current?.check_in
                ? "Checked in at"
                : "No clock event today"}
          </p>
          {current?.check_in && (
            <strong className="recorded-time">
              {(current.check_out || current.check_in).slice(0, 5)}
            </strong>
          )}
          {!current?.check_out && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                change(() =>
                  api(base + "clock", "POST", {
                    action: current?.check_in ? "out" : "in",
                    status: form.elements.status?.value || current?.status,
                  }),
                );
              }}
            >
              {current?.check_in ? (
                <p>{current.status}</p>
              ) : (
                <Fields names={["status"]} />
              )}
              <button className="button glass">
                {current?.check_in ? "Check out" : "Check in"}
              </button>
            </form>
          )}
        </div>
      )}
      {tab === "sops" && (
        <label>
          Search SOPs
          <input value={search} onChange={(e) => filter(e.target.value)} />
        </label>
      )}
      {ids[tab] && (
        <div className="paper">
          {rows.length === 0 && <p>No records to show.</p>}
          {rows
            .filter(
              (r) =>
                tab !== "sops" ||
                (r.title + " " + r.category + " " + r.content)
                  .toLowerCase()
                  .includes(search.toLowerCase()),
            )
            .map((r) => (
              <article key={r[ids[tab]]}>
                <h3>{r.title || r.name || r.date}</h3>
                <p>
                  {tab === "attendance"
                    ? [r.status, r.check_in, r.check_out, r.remarks]
                        .filter(Boolean)
                        .join(" · ")
                    : tab === "activities"
                      ? [r.date, r.hours_spent + " h", r.description].join(
                          " · ",
                        )
                      : tab === "users"
                        ? [
                            r.email,
                            r.role,
                            r.deactivated_at ? "Inactive" : "Active",
                          ].join(" · ")
                        : r.category + " · " + r.content}
                </p>
                {r.edited && <small>Edited</small>}
                {["activities", "sops"].includes(tab) && (
                  <Files
                    api={api}
                    kind={tab}
                    id={r[ids[tab]]}
                    editable={canEdit}
                  />
                )}
                {canEdit && forms[tab] && (
                  <>
                    <button onClick={() => setEdit(r)}>Edit</button>
                    <button
                      onClick={() =>
                        confirm("Delete this record?") &&
                        change(() => api(url + "/" + r[ids[tab]], "DELETE", {}))
                      }
                    >
                      Delete
                    </button>
                  </>
                )}
                {tab === "users" &&
                  !r.deactivated_at &&
                  r.user_id !== actor.user_id && (
                    <button
                      onClick={() =>
                        confirm("Deactivate this account?") &&
                        change(() =>
                          api("users/" + r.user_id + "/deactivate", "POST", {}),
                        )
                      }
                    >
                      Deactivate
                    </button>
                  )}
              </article>
            ))}
        </div>
      )}
      {forms[tab] && canEdit && (
        <div className="paper">
          <h3>{edit ? "Edit record" : "Add record"}</h3>
          <Form
            key={tab + String(edit?.[ids[tab]])}
            names={forms[tab]}
            values={edit || {}}
            report={report}
            button="Save"
            onSave={async (v) => {
              if (tab === "attendance") {
                v.check_in ||= null;
                v.check_out ||= null;
              }
              await api(
                edit ? url + "/" + edit[ids[tab]] : url,
                edit ? "PUT" : "POST",
                v,
              );
              setEdit(null);
              reload((n) => n + 1);
            }}
          />
        </div>
      )}
      {tab === "logbook" && (
        <form action={"/api/" + base + "logbook"}>
          <label>
            From
            <input name="from" type="date" required />
          </label>
          <label>
            To
            <input name="to" type="date" required />
          </label>
          <button className="button glass">Download PDF</button>
        </form>
      )}
      {tab === "invite" && (
        <>
          <Form
            names={["email"]}
            button="Create invitation"
            report={report}
            onSave={async (v) =>
              setLink((await api(base + "invite", "POST", v)).link)
            }
          />
          {link && (
            <label>
              Invitation link (72 hours)
              <input readOnly value={link} />
              <button
                onClick={() =>
                  navigator.clipboard
                    .writeText(link)
                    .then(() => report("Link copied."))
                    .catch(() => report("Select and copy the link above."))
                }
              >
                Copy link
              </button>
            </label>
          )}
        </>
      )}
    </main>
  );
}
