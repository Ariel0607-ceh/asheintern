import React from "react";
import { WorkspaceWalkthrough } from "./WorkspaceWalkthrough.jsx";
import "./landing.css";
import { GraduationCap, Users, BriefcaseBusiness, ShieldCheck, BookOpen, ClipboardList, FileText, ArrowRight, Play } from "lucide-react";

const features = [
  {
    icon: "book",
    title: "Find company procedures",
    text: "Search the SOP library by task, category, or keyword. Read the instructions and open supporting files from your workspace.",
  },
  {
    icon: "activity",
    title: "Record your internship",
    text: "Clock in and clock out or enter attendance manually. Record daily tasks and hours, and attach photos to your activities.",
  },
  {
    icon: "document",
    title: "Share progress and submit",
    text: "Invite your academic supervisor, let your internship supervisor review your records, and export an editable Word logbook with photos under the right activities.",
  },
];

const roles = [
  [GraduationCap, "Student", "Clock in and clock out, record your work, read the company SOPs, and download your own editable Word logbook."],
  [Users, "Academic supervisor", "Accept a student’s invitation to review their attendance and daily activities. You can also read the company SOPs."],
  [BriefcaseBusiness, "Internship supervisor", "Maintain the SOP library, invite staff, review student records, and deactivate accounts when access ends."],
  [ShieldCheck, "Staff", "Accept an invitation to read company procedures and open supporting files in the SOP library."],
];

const icons = { activity:ClipboardList, book:BookOpen, document:FileText, arrow:ArrowRight, play:Play };
function Icon({ name }) { const Component = icons[name]; return <Component strokeWidth={1.75} aria-hidden="true" />; }

function Hero() {
  return (
    <section className="landing-hero" aria-labelledby="landing-title">
      <div className="wrap landing-hero-grid">
        <div className="landing-intro" data-enter>
          <p className="landing-kicker">Ashe Enterprise SOP library</p>
          <h1 id="landing-title">Find the right SOP. <em>Get to work.</em></h1>
          <p className="landing-lead">
            Find Ashe Enterprise procedures for daily operations and onboarding. Interns can also
            record attendance and activities, then export an editable Word logbook.
          </p>
          <div className="landing-actions">
            <a href="/login?view=sops" className="button glass">Log in to find SOPs <Icon name="arrow" /></a>
            <a href="#walkthrough" className="landing-watch glass"><Icon name="play" /> See the walkthrough</a>
          </div>
        </div>
        <div className="landing-hero-visual" data-enter>
          <div className="landing-photo-outline" aria-hidden="true" />
          <picture>
            <source media="(max-width: 680px)" srcSet="/sop-hero-640.webp" />
            <img src="/sop-hero-1080.webp" width="1080" height="608"
              alt="A staff member guiding an intern through a printed SOP checklist"
              fetchPriority="high" />
          </picture>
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
              <h2 id="about-title">Company procedures, in one place.</h2>
              <p>AsheIntern is Ashe Enterprise’s internal reference for standard operating procedures. Invited staff, interns and supervisors can find instructions for daily work. Interns and supervisors also use the workspace to manage placements.</p>
            </div>
            <div className="landing-features">
              {features.map(({ icon, title, text }) => (
                <article key={title} className={`landing-feature-${icon}`}>
                  <span className="landing-feature-icon"><Icon name={icon} /></span>
                  <span className="landing-feature-watermark" aria-hidden="true"><Icon name={icon} /></span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <WorkspaceWalkthrough />
        <section id="roles" className="landing-roles" aria-labelledby="roles-title">
          <div className="wrap">
            <div className="landing-section-head">
              <h2 id="roles-title">Who uses AsheIntern?</h2>
            </div>
            <div className="landing-role-list">
              {roles.map(([RoleIcon, role, text]) => <article key={role}><span className="landing-role-icon"><RoleIcon strokeWidth={1.7} aria-hidden="true" /></span><h3>{role}</h3><p>{text}</p></article>)}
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
              <a className="navlink glass footer-privacy" href="/privacy.html">Privacy</a>
              <a className="navlink glass" href="#content">Back to top ↑</a>
            </nav>
          </div>
        </div>
      </footer>
    </>
  );
}
