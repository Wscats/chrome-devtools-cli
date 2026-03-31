/**
 * DevTools page script.
 * Creates the Tencent Docs Dev Tools panel when a Tencent Docs page is detected.
 */

/** Maximum number of detection attempts before giving up. */
const MAX_CHECK_COUNT = 10;

/** Panel check interval in milliseconds. */
const CHECK_INTERVAL_MS = 1000;

let panelCreated = false;
let checkCount = 0;

/** Check if the inspected page is a Tencent Docs page and create the panel. */
const createPanelIfHasDocs = (): void => {
  if (panelCreated || checkCount++ > MAX_CHECK_COUNT) {
    return;
  }

  chrome.devtools.inspectedWindow.eval('!!(window.T_SHEET)', (hasDocs) => {
    if (!hasDocs || panelCreated) {
      return;
    }
    clearInterval(checkDocsInterval);
    panelCreated = true;
    createPanel();
  });
};

/** Create the Tencent Docs Dev Tools panel in Chrome DevTools. */
const createPanel = (): void => {
  chrome.devtools.panels.create(
    'Tencent Docs Dev Tools',
    '../public/logo/logo-128.png',
    '../public/page/panel.html',
    (panel) => {
      let panelWindow: Window | undefined;

      panel.onShown.addListener((win) => {
        panelWindow = win;
        // Expose inspectedWindow API to the panel
        (panelWindow as any).inspectedWindow = chrome.devtools.inspectedWindow;
      });

      panel.onHidden.addListener(() => {
        // Panel hidden - cleanup can be added here if needed
      });
    },
  );
};

chrome.devtools.network.onNavigated.addListener(createPanelIfHasDocs);
const checkDocsInterval = setInterval(createPanelIfHasDocs, CHECK_INTERVAL_MS);
createPanelIfHasDocs();
