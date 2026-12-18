import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import {Account,Workspace} from './Workspace.jsx';
import { Landing } from './Landing.jsx';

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
function Header({ landing = false, privacy = false }) {
  return (
    <header className={landing ? `landing-masthead${privacy ? ' privacy-masthead' : ''}` : undefined}>
      <div className="wrap mast">
        <Wordmark />
        <nav aria-label="Main navigation">
          {landing && <>
            <a className="navlink glass" href={privacy ? "/#about" : "#about"}>About</a>
            <a className="navlink glass" href={privacy ? "/#walkthrough" : "#walkthrough"}>How it works</a>
          </>}
          <a className="navlink glass" href={landing && !privacy ? "#roles" : "/#roles"}>Roles</a>
          {!landing && <InstallButton />}
          <a className="login glass" href="/login">Log in</a>
        </nav>
      </div>
    </header>
  );
}
const path = window.location.pathname.replace(/\/$/, '') || '/';
const privacy = path === '/privacy.html';
const initialTab = new URLSearchParams(window.location.search).get('view') === 'sops' ? 'sops' : 'attendance';
const content = path === '/' ? <><Header landing/><Landing footerBrand={<Wordmark/>} installButton={<InstallButton/>}/></> : path==='/workspace'?<><header><div className="wrap mast"><Wordmark/><InstallButton/><a href="/privacy.html">Privacy notice</a></div></header><Workspace initialTab={initialTab}/></>:['/login','/signup','/invite','/staff-invite','/forgot-password','/reset-password'].includes(path)
  ? <><Header/><Account path={path}/></> : <main id="content" className="wrap entry"><h1>Page unavailable</h1><a className="button glass" href="/">Return to AsheIntern</a></main>;
if (privacy) {
  createRoot(document.getElementById('privacy-header')).render(<Header landing privacy/>);
} else {
  createRoot(document.getElementById('root')).render(<><a className="skip" href="#content">Skip to content</a>{content}</>);
}
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
