import React from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import {Account,Workspace} from './Workspace.jsx';
import { Landing } from './Landing.jsx';
import { InstallButton } from './InstallApp.jsx';

function Wordmark() {
  return <a href="/" className="brand glass" aria-label="AsheIntern home"><img src="/ashe-wordmark.png?v=2" width="588" height="182" alt="AsheIntern" /></a>;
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
const content = path === '/' ? <><Header landing/><Landing footerBrand={<Wordmark/>} installButton={<InstallButton/>}/></> : path==='/workspace'?<Workspace initialTab={initialTab} tools={<><InstallButton/><a href="/privacy.html">Privacy notice</a></>}/>:['/login','/signup','/invite','/staff-invite','/forgot-password','/reset-password'].includes(path)
  ? <Account path={path}/> : <main id="content" className="wrap entry"><h1>Page unavailable</h1><a className="button glass" href="/">Return to AsheIntern</a></main>;
if (privacy) {
  createRoot(document.getElementById('privacy-header')).render(<Header landing privacy/>);
} else {
  createRoot(document.getElementById('root')).render(<><a className="skip" href="#content">Skip to content</a>{content}</>);
}
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
