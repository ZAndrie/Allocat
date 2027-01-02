// Synchronously capture Chrome/Edge's native PWA install prompt in <head>
// before Vite module bundles finish downloading on mobile networks.
window.__allocatDeferredInstallPrompt = null;
window.__allocatAppInstalled = false;

window.addEventListener('beforeinstallprompt', function (event) {
  event.preventDefault();
  window.__allocatDeferredInstallPrompt = event;
});

window.addEventListener('appinstalled', function () {
  window.__allocatDeferredInstallPrompt = null;
  window.__allocatAppInstalled = true;
});
