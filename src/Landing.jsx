import React, { useState } from "react";
import "./landing.css";

const features = [
  {
    icon: "clock",
    title: "Track attendance",
    text: "Check in and out, or enter your attendance status manually. Your records stay together throughout your placement.",
  },
  {
    icon: "activity",
    title: "Keep evidence of your work",
    text: "Record tasks and hours, attach photos, and read the company’s standard operating procedures as you work.",
  },
  {
    icon: "document",
    title: "Share progress and submit",
    text: "Invite your academic supervisor, let your internship supervisor review your records, and export an editable Word logbook with photos under the right activities.",
  },
];

const steps = [
  {
    icon: "clock",
    label: "Attendance",
    title: "Start your workday",
    text: "Open Attendance, choose your status, and check in. The app records your time in Kuala Lumpur.",
    action: "Try check-in",
    done: "Checked in at 8:42 AM",
  },
  {
    icon: "activity",
    label: "Daily activities",
    title: "Record what you did",
    text: "Add the task, time spent, and a short description. After you save it, open Attachments to add a photo.",
    action: "Save sample activity",
    done: "Sample activity saved",
  },
  {
    icon: "book",
    label: "SOP library",
    title: "Find a company procedure",
    text: "Use the SOP library to search for the procedure you need and open its attachments.",
    action: "Open sample SOP",
    done: "Order processing procedure opened",
  },
  {
    icon: "document",
    label: "Word logbook",
    title: "Download your logbook",
    text: "Choose the dates you need. AsheIntern puts your attendance, activities, and photos into an editable Word document.",
    action: "Preview the export",
    done: "Word logbook preview ready",
  },
];

const roles = [
  ["Student", "Check in and out, record your work, read the company SOPs, and download your own editable Word logbook."],
  ["Academic supervisor", "Accept a student’s invitation to review their attendance and daily activities. You can also read the company SOPs."],
  ["Internship supervisor", "Review student attendance and activities, maintain the SOP library, and deactivate accounts when access ends."],
];

const iconPaths = {
  clock: "M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  activity: "M8 6H5v15h14V6h-3m-8 6h8m-8 4h5M9 3h6v6H9z",
  book: "M12 6a8 8 0 0 0-8-2v15a8 8 0 0 1 8 2m0-15a8 8 0 0 1 8-2v15a8 8 0 0 0-8 2m0-15v15",
  document: "M6 3h8l4 4v14H6zm8 0v5h4M9 12h6m-6 4h6",
  check: "m5 12 4 4L19 6",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  play: "m9 5 11 7-11 7z",
};

function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={iconPaths[name]} />
    </svg>
  );
}

function Hero() {
  return (
    <section className="landing-hero" aria-labelledby="landing-title">
      <div className="wrap landing-hero-grid">
        <div className="landing-intro" data-enter>
          <p className="landing-kicker">Internship attendance &amp; logbook</p>
          <h1 id="landing-title">Your logbook. <em>Ready to hand in.</em></h1>
          <p className="landing-lead">
            Track attendance, log tasks with photos, and share progress with your supervisors.
            When it’s time to submit, download your logbook as an editable Word document.
          </p>
          <div className="landing-actions">
            <a href="/signup" className="button glass">Create student account <Icon name="arrow" /></a>
            <a href="#walkthrough" className="landing-watch glass"><Icon name="play" /> See how it works</a>
          </div>
        </div>
        <div className="landing-hero-visual" data-enter>
          <picture>
            <source media="(max-width: 680px)" srcSet="/internship-hero-640.webp" />
            <img src="/internship-hero-1080.webp" width="1080" height="1350"
              alt="An intern working on a laptop beside an office window"
              fetchPriority="high" />
          </picture>
          <div className="landing-hero-record">
            <span className="landing-record-icon"><Icon name="clock" /></span>
            <div><strong>Checked in</strong><span>Kuala Lumpur time</span></div>
            <time dateTime="08:42">8:42 AM</time>
          </div>
        </div>
      </div>
    </section>
  );
}

function DemoContent({ step, done }) {
  switch (step) {
    case 0:
      return <>
        <div className="demo-field"><span>Status</span><strong>Present</strong></div>
        <div className="demo-clock"><strong aria-hidden={!done}>{done ? "8:42" : "--:--"}</strong><span>{done ? "AM" : "Awaiting check-in"}</span></div>
      </>;
    case 1:
      return <>
        <div className="demo-field"><span>Task</span><strong>Review book orders</strong></div>
        <div className="demo-field"><span>Time spent</span><strong>1 h</strong></div>
        <div className="demo-note">{done ? "The activity is ready for a photo attachment." : "Checked the order list against the stock records."}</div>
      </>;
    case 2:
      return <>
        <div className="demo-field"><span>Search SOPs</span><strong>Order processing</strong></div>
        <div className="demo-note">{done ? "Check the requested title and quantity against the purchase order before confirming stock." : "Order processing procedure"}</div>
      </>;
    default:
      return <>
        <div className="demo-field"><span>Date range</span><strong>11 to 15 December</strong></div>
        <div className="demo-file"><Icon name="document" /><strong>Internship logbook.docx</strong></div>
        <div className="demo-note">{done ? "The Word document includes editable entries and photos placed beneath their activities." : "Attendance, daily activities, and photos"}</div>
      </>;
  }
}

function Walkthrough() {
  const [index, setIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const step = steps[index];

  function selectStep(next) {
    if (next === index) return;
    setIndex(next);
    setCompleted(false);
  }

  return (
    <section className="landing-tutorial" id="walkthrough" aria-labelledby="walkthrough-title">
      <div className="wrap">
        <div className="landing-section-head">
          <p className="landing-kicker">Interactive walkthrough</p>
          <h2 id="walkthrough-title">Try a day in AsheIntern.</h2>
          <p>Choose a step and try it using sample records.</p>
        </div>
        <div className="landing-demo">
          <div className="demo-guide">
            <ol className="demo-steps" aria-label="Walkthrough steps">
              {steps.map((item, i) => (
                <li key={item.label}>
                  <button className="glass" type="button" aria-current={index === i ? "step" : undefined}
                    aria-controls="demo-instructions" onClick={() => selectStep(i)}>
                    <Icon name={item.icon} /> <span>{item.label}</span>
                  </button>
                </li>
              ))}
            </ol>
            <div className="demo-instructions" id="demo-instructions" aria-live="polite">
              <div className="demo-change" key={index}>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            </div>
          </div>
          <div className="demo-workspace" aria-label="Student workspace preview">
            <div className="demo-window-bar"><span>Student workspace</span><span>Sample</span></div>
            <div className="demo-workspace-body">
              <div className="demo-change" key={`${index}-${completed}`}>
                <h3>{step.label}</h3>
                <DemoContent step={index} done={completed} />
              </div>
              <div className="demo-controls">
                <button type="button" className="button glass" aria-disabled={completed}
                  onClick={() => setCompleted(true)}>{step.action}</button>
                <button type="button" className="demo-next glass" onClick={() => selectStep((index + 1) % steps.length)}>
                  {index < steps.length - 1 ? "Next step" : "Start over"} <Icon name="arrow" />
                </button>
              </div>
              <div className="demo-result" role="status">
                {completed && <span className="demo-change"><Icon name="check" /> {step.done}</span>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Landing({ footerBrand, installButton }) {
  return (
    <>
      <main id="content" className="landing">
        <Hero />
        <section className="landing-about" id="about" aria-labelledby="about-title">
          <div className="wrap">
            <div className="landing-section-head">
              <p className="landing-kicker">About AsheIntern</p>
              <h2 id="about-title">One record of your whole placement.</h2>
              <p>AsheIntern is a workspace for students and their internship and academic supervisors, from the first day of training to the final submission.</p>
            </div>
            <div className="landing-features">
              {features.map(({ icon, title, text }) => (
                <article key={title}>
                  <span className="landing-feature-icon"><Icon name={icon} /></span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <Walkthrough />
        <section id="roles" className="landing-roles" aria-labelledby="roles-title">
          <div className="wrap">
            <div className="landing-section-head">
              <h2 id="roles-title">Who uses AsheIntern?</h2>
            </div>
            <div className="landing-role-list">
              {roles.map(([role, text]) => <article key={role}><h3>{role}</h3><p>{text}</p></article>)}
            </div>
            <div className="landing-actions">
              <a href="/signup" className="button glass">Create student account <Icon name="arrow" /></a>
            </div>
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="wrap">
          <div className="landing-footer-row mast">
            {footerBrand}
            <nav aria-label="Footer navigation">
              {installButton}
              <a className="navlink glass" href="/privacy.html">Privacy notice</a>
              <a className="navlink glass" href="#content">Back to top ↑</a>
            </nav>
          </div>
        </div>
      </footer>
    </>
  );
}
