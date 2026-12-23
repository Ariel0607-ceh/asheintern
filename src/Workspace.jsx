import React, { lazy, Suspense, useEffect, useState, useId, useRef } from "react";

import "./workspace.css";
import "./portal.css";

import { Files } from "./Files.jsx";
import { PortalSidebar, PortalHeader, PortalMetrics, PortalEmpty, RecordHeading, RecordList, SectionIcon } from "./PortalLayout.jsx";
import { AuthShell, WorkspaceTransition, BusyIcon, waitForWorkspaceTransition } from "./AuthExperience.jsx";
import { Clock3, FileDown, MailPlus, Search, UserRound, Plus, Eye, EyeOff } from "lucide-react";
const SopBuilder = lazy(() => import("./SopBuilder.jsx").then(({ SopBuilder }) => ({ default: SopBuilder })));

async function api(path, method = "GET", body) {
  const result = await fetch("/api/" + path, {
    method,

    headers: body ? { "Content-Type": "application/json" } : {},

    body: body ? JSON.stringify(body) : undefined,
  });

  if (!result.ok) {
    const messages = {
      400: "Check your entries.",

      401: path === "login"
        ? "The email or password is incorrect. Use Forgot password if you need to reset it."
        : "Sign in with your email and password.",

      403: "Your account does not have access.",

      409: "This record already exists or has changed.",

      410: path === "accept-staff" ? "This staff invitation was already used, replaced or is no longer available. Sign in if you have already joined." : "This invitation has expired or was already used.",

      429: "Too many attempts. Try again later.",
      503: "Password recovery is temporarily unavailable. Try again later.",
    };

    const details = await result.json().catch(() => ({}));

    throw Object.assign(
      new Error(
        result.status === 413
          ? "The account or project upload allowance is full."
          : result.status === 410 && path === "reset-password"
            ? "This password reset link has expired or was already used."
            : messages[result.status] || "Unable to complete this request.",
      ),
      { status: result.status, fields: details.fields },
    );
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

  check_in: "Clock-in time",

  check_out: "Clock-out time",
};

function Fields({ names, values = {}, errors = {}, login = false, demo = false }) {
  const prefix = useId();
  const [passwordVisible, setPasswordVisible] = useState(false);

  return names.map((name) => name === "password" ? <div className="auth-password-field" key={name}>
    <label htmlFor={prefix + "password-input"}>Password</label>
    <span className="auth-password-wrap"><input id={prefix + "password-input"} name="password" type={passwordVisible ? "text" : "password"}
      autoComplete={demo ? "off" : login ? "current-password" : "new-password"} required defaultValue={values.password ?? ""}
      aria-invalid={errors.password ? true : undefined} aria-describedby={errors.password ? prefix + name : undefined} />
      <button type="button" aria-label={passwordVisible ? "Hide password" : "Show password"} aria-pressed={passwordVisible} onClick={() => setPasswordVisible(value => !value)}>{passwordVisible ? <EyeOff size={19} aria-hidden="true"/> : <Eye size={19} aria-hidden="true"/>}</button></span>
    {errors.password && <small id={prefix + name}>{errors.password}</small>}
  </div> : (
    <label key={name}>
      {labels[name] || name[0].toUpperCase() + name.slice(1)}

      {name === "status" ? (
        <select name={name} defaultValue={values[name] === "Late" ? "Present" : values[name] || "Present"}>
          {["Present", "Absent", "Leave"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      ) : ["description", "remarks"].includes(name) ? (
        <textarea
          name={name}

          defaultValue={values[name] || ""}

          required={name !== "remarks"}
        />
      ) : (
        <input
          name={name}

          autoComplete={
            demo ? "off" : name === "password"
              ? login
                ? "current-password"
                : "new-password"
              : name === "email"
                ? login
                  ? "username"
                  : "email"
                : name === "name"
                  ? "name"
                  : "off"
          }

          spellCheck={name === "email" ? false : undefined}

          aria-invalid={errors[name] ? true : undefined}

          aria-describedby={errors[name] ? prefix + name : undefined}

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

      {errors[name] && <small id={prefix + name}>{errors[name]}</small>}
    </label>
  ));
}

function Form({ names, onSave, button, values, report, demo = false }) {
  const [busy, setBusy] = useState(false),
    [errors, setErrors] = useState({});

  return (
    <form
      autoComplete={demo ? "off" : undefined}
      onSubmit={async (event) => {
        event.preventDefault();

        const form = event.currentTarget;

        setBusy(true);
        setErrors({});
        report("");

        try {
          await onSave(Object.fromEntries(new FormData(form)));

          form.reset();
        } catch (err) {
          setErrors(err.fields || {});

          form.elements.namedItem(Object.keys(err.fields || {})[0])?.focus();

          report(err.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <Fields
        names={names}
        values={values}
        errors={errors}
        login={button === "Log in"}
        demo={demo}
      />

      <button className="button glass" disabled={busy}>
        {busy && <BusyIcon />}
        {busy ? (button === "Log in" ? "Signing in…" : "Saving…") : button}
      </button>
    </form>
  );
}

function PasswordRecovery({ reset }) {
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [token] = useState(() => location.hash.slice(1));
  useEffect(() => {
    if (reset && location.hash) history.replaceState(null, "", location.pathname);
  }, [reset]);

  return (
    <AuthShell mode="recovery" title={reset ? "Choose a new password" : "Forgot password"} subtitle={reset ? "Set a new password to access your workspace." : "Enter your account email to receive a password reset link."}>
        {reset && !token ? (
          <p><a href="/forgot-password">Request a password reset link</a></p>
        ) : sent ? (
          <p role="status">If an active account uses that email, a reset link will arrive shortly.</p>
        ) : (
          <>
            <Form
              names={reset ? ["password"] : ["email"]}
              button={reset ? "Save new password" : "Send reset link"}
              report={setMessage}
              onSave={async (values) => {
                if (reset) {
                  await api("reset-password", "POST", { token, ...values });
                  location.assign("/login?password=updated");
                } else {
                  await api("forgot-password", "POST", values);
                  setSent(true);
                }
              }}
            />
          </>
        )}
        {message && <p role="alert">{message}</p>}
        {reset && message && <p><a href="/forgot-password">Request a new reset link</a></p>}
        <div className="auth-links"><a href="/login">Back to log in</a></div>
    </AuthShell>
  );
}

export function Account({ path, ...options }) {
  if (path === "/forgot-password" || path === "/reset-password")
    return <PasswordRecovery reset={path === "/reset-password"} />;
  return <LoginOrRegistration path={path} {...options} />;
}

function LoginOrRegistration({ path, request = api, demo = false, token = location.hash.slice(1), navigate = (url) => location.assign(url), demoLoginDestination = "/workspace?view=sops" }) {
  const [message, setMessage] = useState("");

  const signup = path === "/signup",
    academicInvite = path === "/invite",
    staffInvite = path === "/staff-invite",
    invite = academicInvite || staffInvite;


  const save = async (v) => {
    if (invite) {
      await request(staffInvite ? "accept-staff" : "accept", "POST", { ...v, token });

      if (!demo) sessionStorage.removeItem("pendingInvite");

      navigate(staffInvite ? "/login?view=sops" : "/login");
    } else if (signup) {
      await request("signup", "POST", v);

      navigate("/login");
    } else {
      await request("login", "POST", v);

      navigate(
        demo ? demoLoginDestination : sessionStorage.getItem("pendingInvite")
          ? "/invite#" + sessionStorage.getItem("pendingInvite")
          : new URLSearchParams(location.search).get("view") === "sops"
            ? "/workspace?view=sops"
            : "/workspace",
      );
    }
  };

  return (
    <AuthShell demo={demo} mode={signup ? "signup" : invite ? "invite" : "login"}
      title={staffInvite ? "Staff SOP invitation" : academicInvite ? "University supervisor invitation" : signup ? "Create student account" : "Log in"}
      subtitle={signup ? "Set up your internship profile and access the company workspace." : invite ? "Accept your invitation to access AsheIntern." : "Welcome back. Enter your account details to continue."}>
        {staffInvite && <p>Set your password, then sign in with the email your supervisor invited. Your invitation has no expiry before acceptance.</p>}
        {!demo && path === "/login" && new URLSearchParams(location.search).get("password") === "updated" && (
          <p role="status">Password updated. Log in with your new password.</p>
        )}
        <Form
          demo={demo}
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
        {path === "/login" && <div className="auth-links"><a href="/forgot-password" onClick={demo ? (event) => {
          event.preventDefault();
          setMessage("Password recovery is available from the live login page.");
        } : undefined}>Forgot password?</a>{!demo && <a href="/signup">Create student account</a>}</div>}
        {signup && <div className="auth-links"><span>Already registered?</span><a href="/login">Log in</a></div>}
        {staffInvite && <div className="auth-links"><span>Already joined?</span><a href="/login?view=sops" onClick={demo ? event => { event.preventDefault(); navigate("/login"); } : undefined}>Log in to the SOP library</a></div>}

        {academicInvite && (
          <>
            <p>
              Already registered? Sign in to your university supervisor account before
              accepting.
            </p>
            <a
              href="/login"

              onClick={(event) => {
                if (demo) {
                  event.preventDefault();
                  navigate("/login?existing=1");
                } else sessionStorage.setItem("pendingInvite", token);
              }}
            >
              Log in
            </a>{" "}
            <button
              onClick={async () => {
                try {
                  await request("accept", "POST", { token });

                  if (!demo) sessionStorage.removeItem("pendingInvite");

                  navigate("/workspace");
                } catch (e) {
                  setMessage(e.message);
                }
              }}
            >
              Accept as signed-in supervisor
            </button>
          </>
        )}
      {message && <p role="alert">{message}</p>}
    </AuthShell>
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

export const workspaceSectionLabels = {
  attendance: "Attendance",
  activities: "Daily activities",
  sops: "SOP library",
  logbook: "Logbook",
  invite: "University supervisor",
  "staff-invitations": "Invite staff",
  users: "Accounts",
};

const accountRoleLabels = {
  student: "Student",
  sv_academic: "University supervisor",
  sv_internship: "Ashe supervisor",
  staff: "Staff",
};

export function Workspace({ request = api, demo = false, initialTab = demo ? "sops" : "attendance", tools } = {}) {
  const Container = demo ? "div" : "main";
  const [attempt, retry] = useState(0),
    [startupError, setStartupError] = useState(""),
    [listState, setListState] = useState("loading"),
    [logoutState, setLogoutState] = useState("");

  const [actor, user] = useState(null),
    [students, list] = useState([]),
    [sid, select] = useState(""),
    [tab, open] = useState(initialTab),
    [rows, show] = useState([]),
    [edit, setEdit] = useState(null),
    [sopDraft, setSopDraft] = useState(null),
    [sopEditorOpen, setSopEditorOpen] = useState(false),
    [sopDirty, setSopDirty] = useState(false),
    [message, report] = useState(""),
    [refresh, reload] = useState(0),
    [search, filter] = useState(""),
    [link, setLink] = useState(""),
    [pendingDelete, setPendingDelete] = useState(null),
    [accountStatus, setAccountStatus] = useState("active");
  const leavingWorkspace = useRef(false);

  useEffect(() => {
    if (demo || !sopDirty) return;
    function warnBeforeLeaving(event) {
      if (leavingWorkspace.current) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [demo, sopDirty]);

  useEffect(() => {
    (async () => {
      try {
        const [me] = await Promise.all([request("me"), demo ? Promise.resolve() : waitForWorkspaceTransition()]);

        setStartupError("");

        const staff = me.role === "staff";
        const all = staff ? [] : await request("students");
        if (staff) open("sops");

        user(me);

        list(all);

        select(all[0]?.student_id || "");
      } catch (err) {
        if (err.status === 401 && !demo) location.replace("/login");
        else
          setStartupError(
            "Could not load your workspace. Check your connection and try again.",
          );
      }
    })();
  }, [attempt, demo, request]);

  const base = "students/" + sid + "/",
    url = ["sops", "users"].includes(tab) ? tab : base + tab;

  useEffect(() => {
    let active = true;

    show([]);

    setListState(sid || ["sops", "users"].includes(tab) ? "loading" : "ready");

    setEdit(null);
    setPendingDelete(null);

    report("");

    if (actor && (sid || ["sops", "users"].includes(tab)) && ids[tab])
      request(url)
        .then((r) => {
          if (active) {
            show(r);
            setListState("ready");
          }
        })

        .catch((e) => {
          if (active) {
            setListState("error");
            report(e.message);
          }
        });

    return () => {
      active = false;
    };
  }, [actor, url, refresh, request]);

  if (!actor)
    return <WorkspaceTransition demo={demo} error={startupError} onRetry={() => { setStartupError(""); retry(n => n + 1); }} />;

  const visibleRows = rows.filter(r => {
    if (tab === "sops") return [r.title, r.category, r.content].join(" ").toLowerCase().includes(search.toLowerCase());
    if (tab === "users" && accountStatus !== "all") return Boolean(r.deactivated_at) === (accountStatus === "inactive");
    return true;
  });

  const student = actor.role === "student",
    owner = actor.role === "sv_internship",
    canEdit = tab === "sops" ? owner : student;

  const showingSopEditor = tab === "sops" && owner && sopDraft && sopEditorOpen;

  function clearSopDraft() {
    setSopDraft(null);
    setSopEditorOpen(false);
    setSopDirty(false);
  }

  function openSopEditor(record) {
    if (sopDraft && String(sopDraft.sop_id || "new") === String(record.sop_id || "new")) {
      setSopEditorOpen(true);
      return;
    }
    if (sopDraft && sopDirty && !demo && !confirm("Discard the unsaved SOP draft and open a different procedure?")) return;
    setSopDraft(record);
    setSopEditorOpen(true);
    setSopDirty(false);
  }

  async function change(fn) {
    try {
      await fn();

      reload((n) => n + 1);
    } catch (e) {
      report(e.message);
    }
  }

  const tabs = actor.role === "staff" ? ["sops"] : ["attendance", "activities", "sops"];
  if (student) tabs.push("logbook", "invite");
  if (owner) tabs.push("users", "staff-invitations");

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kuala_Lumpur",

    year: "numeric",

    month: "2-digit",

    day: "2-digit",
  }).format(new Date());

  const current = rows.find((row) => row.date === today);

  return (
    <Container id={demo ? undefined : "content"} className={`workspace portal-workspace${demo ? " portal-demo" : ""}`}>
      <div className="portal-layout" inert={logoutState ? true : undefined}>
        <PortalSidebar actor={actor} roleLabel={accountRoleLabels[actor.role]} tabs={tabs} labels={workspaceSectionLabels} tab={tab}
          onTab={key => { if (tab !== key) setLink(""); open(key); }} dirty={sopDirty} demo={demo} tools={tools}
          onLogout={async () => {
            if (sopDirty && !confirm("You have an unsaved SOP draft. Log out and discard it?")) return;
            setLogoutState("pending");
            try {
              await Promise.all([request("logout", "POST", {}), waitForWorkspaceTransition()]);
              setLogoutState("done");
              await new Promise(resolve => setTimeout(resolve, 400));
              leavingWorkspace.current = true;
              location.assign("/");
            } catch (error) { setLogoutState(""); report(error.message); }
          }} />
      <div className={`portal-content portal-tab-${tab}`}>
      <PortalHeader actor={actor} roleLabel={accountRoleLabels[actor.role]} tab={tab} sectionLabel={workspaceSectionLabels[tab]} demo={demo} />

      {!student && ["attendance", "activities"].includes(tab) && (
        <div className="portal-student-switch"><div className="portal-student-icon"><UserRound size={22} aria-hidden="true" /></div><label>
          Student
          <select aria-label="Student" value={sid} onChange={(e) => select(e.target.value)}>
            {students.map((s) => (
              <option key={s.student_id} value={s.student_id}>
                {s.name}
              </option>
            ))}
          </select>
        </label><span>{students.length} assigned {students.length === 1 ? "student" : "students"}</span></div>
      )}

      {!(demo && tab === "logbook") && <p role="alert">{message}</p>}

      {!showingSopEditor && <PortalMetrics rows={rows} visibleRows={visibleRows} tab={tab} listState={listState} />}

      {tab === "attendance" && student && (
        <div className="clock-panel">
          <div className="portal-clock-heading"><Clock3 size={24} aria-hidden="true" /><h3>Today · Kuala Lumpur</h3></div>
          <p className="clock-schedule">Working hours: 9:00 AM – 6:00 PM. Clocking in after 9:00 AM is automatically marked Late.</p>

          <p>
            {current?.check_out
              ? "Clocked out at"
              : current?.check_in
                ? "Clocked in at"
                : "No clock event today"}
          </p>

          {current?.check_in && (
            <strong className="recorded-time">
              {(current.check_out || current.check_in).slice(0, 5)}
            </strong>
          )}
          {current && <p className="clock-status">Status: <strong>{current.status}</strong></p>}

          {!current?.check_out && (
            <form
              onSubmit={(e) => {
                e.preventDefault();

                change(() =>
                  request(base + "clock", "POST", {
                    action: current?.check_in ? "out" : "in",
                  }),
                );
              }}
            >
              <button className="button glass">
                {current?.check_in ? "Clock out" : "Clock in"}
              </button>
            </form>
          )}
        </div>
      )}

      {tab === "sops" && !showingSopEditor && (
        <div className="sop-library-controls"><label>
          Search SOPs
          <span className="portal-search-field"><Search size={19} aria-hidden="true" /><input name="sop-search" placeholder="Search by title, category or keyword" value={search} onChange={(e) => filter(e.target.value)} /></span>
        </label>{owner && <button className="button glass" onClick={() => sopDraft ? setSopEditorOpen(true) : openSopEditor({})}>{sopDraft ? "Resume draft" : "+ Create SOP"}</button>}</div>
      )}

      {tab === "sops" && owner && sopDraft && !sopEditorOpen && <div className="sop-draft-banner" role="status">
        <p><strong>SOP draft retained.</strong> Resume editing whenever you are ready.</p>
        <button type="button" className="glass sop-remove" onClick={() => {
          if (!sopDirty || demo || confirm("Discard this unsaved SOP draft and its staged media?")) clearSopDraft();
        }}>Discard draft</button>
      </div>}

      {owner && sopDraft && <Suspense fallback={<div className="paper" role="status" hidden={!showingSopEditor}>Opening SOP editor…</div>}>
        <SopBuilder key={sopDraft.sop_id || "new"} record={sopDraft} api={request} demo={demo} hidden={!showingSopEditor}
          onDirtyChange={setSopDirty} onCancel={() => setSopEditorOpen(false)} onSaved={title => { clearSopDraft(); filter(title); reload(n => n + 1); }} />
      </Suspense>}

      {tab === "users" && <label className="portal-account-filter">
        Account status
        <select aria-label="Account status" value={accountStatus} onChange={event => setAccountStatus(event.target.value)}>
          <option value="active">Active accounts</option>
          <option value="inactive">Archived accounts</option>
          <option value="all">All accounts</option>
        </select>
      </label>}

      {ids[tab] && !showingSopEditor && (
        <div className={`paper portal-record-list ${tab === "sops" ? "portal-sop-list" : ""}`}>
          <div className="portal-list-heading"><div><h3>{tab === "sops" ? "Procedures" : tab === "users" ? "Account directory" : tab === "activities" ? "Activity records" : "Attendance history"}</h3><small>{listState === "ready" ? `${visibleRows.length} ${visibleRows.length === 1 ? "record" : "records"}` : "Loading records"}</small></div><SectionIcon tab={tab} /></div>
          {listState === "loading" && <p role="status">Loading records…</p>}

          {listState === "error" && (
            <button onClick={() => reload((n) => n + 1)}>Retry</button>
          )}

          {listState === "ready" && !visibleRows.length && (
            <PortalEmpty>
              {tab === "users" ? "No accounts match this status." : rows.length
                ? "No SOPs match your search."
                : "No records to show."}
            </PortalEmpty>
          )}

          <RecordList rows={visibleRows} tab={tab}>{(r) => (
            <article key={r[ids[tab]]}>
              <RecordHeading record={r} tab={tab} roleLabel={accountRoleLabels[r.role] || r.role} />

              {r.edited && <small>Edited</small>}

              {["activities", "sops"].includes(tab) && (
                <Files
                  api={request}

                  kind={tab}

                  id={r[ids[tab]]}

                  editable={canEdit && tab !== "sops" && !demo}
                  demo={demo}
                  content={tab === "sops" ? r.content : undefined}
                />
              )}

              {canEdit && forms[tab] && (
                <>
                  <button onClick={() => tab === "sops" ? openSopEditor(r) : setEdit(r)}>Edit</button>

                  <button
                    onClick={() => {
                      if (tab === "sops") setPendingDelete(r.sop_id);
                      else if (confirm("Delete this record?")) change(() => request(url + "/" + r[ids[tab]], "DELETE", {}));
                    }}
                  >
                    Delete
                  </button>
                  {tab === "sops" && pendingDelete === r.sop_id && (
                    <div className="record-confirm" role="group" aria-label="Confirm SOP deletion">
                      <p>Delete this SOP and its attachments?</p>
                      <button autoFocus onClick={() => setPendingDelete(null)}>Cancel</button>
                      <button onClick={() => {
                        setPendingDelete(null);
                        change(async () => {
                          await request(url + "/" + r.sop_id, "DELETE", {});
                          if (sopDraft?.sop_id === r.sop_id) clearSopDraft();
                        });
                      }}>Delete SOP</button>
                    </div>
                  )}
                </>
              )}

              {tab === "users" &&
                !r.deactivated_at &&
                r.user_id !== actor.user_id && (
                  <button
                    onClick={() =>
                      confirm("Deactivate this account?") &&
                      change(() =>
                        request("users/" + r.user_id + "/deactivate", "POST", {}),
                      )
                    }
                  >
                    Deactivate
                  </button>
                )}
            </article>
          )}</RecordList>
        </div>
      )}

      {forms[tab] && canEdit && tab !== "sops" && (
        <div className="paper portal-form-card">
          <div className="portal-form-heading"><span><Plus size={23} aria-hidden="true" /></span><h3>{edit ? "Edit record" : "Add record"}</h3></div>
          {tab === "attendance" && <p className="attendance-policy">Enter your actual clock times. Present records are automatically marked Late when clock-in is after 9:00 AM. Select Absent or Leave when applicable.</p>}

          <Form
            key={tab + String(edit?.[ids[tab]])}

            names={forms[tab]}

            values={edit || {}}

            report={report}

            button="Save"
            demo={demo}

            onSave={async (v) => {
              if (tab === "attendance") {
                v.check_in ||= null;

                v.check_out ||= null;
              }

              await request(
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
        <div className="paper portal-action-card"><div className="portal-form-heading"><span><FileDown size={25} aria-hidden="true" /></span><div><h3>Export internship logbook</h3><p>Choose the dates to include in your editable Word document.</p></div></div><form action={demo ? undefined : "/api/" + base + "logbook"} onSubmit={demo ? (event) => {
          event.preventDefault();
          report("Sample date range selected. Sign in to download your own Word logbook.");
        } : undefined}>
          <label>
            From
            <input name="from" type="date" required />
          </label>

          <label>
            To
            <input name="to" type="date" required />
          </label>

          <button className="button glass">Download Word document</button>
          {demo && message && <p role="status">{message}</p>}
        </form></div>
      )}

      {(tab === "invite" || tab === "staff-invitations") && (
        <div className="paper portal-action-card"><div className="portal-form-heading"><span><MailPlus size={25} aria-hidden="true" /></span><div><h3>{tab === "invite" ? "Invite your university supervisor" : "Invite staff"}</h3><p>{tab === "staff-invitations" ? "Share a single-use invitation link with no expiry." : "Share a secure single-use invitation link."}</p></div></div>
          {tab === "staff-invitations" && (
            <p>Invite a staff member to read SOPs and open their attachments. The link stays valid until accepted or replaced. After joining, staff can log in whenever they need access.</p>
          )}
          <Form
            key={tab}
            demo={demo}
            names={["email"]}

            button="Create invitation"

            report={report}

            onSave={async (v) => {
              setLink("");
              const endpoint = tab === "invite" ? base + "invite" : "staff-invitations";
              setLink((await request(endpoint, "POST", v)).link);
            }}
          />

          {link && (
            <label>
              {tab === "staff-invitations" ? "Invitation link (no expiry)" : "Invitation link (72 hours)"}
              <input readOnly value={link} />
              <button
                onClick={() => {
                  if (demo) return report("Sample link copied.");
                  return navigator.clipboard

                    .writeText(link)

                    .then(() => report("Link copied."))

                    .catch(() => report("Select and copy the link above."));
                }}
              >
                Copy link
              </button>
            </label>
          )}
        </div>
      )}
      </div>
      </div>
      {logoutState && <WorkspaceTransition leaving done={logoutState === "done"} />}
    </Container>
  );
}
