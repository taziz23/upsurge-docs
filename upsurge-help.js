// Loads the cookie banner and help corner. They are built in upsurge-platform (lib/docs/help) and
// served by the dashboard, so change them there.
(() => {
  const script = document.createElement('script');
  script.src = 'https://dashboard.upsur.ge/support/docs-help.js';
  script.async = true;
  document.head.append(script);
})();
