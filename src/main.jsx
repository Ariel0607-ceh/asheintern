import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import {Account,Workspace} from './Workspace.jsx';

const roles = [
  ['Student', 'Check in and out, record the work you did and read the company SOPs. Choose a date range to download your own editable Word logbook.'],
  ['Academic supervisor', 'Accept a student’s invitation to review their attendance and daily activities. You can also read the company SOPs.'],
  ['Internship supervisor', 'Review student attendance and activities, maintain the SOP library and deactivate accounts when access ends.']
];
const activities = [['Reviewed order procedure', '1 h'], ['Updated stock list', '30 min']];
const tabs = ['Attendance', 'Activities', 'Logbook'];
function Wordmark() {
  return <a href="/" className="brand glass" aria-label="AsheIntern home"><img src="/ashe-wordmark.png?v=2" width="588" height="182" alt="AsheIntern" /></a>;
}
function InstallButton() {
  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] = useState(() => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true);
  const dialog = useRef(null);
  useEffect(() => {
    function ready(event) { event.preventDefault(); setPrompt(event); }
    function done() { setInstalled(true); setPrompt(null); }
    window.addEventListener('beforeinstallprompt', ready);
    window.addEventListener('appinstalled', done);
    return () => {
      window.removeEventListener('beforeinstallprompt', ready);
      window.removeEventListener('appinstalled', done);
    };
  }, []);
  async function install() {
    if (!prompt) { dialog.current.showModal(); return; }
    setPrompt(null);
    await prompt.prompt();
  }
  return installed ? null : <><button className="navlink glass" onClick={install}>Install app</button>
    <dialog ref={dialog} aria-labelledby="install-title"><h2 id="install-title">Install AsheIntern</h2>
      <p>On iPhone, open this page in Safari, tap Share, then Add to Home Screen.</p>
      <p>On Android or desktop, look for Install app or Add to Home screen in your browser menu.</p>
      <form method="dialog"><button className="button glass">Done</button></form>
    </dialog></>;
}
function DayPreview() {
  const [selected, setSelected] = useState(0);
  return <section className="sample" aria-label="Interactive sample student day">
    <div className="sample-head flex items-center justify-between"><b>Student workspace</b><span>Sample day</span></div>
    <div className="sample-body"><div className="day flex items-baseline justify-between"><h2>Today</h2><span>Fri, 11 Dec</span></div>
      <div className="selectors" role="group" aria-label="Choose a sample view">{tabs.map((name, i) =>
        <button key={name} className="glass" aria-pressed={selected === i} onClick={() => setSelected(i)}>{name}</button>)}</div>
      <div className="sample-content" aria-live="polite" key={selected}>
        {selected === 0 ? <><div className="spread"><span>Checked in at</span><span className="present">Present</span></div>
          <div className="clockline"><strong>8:42 <small>AM</small></strong><span className="dial" aria-hidden="true"><i/><i/></span></div>
          <div className="sample-foot">Kuala Lumpur time</div></>
          : selected === 1 ? <><h3>Daily activities</h3>{activities.map(([name, time]) => <div className="sample-row" key={name}><span>{name}</span><b>{time}</b></div>)}<div className="sample-foot">Total logged · 1 h 30 min</div></>
          : <><h3>Word logbook</h3><div className="sample-row"><span>Date range</span><b>11 Dec 2026</b></div><div className="sample-row"><span>Daily activities</span><b>2 entries</b></div><div className="sample-foot">Includes attendance and activity notes</div></>}
      </div></div>
  </section>;
}
function Header() {
  return <header><div className="wrap mast"><Wordmark/><nav aria-label="Main navigation"><a className="navlink glass" href="/#roles">Roles</a><InstallButton/><a className="login glass" href="/login">Log in</a></nav></div></header>;
}
function Landing() {
  return <><Header/><main id="content"><div className="hero"><div className="wrap layout">
    <div className="intro"><h1>From check-in<br/>to logbook.</h1>
      <p>Record your attendance and daily work during your internship. When your logbook is due, choose the dates and download an editable Word document.</p>
      <div className="links"><a className="button glass" href="/signup">Create student account <span aria-hidden="true">↗</span></a><a className="quiet glass" href="#roles">Explore roles <span aria-hidden="true">↓</span></a></div>
    </div><DayPreview/></div></div>
    <section id="roles" className="roles wrap"><h2>Who uses AsheIntern?</h2>
      <div className="role-list">{roles.map(([name, text]) => <article key={name}><h3>{name}</h3><p>{text}</p></article>)}</div></section>
  </main><footer><div className="wrap mast"><Wordmark/><a className="navlink glass" href="/privacy.html">Privacy notice</a><a className="navlink glass" href="#content">Back to top ↑</a></div></footer></>;
}
const path = window.location.pathname.replace(/\/$/, '') || '/';
const content = path === '/' ? <Landing/> : path==='/workspace'?<><header><div className="wrap mast"><Wordmark/><InstallButton/><a href="/privacy.html">Privacy notice</a></div></header><Workspace/></>:['/login','/signup','/invite','/forgot-password','/reset-password'].includes(path)
  ? <><Header/><Account path={path}/></> : <main id="content" className="wrap entry"><h1>Page unavailable</h1><a className="button glass" href="/">Return to AsheIntern</a></main>;
createRoot(document.getElementById('root')).render(<><a className="skip" href="#content">Skip to content</a>{content}</>);
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
