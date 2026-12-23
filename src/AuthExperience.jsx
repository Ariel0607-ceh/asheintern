import React from "react";
import { ArrowLeft, BookOpen, ShieldCheck, LoaderCircle, CheckCircle2 } from "lucide-react";
import "./auth-experience.css";

export function AuthShell({ title, subtitle, mode = "login", demo = false, children }) {
  const Container = demo ? "div" : "main";
  const Title = demo ? "h3" : "h1";
  return <Container id={demo ? undefined : "content"} className={`workspace auth-page auth-${mode}${demo ? " auth-demo" : ""}`}>
    <div className="auth-layout">
      <aside className="auth-showcase">
        <div className="auth-brand">{demo ? <img src="/ashe-wordmark.png?v=2" alt="AsheIntern" /> : <a href="/" aria-label="AsheIntern home"><img src="/ashe-wordmark.png?v=2" alt="AsheIntern" /></a>}</div>
        <div className="auth-showcase-content">
          <span className="auth-showcase-icon"><BookOpen size={26} strokeWidth={1.7} aria-hidden="true" /></span>
          <p className="auth-showcase-title">Find the right SOP.<br/><em>Get to work.</em></p>
          <p className="auth-showcase-copy">Company procedures, internship records and supervision in one connected workspace.</p>
          <div className="auth-photo"><img src="/sop-hero-640.webp" alt="A staff member guiding an intern through a company procedure" /></div>
        </div>
        <div className="auth-showcase-footer"><ShieldCheck size={17} aria-hidden="true" /> Ashe Enterprise workspace</div>
      </aside>
      <section className="auth-content">
        {!demo && <div className="auth-topbar"><a href="/"><ArrowLeft size={17} aria-hidden="true" /> Back to home</a><a href="/privacy.html">Privacy notice</a></div>}
        <div className="auth-panel">
          <div className="auth-heading"><span className="auth-heading-icon"><ShieldCheck size={24} strokeWidth={1.8} aria-hidden="true" /></span><Title className={demo ? "workspace-demo-title" : undefined}>{title}</Title>{subtitle && <p>{subtitle}</p>}</div>
          {children}
        </div>
      </section>
    </div>
  </Container>;
}

export function WorkspaceTransition({ leaving = false, done = false, error, onRetry, demo = false }) {
  const Container = demo ? "div" : leaving ? "div" : "main";
  const title = error ? "Could not open workspace" : leaving ? (done ? "Signed out" : "Signing out…") : "Opening workspace…";
  return <Container id={!demo && !leaving ? "content" : undefined} className={`workspace-transition${leaving ? " transition-overlay" : ""}${demo ? " transition-demo" : ""}`} role="status" aria-live="polite">
    <div className="transition-card"><div className="transition-brand"><img src="/ashe-install-192.png" alt="AsheIntern"/>
      <svg className="transition-orbit" viewBox="0 0 124 124" aria-hidden="true">
        <rect x="1" y="1" width="122" height="122" rx="34" fill="none" stroke="rgba(255,255,255,.27)" />
        <circle className="transition-dot-rest" cx="62" cy="1" r="5.5" />
        <circle className="transition-dot-moving" r="5.5"><animateMotion dur="1.6s" repeatCount="indefinite" path="M62 1 H89 A34 34 0 0 1 123 35 V89 A34 34 0 0 1 89 123 H35 A34 34 0 0 1 1 89 V35 A34 34 0 0 1 35 1 H62 Z" /></circle>
      </svg>
    </div>
      <img className="transition-wordmark" src="/ashe-wordmark.png?v=2" alt="AsheIntern" />
      <h1>{title}</h1><p>{error || (leaving ? (done ? "See you next time." : "Closing your workspace securely.") : "Getting your workspace ready.")}</p>
      {error ? <button type="button" className="button glass" onClick={onRetry}>Retry</button> : done ? <CheckCircle2 className="transition-check" size={31} aria-hidden="true" /> : <div className="transition-progress" aria-hidden="true"><span /></div>}
    </div>
  </Container>;
}

export function BusyIcon() { return <LoaderCircle className="auth-spinner" size={19} aria-hidden="true" />; }

export function waitForWorkspaceTransition() {
  const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 150 : 1800;
  return new Promise(resolve => setTimeout(resolve, duration));
}
