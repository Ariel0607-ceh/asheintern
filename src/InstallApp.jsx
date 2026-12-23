import React, { useRef, useSyncExternalStore } from "react";
import { Download } from "lucide-react";

const empty = { prompt: null, installed: false };
const fallback = { getSnapshot: () => empty, subscribe: () => () => {}, takePrompt: () => null };

export function InstallButton() {
  const store = window.asheInstall || fallback;
  const { installed } = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const dialog = useRef(null);
  async function install() {
    const prompt = store.takePrompt();
    if (!prompt) { dialog.current?.showModal(); return; }
    try { await prompt.prompt(); } catch { dialog.current?.showModal(); }
  }
  if (installed) return null;
  return <><button className="navlink glass" type="button" onClick={install}><Download size={16} aria-hidden="true" /> Install app</button>
    <dialog ref={dialog} aria-labelledby="install-title"><h2 id="install-title">Install AsheIntern</h2>
      <p>On iPhone, open this page in Safari, tap Share, then Add to Home Screen.</p>
      <p>On Android or desktop, look for Install app or Add to Home screen in your browser menu.</p>
      <form method="dialog"><button className="button glass">Done</button></form>
    </dialog></>;
}
