import React, { useEffect, useRef, useState } from "react";
import { Account, Workspace, workspaceSectionLabels } from "./Workspace.jsx";

const day = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kuala_Lumpur", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date());

const sampleEmail = "staff@example.test";
const academicEmail = "academic@example.test";
const samplePassword = "Sample-pass";

function sampleWorkspace(role, profiles, records) {
  const { staff, academic } = profiles;
  const { attendance, activities } = records;
  const sops = [
    { sop_id: 1, title: "Order processing", category: "Book orders", content: "Check the title and quantity against the purchase order before confirming stock." },
    { sop_id: 2, title: "Receiving stock", category: "Warehouse", content: "Check the delivery against the packing list and record any differences." },
  ];
  return async (path, method = "GET", data) => {
    if (role === "staff" && (method !== "GET" || !/^(me|sops|files\/sops\/\d+)$/.test(path)))
      throw Error("Staff accounts can only read company procedures.");
    if (role === "sv_academic" && method !== "GET")
      throw Error("Academic supervisors can only review student records.");
    if (method === "GET") {
      if (path === "me") return {
        user_id: { student: 1, sv_internship: 2, staff: 3, sv_academic: 4 }[role],
        name: { student: "Sample student", sv_internship: "Sample internship supervisor", staff: staff.name, sv_academic: academic.name }[role],
        role,
      };
      if (path === "students") return [{ student_id: 1, name: "Sample student" }];
      if (path === "sops") return sops;
      if (path === "students/1/attendance") return attendance.slice();
      if (path === "students/1/activities") return activities.slice();
      if (path === "files/sops/1" && role === "staff") return [{ attachment_id: 1, filename: "Order checklist.pdf" }];
      if (path === "files/activities/1" && role === "sv_academic") return [{ attachment_id: 2, filename: "Book order review.webp" }];
      if (path.startsWith("files/")) return [];
      if (path === "users" && role === "sv_internship") return [
        { user_id: 3, name: staff.name, email: staff.email, role: "staff" },
      ];
    }
    if (path === "students/1/clock" && method === "POST") {
      const current = attendance.find(row => row.date === day());
      if (data.action === "in" && !current) attendance.unshift({
        attendance_id: 2, date: day(), status: data.status, check_in: "08:42", time_source: "Server clock",
      });
      else if (current && data.action === "out") current.check_out = "17:30";
      return;
    }
    if (path === "students/1/activities" && method === "POST") {
      activities.unshift({ ...data, activity_id: Date.now() });
      return;
    }
    if (path === "students/1/invite" && method === "POST" && role === "student") {
      academic.email = data.email;
      academic.signedIn = false;
      return { link: "https://example.test/invite#sample-invitation" };
    }
    if (path === "staff-invitations" && method === "POST" && role === "sv_internship") {
      staff.email = data.email;
      return { link: "https://example.test/staff-invite#sample-invitation" };
    }
    throw new Error("This action is unavailable in the sample workspace.");
  };
}

function sampleRequests() {
  const profiles = {
    staff: { name: "Sample staff", email: sampleEmail, password: samplePassword },
    academic: { name: "Sample academic supervisor", email: academicEmail, password: samplePassword, signedIn: false },
  };
  const previousDay = new Date(day() + "T00:00:00Z");
  previousDay.setUTCDate(previousDay.getUTCDate() - 1);
  const records = {
    attendance: [{
      attendance_id: 1, date: previousDay.toISOString().slice(0, 10), status: "Present",
      check_in: "08:30", check_out: "17:30", time_source: "Server clock",
    }],
    activities: [{
      activity_id: 1, date: day(), title: "Review book orders",
      description: "Matched the order list against stock records.", hours_spent: 1,
    }],
  };
  function account(profile, acceptPath) {
    return async (path, method, data) => {
      if (method === "POST" && path === acceptPath) {
        if (data.name && data.password) {
          profile.name = data.name;
          profile.password = data.password;
          profile.signedIn = false;
        } else if (!profile.signedIn) throw Error("Sign in to the sample supervisor account before accepting.");
        return;
      }
      if (method === "POST" && path === "login" && data.email.toLowerCase() === profile.email.toLowerCase() && data.password === profile.password) {
        profile.signedIn = true;
        return;
      }
      throw Error("Use the sample invitation email and the password you chose.");
    };
  }
  return {
    profiles,
    student: sampleWorkspace("student", profiles, records),
    sv_internship: sampleWorkspace("sv_internship", profiles, records),
    staff: sampleWorkspace("staff", profiles, records),
    sv_academic: sampleWorkspace("sv_academic", profiles, records),
    staffAccount: account(profiles.staff, "accept-staff"),
    academicAccount: account(profiles.academic, "accept"),
  };
}

const steps = [
  { tab: "sops", title: "Find a company procedure", text: "Search the SOP library by task or category, then read the procedure on the page." },
  { tab: "attendance", title: "Record your attendance", text: "Choose an attendance status and clock in. The workspace shows your recorded time and lets you clock out." },
  { tab: "activities", title: "Save a daily activity", text: "Enter the date, task, description, and hours. You can attach photos to saved activities in your account." },
  { tab: "logbook", title: "Choose your export dates", text: "Select a date range for an editable Word logbook with your attendance, activities, and photos." },
  { tab: "staff-invitations", flow: "staff", role: "sv_internship", title: "Invite a staff member", text: "Open Invite staff, enter their email, create an invitation and copy the single-use link to share with them." },
  { tab: "staff-accept", flow: "staff", role: "staff", account: "staff", label: "Accept invitation", title: "Create the staff account", text: "Open the invitation, enter a name and password, then log in with the invited email." },
  { tab: "staff-sops", flow: "staff", role: "staff", label: "Staff SOP access", title: "Read company procedures", text: "Staff land in the SOP library. Search a procedure and open its attachments. The other workspace sections and editing controls are unavailable to staff." },
  { tab: "invite", flow: "academic", role: "student", label: "Invite supervisor", title: "Invite your academic supervisor", text: "Open Academic supervisor, enter their email and create an invitation. Copy the link and send it directly to your supervisor, for example through WhatsApp." },
  { tab: "academic-accept", flow: "academic", role: "sv_academic", account: "academic", workspaceTab: "attendance", label: "Accept invitation", title: "Accept the academic invitation", text: "New supervisors create an account and sign in. An existing supervisor can log in and accept the invitation using the account they already have." },
  { tab: "academic-attendance", flow: "academic", role: "sv_academic", workspaceTab: "attendance", label: "Review attendance", title: "Review a student’s attendance", text: "Open Attendance and select the linked student to review their attendance status, clock-in and clock-out times." },
  { tab: "academic-activities", flow: "academic", role: "sv_academic", workspaceTab: "activities", label: "Review activities", title: "Review a student’s daily activities", text: "Open Daily activities to read the student’s tasks, hours, descriptions and photos. Linked student records are read-only for academic supervisors." },
];
const flows = [
  ["internship", "Internship"], ["academic", "Academic supervision"], ["staff", "Staff onboarding"],
];
const tabFor = step => step.workspaceTab || (step.role === "staff" ? "sops" : step.tab);
const travelTime = 850;
const actionPause = 330;

function setInput(input, value) {
  const prototype = input.ownerDocument.defaultView[input.tagName === "TEXTAREA" ? "HTMLTextAreaElement" : "HTMLInputElement"].prototype;
  Object.getOwnPropertyDescriptor(prototype, "value").set.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

export function WorkspaceWalkthrough() {
  const [requests] = useState(sampleRequests);
  const [index, setIndex] = useState(0);
  const [onboardingStage, setOnboardingStage] = useState("invite");
  const [cursor, setCursor] = useState(null);
  const [playing, setPlaying] = useState(false);
  const frame = useRef(null);
  const viewport = useRef(null);
  const run = useRef(0);
  const step = steps[index];
  const flow = step.flow || "internship";
  const role = step.role || "student";
  const accepting = Boolean(step.account);
  const showingAccount = accepting && onboardingStage !== "workspace";
  const workspaceTab = tabFor(step);
  const profile = accepting ? requests.profiles[step.account] : null;
  const windowTitle = showingAccount
    ? `${step.account === "staff" ? "Staff" : "Academic supervisor"} ${onboardingStage === "invite" ? "invitation" : "login"}`
    : { student: "Student workspace", sv_internship: "Internship supervisor workspace", staff: "Staff workspace", sv_academic: "Academic supervisor workspace" }[role];

  useEffect(() => () => { run.current += 1; }, []);

  function stop() {
    run.current += 1;
    setPlaying(false);
    setCursor(null);
  }

  function choose(next) {
    stop();
    setIndex(next);
    setOnboardingStage("invite");
    viewport.current.scrollTop = 0;
    if (!showingAccount && !steps[next].account && (steps[next].role || "student") === role)
      viewport.current.querySelector(`[data-workspace-tab="${tabFor(steps[next])}"]`)?.click();
  }

  async function play() {
    const id = ++run.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const advance = (ms) => new Promise((resolve) => setTimeout(resolve, reduced ? 20 : ms));
    setPlaying(true);
    viewport.current.scrollTop = 0;
    if (accepting) setOnboardingStage("invite");
    setCursor(reduced ? null : { x: 20, y: 20, click: false });
    const pointAt = async (find, action) => {
      let element;
      for (let tries = 0; tries < 15 && id === run.current; tries += 1) {
        element = typeof find === "function" ? find() : viewport.current.querySelector(find);
        if (element) break;
        await advance(55);
      }
      if (!element || id !== run.current) return;
      let rect = element.getBoundingClientRect();
      const bounds = viewport.current.getBoundingClientRect();
      if (rect.top < bounds.top || rect.bottom > bounds.bottom)
        viewport.current.scrollTop += rect.top - bounds.top - 35;
      rect = element.getBoundingClientRect();
      const stage = frame.current.getBoundingClientRect();
      const position = { x: rect.left - stage.left + Math.min(rect.width / 2, 56), y: rect.top - stage.top + rect.height / 2 };
      if (!reduced) setCursor({ ...position, moving: true, click: false });
      await advance(travelTime);
      if (id !== run.current) return;
      if (action) action(element);
      if (!reduced) setCursor({ ...position, moving: false, click: Boolean(action) });
      await advance(actionPause);
    };
    const click = (element) => element.click();
    const type = (value) => (element) => setInput(element, value);
    try {
      if (!accepting) await pointAt(`[data-workspace-tab="${workspaceTab}"]`, click);
      if (step.tab === "sops") {
        await pointAt('input[name="sop-search"]', type("Order processing"));
        await pointAt(".workspace article h3");
      } else if (step.tab === "attendance") {
        await pointAt('.clock-panel select[name="status"]');
        const clockIn = () => [...viewport.current.querySelectorAll(".clock-panel button")]
          .find((button) => button.textContent.trim() === "Clock in");
        await pointAt(() => clockIn() ?? viewport.current.querySelector(".recorded-time"),
          (element) => { if (element === clockIn()) click(element); });
      } else if (step.tab === "activities") {
        for (const [field, value] of [["date", day()], ["title", "Check incoming orders"], ["description", "Reviewed quantities before confirming the delivery."], ["hours_spent", "1"]])
          await pointAt(`[name="${field}"]`, type(value));
        await pointAt('.workspace form button[type="submit"], .workspace form .button', click);
      } else if (step.tab === "logbook") {
        await pointAt('input[name="from"]', type(day()));
        await pointAt('input[name="to"]', type(day()));
        await pointAt(".workspace form .button", click);
        await pointAt('.workspace form [role="status"]');
      } else if (step.tab === "staff-invitations" || step.tab === "invite") {
        await pointAt('input[name="email"]', type(step.tab === "invite" ? academicEmail : sampleEmail));
        await pointAt(".workspace form .button", click);
        await pointAt(".workspace input[readonly]");
        await pointAt(() => [...viewport.current.querySelectorAll(".workspace button")]
          .find(button => button.textContent.trim() === "Copy link"), click);
      } else if (accepting) {
        await pointAt('input[name="name"]', type(step.account === "academic" ? "Sample academic supervisor" : "Sample staff"));
        await pointAt('input[name="password"]', type(samplePassword));
        await pointAt(".workspace form .button", click);
        await pointAt('input[name="email"]', type(profile.email));
        await pointAt('input[name="password"]', type(samplePassword));
        await pointAt(".workspace form .button", click);
        await pointAt(`[data-workspace-tab="${workspaceTab}"]`);
      } else if (step.tab === "staff-sops") {
        await pointAt('input[name="sop-search"]', type("Order processing"));
        await pointAt(".workspace article h3");
        await pointAt(".workspace article details:not([open]) summary", click);
        await pointAt(".workspace article details[open] a");
      } else if (step.tab === "academic-attendance" || step.tab === "academic-activities") {
        await pointAt(".workspace label select");
        await pointAt(".workspace article h3");
        if (step.tab === "academic-activities") {
          await pointAt(() => [...viewport.current.querySelectorAll(".workspace article")]
            .find(article => article.querySelector("h3")?.textContent === "Review book orders")?.querySelector("details:not([open]) summary"), click);
          await pointAt(".workspace article details[open] a");
        }
      }
    } finally {
      if (id === run.current) {
        setPlaying(false);
        setCursor(null);
      }
    }
  }

  return (
    <section className="landing-tutorial" id="walkthrough" aria-labelledby="walkthrough-title">
      <div className="wrap">
        <div className="landing-section-head">
          <p className="landing-kicker">Interactive walkthrough</p>
          <h2 id="walkthrough-title">See AsheIntern in action.</h2>
          <p>Play a cursor-led demo on the real workspace screens, or try the sample controls yourself.</p>
        </div>
        <div className="landing-demo">
          <div className="demo-guide">
            <div className="demo-flow" role="group" aria-label="Walkthrough audience">
              {flows.map(([key, label]) => (
                <button key={key} type="button" className="glass" aria-pressed={flow === key}
                  onClick={() => choose(steps.findIndex(item => (item.flow || "internship") === key))}>{label}</button>
              ))}
            </div>
            <ol className="demo-steps" aria-label="Walkthrough steps">
              {steps.map((item, i) => (item.flow || "internship") === flow && (
                <li key={item.tab}><button type="button" className="glass" aria-current={index === i ? "step" : undefined} onClick={() => choose(i)}>{item.label || workspaceSectionLabels[item.tab]}</button></li>
              ))}
            </ol>
            <div className="demo-instructions" aria-live="polite">
              <h3>{step.title}</h3>
              <p>{step.text}</p>
              {accepting && <p>Try the sample email <strong>{profile.email}</strong>{step.account === "academic" && <>. For an existing sample account, use <strong>{samplePassword}</strong></>}.</p>}
              <button type="button" className="button glass demo-play" onClick={playing ? stop : play}>
                {playing ? "Stop demonstration" : "Play demonstration"}
              </button>
            </div>
          </div>
          <div className="demo-workspace demo-live" ref={frame} aria-label={`${windowTitle} with sample data`}>
            <div className="demo-window-bar"><span>{windowTitle}</span><span>Sample data</span></div>
            <div className="demo-live-viewport" ref={viewport} tabIndex={0} aria-label="Scrollable workspace preview">
              {showingAccount ? (
                <Account key={onboardingStage} path={onboardingStage === "invite" ? (step.account === "staff" ? "/staff-invite" : "/invite") : "/login"}
                  request={step.account === "staff" ? requests.staffAccount : requests.academicAccount} demo token="sample-invitation"
                  demoLoginDestination={onboardingStage === "existing-login" ? "/invite#sample-invitation" : `/workspace?view=${workspaceTab}`}
                  navigate={url => {
                    setOnboardingStage(url.startsWith("/invite") ? "invite" : url.startsWith("/login") ? (url.includes("existing=1") ? "existing-login" : "login") : "workspace");
                    viewport.current.scrollTop = 0;
                  }} />
              ) : (
                <Workspace key={role} request={requests[role]} demo initialTab={workspaceTab} />
              )}
            </div>
            {cursor && <div className="walkthrough-pointer" aria-hidden="true" data-moving={Boolean(cursor.moving)}
              style={{ "--cursor-x": `${cursor.x}px`, "--cursor-y": `${cursor.y}px`, "--cursor-travel": `${travelTime}ms` }}>
              <span className="walkthrough-trail" />
              <span className="walkthrough-trail" />
              <span className="walkthrough-cursor" data-click={cursor.click}>
                <svg viewBox="0 0 28 32"><path d="M3 2 24 18 14 19 10 29Z" fill="#ffdc24" stroke="#100d39" strokeWidth="2.2" strokeLinejoin="round" /></svg>
              </span>
            </div>}
          </div>
        </div>
      </div>
    </section>
  );
}
