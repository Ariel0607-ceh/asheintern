// Capture install eligibility before the application or authenticated workspace renders.
(() => {
  if (window.asheInstall) return;
  const standalone = window.matchMedia('(display-mode: standalone)');
  let snapshot = { prompt: null, installed: standalone.matches || navigator.standalone === true };
  const listeners = new Set();
  const update = value => { snapshot = { ...snapshot, ...value }; listeners.forEach(listener => listener()); };
  window.asheInstall = {
    getSnapshot: () => snapshot,
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); },
    takePrompt: () => { const prompt = snapshot.prompt; if (prompt) update({ prompt: null }); return prompt; },
  };
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    if (!snapshot.installed) update({ prompt: event });
  });
  window.addEventListener('appinstalled', () => update({ prompt: null, installed: true }));
  standalone.addEventListener?.('change', event => { if (event.matches) update({ prompt: null, installed: true }); });
})();
