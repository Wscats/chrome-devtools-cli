/**
 * DevTools panel communication tool.
 * Provides methods for panel.ts to communicate with inject.ts, content.ts, and background.ts.
 */

type CallbackFn = (...args: unknown[]) => void;

class DevToolsCommunicator {
  public port: chrome.runtime.Port;
  public listen: (fn: CallbackFn) => void;
  public send: (data: unknown) => void;

  constructor() {
    const { port, listen, send } = this.connectToBackground();
    this.port = port;
    this.listen = listen;
    this.send = send;
  }

  /** Inject a script file into the inspected page via link. */
  injectScriptLinkToPage = (scriptName: string, cb: CallbackFn): void => {
    const src = `
      (function() {
        var script = document.constructor.prototype.createElement.call(document, 'script');
        script.src = "${chrome.runtime.getURL(scriptName)}";
        document.documentElement.appendChild(script);
      })()
    `;
    chrome.devtools.inspectedWindow.eval(src, (_res, err) => {
      if (err) {
        console.error('Script injection error:', err);
      }
      cb();
    });
  };

  /** Inject a script string into the inspected page for evaluation. */
  injectScriptStringToPage = (message: string, callback?: CallbackFn): void => {
    chrome.devtools.inspectedWindow.eval(message, (value) => {
      callback?.(value);
    });
  };

  /** Send a message to content.ts via window.postMessage. */
  sendMessageToContent = (message: unknown): void => {
    window.postMessage(message, '*');
  };

  /** Establish a long-lived connection with background.ts. */
  private connectToBackground() {
    const port = chrome.runtime.connect({ name: 'devtools' });

    port.onDisconnect.addListener(() => {
      console.log('Disconnected from background');
    });

    port.postMessage({
      name: 'original',
      tabId: chrome.devtools.inspectedWindow.tabId,
    });

    return {
      port,
      listen(fn: CallbackFn) {
        port.onMessage.addListener(fn);
      },
      send(data: unknown) {
        port.postMessage(data);
      },
    };
  }
}

export default new DevToolsCommunicator();
