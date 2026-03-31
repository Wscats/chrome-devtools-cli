/** Content script: bridges inject.ts and background.ts communication. */

/** Handle messages from inject.ts and forward to background.ts. */
const handshake = (e: MessageEvent): void => {
  if (e.data.payload === 'shutdown') {
    window.removeEventListener('message', handshake);
    return;
  }
  try {
    chrome.runtime.sendMessage(e.data, (response) => {
      if (chrome.runtime.lastError) {
        console.error('Background response error:', chrome.runtime.lastError.message);
        return;
      }
      console.log('Background response:', response);
    });
  } catch (error) {
    console.error('Failed to send message to background:', error);
  }
};

window.addEventListener('message', handshake);

/** Notify inject.ts that content script is ready. */
const sendListening = (): void => {
  window.postMessage(
    {
      source: 'tencent-docs-devtools-content-script',
      payload: 'listening',
    },
    '*',
  );
};

sendListening();
