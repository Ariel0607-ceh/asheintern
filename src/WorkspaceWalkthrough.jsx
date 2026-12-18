import React, { useEffect, useRef, useState } from "react";
import { Account, Workspace, workspaceSectionLabels } from "./Workspace.jsx";

const day = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kuala_Lumpur", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date());

const sampleEmail = "staff@example.test";
const samplePassword = "Sample-pass";

function sampleWorkspace(role, staff) {
  const attendance = [];
  const activities = [{
    activity_id: 1, date: day(), title: "Review book orders",
    description: "Matched the order list against stock records.", hours_spent: 1,
  }];
  const sops = [
    { sop_id: 1, title: "Order processing", category: "Book orders", content: "Check the title and quantity against the purchase order before confirming stock." },
    { sop_id: 2, title: "Receiving stock", category: "Warehouse", content: "Check the delivery against the packing list and record any differences." },
  ];
  return async (path, method = "GET", data) => {
    if (role === "staff" && (method !== "GET" || !/^(me|sops|files\/sops\/\d+)$/.test(path)))
      throw Error("Staff accounts can only read company procedures.");
    if (method === "GET") {
      if (path === "me") return {
        user_id: { student: 1, sv_internship: 2, staff: 3 }[role],
        name: { student: "Sample student", sv_internship: "Sample internship supervisor", staff: staff.name }[role],
        role,
      };
      if (path === "students") return [{ student_id: 1, name: "Sample student" }];
      if (path === "sops") return sops;
      if (path === "students/1/attendance") return attendance.slice();
      if (path === "students/1/activities") return activities.slice();
      if (path === "files/sops/1" && role === "staff") return [{ attachment_id: 1, filename: "Order checklist.pdf" }];
      if (path.startsWith("files/")) return [];
      if (path === "users" && role === "sv_internship") return [
        { user_id: 3, name: staff.name, email: staff.email, role: "staff" },
      ];
    }
    if (path === "students/1/clock" && method === "POST") {
      if (data.action === "in") attendance[0] = {
        attendance_id: 1, date: day(), status: data.status, check_in: "08:42", time_source: "Server clock",
      };
      else if (attendance[0]) attendance[0].check_out = "17:30";
      return;
    }
    if (path === "students/1/activities" && method === "POST") {
      activities.unshift({ ...data, activity_id: Date.now() });
      return;
    }
    if (path === "students/1/invite" && method === "POST")
      return { link: "Sample invitation only" };
    if (path === "staff-invitations" && method === "POST" && role === "sv_internship") {
      staff.email = data.email;
      return { link: "https://example.test/staff-invite#sample-invitation" };
    }
    throw new Error("This action is unavailable in the sample workspace.");
  };
}

function sampleRequests() {
  const profile = { name: "Sample staff", email: sampleEmail, password: samplePassword };
  return {
    profile,
    student: sampleWorkspace("student", profile),
    sv_internship: sampleWorkspace("sv_internship", profile),
    staff: sampleWorkspace("staff", profile),
    async account(path, method, data) {
      if (method === "POST" && path === "accept-staff") {
        profile.name = data.name;
        profile.password = data.password;
        return;
      }
      if (method === "POST" && path === "login" && data.email.toLowerCase() === profile.email.toLowerCase() && data.password === profile.password) return;
      throw Error("Use the sample invitation email and the password you chose.");
    },
  };
}

const steps = [
  { tab: "sops", title: "Find a company procedure", text: "Search the SOP library by task or category, then read the procedure on the page." },
  { tab: "attendance", title: "Record your attendance", text: "Choose an attendance status and clock in. The workspace shows your recorded time and lets you clock out." },
  { tab: "activities", title: "Save a daily activity", text: "Enter the date, task, description, and hours. You can attach photos to saved activities in your account." },
  { tab: "logbook", title: "Choose your export dates", text: "Select a date range for an editable Word logbook with your attendance, activities, and photos." },
  { tab: "staff-invitations", role: "sv_internship", title: "Invite a staff member", text: "Open Invite staff, enter their email, create an invitation and copy the single-use link to share with them." },
  { tab: "staff-accept", role: "staff", label: "Accept invitation", title: "Create the staff account", text: "Open the invitation, enter a name and password, then log in with the invited email." },
  { tab: "staff-sops", role: "staff", label: "Staff SOP access", title: "Read company procedures", text: "Staff land in the SOP library. Search a procedure and open its attachments. The other workspace sections and editing controls are unavailable to staff." },
];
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
  const staffFlow = Boolean(step.role);
  const role = step.role || "student";
  const accepting = step.tab === "staff-accept";
  const showingAccount = accepting && onboardingStage !== "workspace";
  const workspaceTab = role === "staff" ? "sops" : step.tab;
  const windowTitle = showingAccount
    ? onboardingStage === "invite" ? "Staff invitation" : "Staff login"
    : { student: "Student workspace", sv_internship: "Internship supervisor workspace", staff: "Staff workspace" }[role];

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
    if (!steps[next].role && role === "student")
      viewport.current.querySelector(`[data-workspace-tab="${steps[next].tab}"]`)?.click();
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
      } else if (step.tab === "staff-invitations") {
        await pointAt('input[name="email"]', type(sampleEmail));
        await pointAt(".workspace form .button", click);
        await pointAt(".workspace input[readonly]");
        await pointAt(() => [...viewport.current.querySelectorAll(".workspace button")]
          .find(button => button.textContent.trim() === "Copy link"), click);
      } else if (accepting) {
        await pointAt('input[name="name"]', type("Sample staff"));
        await pointAt('input[name="password"]', type(samplePassword));
        await pointAt(".workspace form .button", click);
        await pointAt('input[name="email"]', type(requests.profile.email));
        await pointAt('input[name="password"]', type(samplePassword));
        await pointAt(".workspace form .button", click);
        await pointAt('[data-workspace-tab="sops"]');
      } else if (step.tab === "staff-sops") {
        await pointAt('input[name="sop-search"]', type("Order processing"));
        await pointAt(".workspace article h3");
        await pointAt(".workspace article details:not([open]) summary", click);
        await pointAt(".workspace article details[open] a");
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
              <button type="button" className="glass" aria-pressed={!staffFlow} onClick={() => choose(0)}>Internship</button>
              <button type="button" className="glass" aria-pressed={staffFlow} onClick={() => choose(steps.findIndex(item => item.role))}>Staff onboarding</button>
            </div>
            <ol className="demo-steps" aria-label="Walkthrough steps">
              {steps.map((item, i) => Boolean(item.role) === staffFlow && (
                <li key={item.tab}><button type="button" className="glass" aria-current={index === i ? "step" : undefined} onClick={() => choose(i)}>{item.label || workspaceSectionLabels[item.tab]}</button></li>
              ))}
            </ol>
            <div className="demo-instructions" aria-live="polite">
              <h3>{step.title}</h3>
              <p>{step.text}</p>
              {accepting && <p>Try the sample email <strong>{requests.profile.email}</strong>.</p>}
              <button type="button" className="button glass demo-play" onClick={playing ? stop : play}>
                {playing ? "Stop demonstration" : "Play demonstration"}
              </button>
            </div>
          </div>
          <div className="demo-workspace demo-live" ref={frame} aria-label={`${windowTitle} with sample data`}>
            <div className="demo-window-bar"><span>{windowTitle}</span><span>Sample data</span></div>
            <div className="demo-live-viewport" ref={viewport} tabIndex={0} aria-label="Scrollable workspace preview">
              {showingAccount ? (
                <Account key={onboardingStage} path={onboardingStage === "invite" ? "/staff-invite" : "/login"}
                  request={requests.account} demo token="sample-invitation" navigate={url => {
                    setOnboardingStage(url.startsWith("/login") ? "login" : "workspace");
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
