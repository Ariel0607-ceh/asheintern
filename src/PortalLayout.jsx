import React from "react";
import { BookOpen, CalendarCheck, CalendarDays, ClipboardList, Clock3, FileText, GraduationCap, LibraryBig, LogOut, MailPlus, Search, ShieldCheck, Users, UserRound, CircleCheck, FolderOpen, Timer, CalendarRange, ChevronRight } from "lucide-react";

const icons = { attendance: CalendarCheck, activities: ClipboardList, sops: LibraryBig, logbook: FileText, invite: GraduationCap, "staff-invitations": MailPlus, users: Users };

export function SectionIcon({ tab, size = 20, ...props }) {
  const Icon = icons[tab] || BookOpen;
  return <Icon size={size} strokeWidth={1.75} aria-hidden="true" {...props} />;
}

const copy = {
  attendance: "Track attendance, working times and daily status.",
  activities: "Document daily work, hours and supporting evidence.",
  sops: "Find company procedures, training materials and reference files.",
  logbook: "Create an editable Word logbook for your internship records.",
  invite: "Connect with your university supervisor.",
  "staff-invitations": "Give invited staff secure access to company procedures.",
  users: "Review and manage registered workspace accounts.",
};

export function initials(name = "") {
  return name.trim().split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase()).join("") || "A";
}

export function PortalSidebar({ actor, roleLabel, tabs, labels, tab, onTab, dirty, onLogout, demo, tools }) {
  return <aside className="portal-sidebar">
    <div className="portal-brand">
      {demo ? <img src="/ashe-wordmark.png?v=2" alt="AsheIntern" /> : <a href="/" aria-label="AsheIntern home"><img src="/ashe-wordmark.png?v=2" alt="AsheIntern" /></a>}
    </div>
    <div className="portal-nav-label">Workspace</div>
    <nav aria-label="Workspace sections">
      {tabs.map(key => <button key={key} className="glass portal-nav-item" aria-pressed={tab === key} data-workspace-tab={key} onClick={() => onTab(key)}>
        <SectionIcon tab={key} /><span>{labels[key]}</span>
        {key === "sops" && dirty && <span className="sop-draft-nav-dot" aria-hidden="true" title="Unsaved SOP draft" />}
        {tab === key && <ChevronRight className="portal-nav-arrow" size={16} aria-hidden="true" />}
      </button>)}
    </nav>
    <div className="portal-sidebar-footer">
      <div className="portal-account"><div className="portal-avatar">{initials(actor.name)}</div><div><strong>{actor.name}</strong><small>{roleLabel}</small></div></div>
      <div className="portal-footer-tools">{tools}</div>
      <button className="glass portal-logout" disabled={demo} onClick={onLogout}><LogOut size={17} aria-hidden="true" /> Log out</button>
    </div>
  </aside>;
}

export function PortalHeader({ actor, roleLabel, tab, sectionLabel, demo }) {
  const Title = demo ? "h3" : "h1";
  const date = new Intl.DateTimeFormat("en-MY", { weekday:"long", day:"numeric", month:"long", year:"numeric", timeZone:"Asia/Kuala_Lumpur" }).format(new Date());
  return <>
    <div className="portal-welcome">
      <div className="portal-welcome-copy"><div className="portal-welcome-kicker"><ShieldCheck size={15} aria-hidden="true" /> {roleLabel} workspace</div>
        <Title className={demo ? "workspace-demo-title" : undefined}>{actor.name}</Title>
        <div className="portal-date"><CalendarDays size={17} aria-hidden="true" />{date}</div>
      </div>
      <div className="portal-welcome-symbol" aria-hidden="true"><SectionIcon tab={tab} size={72} /><i /><b /></div>
    </div>
    <div className="portal-section-heading"><div className="portal-section-icon"><SectionIcon tab={tab} size={25} /></div><div><h2>{sectionLabel}</h2><p>{copy[tab]}</p></div></div>
  </>;
}

export function PortalMetrics({ rows, visibleRows, tab, listState }) {
  if (listState !== "ready" || !["attendance","activities","sops","users"].includes(tab)) return null;
  let stats = [];
  if (tab === "attendance") {
    stats = [[CalendarCheck, "Recorded days", rows.length, "indigo"], [CircleCheck, "Present", rows.filter(r=>r.status==="Present").length, "green"], [Timer,"Late",rows.filter(r=>r.status==="Late").length,"amber"], [CalendarRange,"Absent / leave",rows.filter(r=>["Absent","Leave"].includes(r.status)).length,"slate"]];
  } else if (tab === "activities") {
    const hours = rows.reduce((total,r)=>total+(Number(r.hours_spent)||0),0);
    stats = [[ClipboardList,"Activities",rows.length,"indigo"],[Clock3,"Hours recorded",Number(hours.toFixed(2)),"amber"],[CalendarDays,"Work days",new Set(rows.map(r=>r.date)).size,"green"]];
  } else if (tab === "sops") {
    stats = [[LibraryBig,"Company procedures",rows.length,"indigo"],[FolderOpen,"Categories",new Set(rows.map(r=>r.category).filter(Boolean)).size,"amber"],[Search,"Matching results",visibleRows.length,"green"]];
  } else {
    stats = [[Users,"Registered accounts",rows.length,"indigo"],[CircleCheck,"Active",rows.filter(r=>!r.deactivated_at).length,"green"],[UserRound,"Archived",rows.filter(r=>r.deactivated_at).length,"slate"]];
  }
  return <div className="portal-metrics">{stats.map(([Icon,label,value,tone])=><div className={`portal-metric ${tone}`} key={label}><span className="portal-metric-icon"><Icon size={19} strokeWidth={1.8} aria-hidden="true" /></span><div><span>{label}</span><strong>{value}</strong></div></div>)}</div>;
}

const weekdayFormat = new Intl.DateTimeFormat("en-MY", { weekday: "long", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("en-MY", { month: "long", year: "numeric", timeZone: "UTC" });

export function RecordList({ rows, tab, children }) {
  if (!["attendance", "activities"].includes(tab)) return rows.map(children);
  const months = new Map();
  for (const record of [...rows].sort((a, b) => b.date.localeCompare(a.date))) {
    const month = record.date.slice(0, 7);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push(record);
  }
  return <div className="record-months">{[...months].map(([month, records], index) => (
    <details className={`record-month ${tab === "attendance" ? "attendance-month" : "activity-month"}`} key={month} open={index === 0}>
      <summary><span className="record-month-icon"><CalendarDays size={20} aria-hidden="true" /></span><span className="record-month-name">{monthFormat.format(new Date(`${month}-01T00:00:00Z`))}<small>{records.length} {records.length === 1 ? "record" : "records"}</small></span><ChevronRight className="record-month-chevron" size={20} aria-hidden="true" /></summary>
      <div className="record-month-records">{records.map(children)}</div>
    </details>
  ))}</div>;
}

export function RecordHeading({ record, tab, roleLabel }) {
  const r = record;
  const time = value => value ? String(value).slice(0,5) : "—";
  const status = r.status?.toLowerCase();
  if(tab === "attendance") return <>
    <div className="portal-record-heading"><div className="portal-record-icon"><CalendarCheck size={21} aria-hidden="true" /></div><div><div className="attendance-date"><h3>{r.date}</h3><span className="attendance-weekday">{weekdayFormat.format(new Date(`${r.date}T00:00:00Z`))}</span></div><small>{r.time_source || "Attendance record"}</small></div><span className={`portal-pill ${status || "neutral"}`}>{r.status || "Recorded"}</span></div>
    <div className="portal-attendance-values"><div><span>Clock in</span><strong>{time(r.check_in)}</strong></div><div><span>Clock out</span><strong>{time(r.check_out)}</strong></div></div>{r.remarks && <p className="portal-record-description">{r.remarks}</p>}
  </>;
  if(tab === "activities") return <><div className="portal-record-heading"><div className="portal-record-icon"><ClipboardList size={21} aria-hidden="true" /></div><div><h3>{r.title}</h3><div className="attendance-date"><small>{r.date}</small><span className="attendance-weekday">{weekdayFormat.format(new Date(`${r.date}T00:00:00Z`))}</span></div></div><span className="portal-pill hours"><Clock3 size={14} aria-hidden="true" />{r.hours_spent} h</span></div><p className="portal-record-description">{r.description}</p></>;
  if(tab === "sops") return <div className="portal-record-heading"><div className="portal-record-icon sop-record-icon"><BookOpen size={23} aria-hidden="true" /></div><div><h3>{r.title}</h3><p className="sop-category portal-category">{r.category}</p></div></div>;
  return <div className="portal-record-heading"><div className="portal-record-icon portal-user-icon">{initials(r.name)}</div><div><h3>{r.name}</h3><small>{r.email}</small><span className="portal-role-tag">{roleLabel}</span></div><span className={`portal-pill ${r.deactivated_at ? "neutral" : "present"}`}>{r.deactivated_at ? "Inactive" : "Active"}</span></div>;
}

export function PortalEmpty({ children }) {
  return <div className="portal-empty"><FolderOpen size={33} strokeWidth={1.5} aria-hidden="true" /><p role="status">{children}</p></div>;
}
