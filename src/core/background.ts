/**
 * Background script for Chrome DevTools extension.
 * Handles communication routing between content.ts, devtool.ts, and panel.ts.
 * Provides screen recording, screenshot, and clipboard monitoring features.
 */

declare const MediaRecorder: any;

// ── Connection Management ──────────────────────────────────────────────────────

/** Active connections from devtools panels, keyed by tab ID. */
const connections: Record<string, chrome.runtime.Port> = {};

/** Handle new connections from devtools panels. */
chrome.runtime.onConnect.addListener((port) => {
  const extensionListener = (message: any) => {
    if (message.name === 'original') {
      connections[message.tabId] = port;
    }
    return true;
  };

  port.onMessage.addListener(extensionListener);

  port.onDisconnect.addListener(() => {
    port.onMessage.removeListener(extensionListener);
    for (const tabId of Object.keys(connections)) {
      if (connections[tabId] === port) {
        delete connections[tabId];
        break;
      }
    }
  });
});

// ── Screen Recording ───────────────────────────────────────────────────────────

let mediaRecorder: any;
let recordedBlobs: Blob[] = [];
let sourceBuffer: SourceBuffer;

const localVideo = document.getElementById('localVideo') as HTMLVideoElement;
const recordedVideo = document.getElementById('recordedVideo') as HTMLVideoElement;
const recordButton = document.getElementById('record') as HTMLButtonElement;
const playButton = document.getElementById('play') as HTMLButtonElement;
const downloadButton = document.getElementById('download') as HTMLButtonElement;

playButton.disabled = true;
downloadButton.disabled = true;
recordButton.onclick = toggleRecording;
playButton.onclick = playRecording;
downloadButton.onclick = downloadRecording;

/** Log a timestamped trace message. */
function trace(param: string): void {
  const time = (window.performance.now() / 1000).toFixed(3);
  console.log(`${time}: ${param}`);
}

/** Handle successful media stream acquisition. */
function handleStreamSuccess(stream: MediaStream): void {
  stream.onremovetrack = () => {
    alert('Recording has ended');
  };
  trace('getUserMedia() got stream!');
  recordButton.disabled = false;
  window.stream = stream;
  localVideo.srcObject = stream;
  document.getElementById('record')!.click();
}

/** Handle media stream error - stop and download. */
function handleStreamError(_error: Error): void {
  document.getElementById('record')!.click();
  document.getElementById('download')!.click();
}

const mediaSource = new MediaSource();
mediaSource.addEventListener('sourceopen', () => {
  trace('MediaSource opened!');
  sourceBuffer = mediaSource.addSourceBuffer("video/webm;codecs='vp8'");
}, false);

/** Collect recorded data chunks. */
function handleDataAvailable(event: BlobEvent): void {
  if (event.data?.size > 0) {
    recordedBlobs.push(event.data);
  }
}

/** Supported MIME types in order of preference. */
const MIME_TYPES = [
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];

/** Find the first supported MIME type for recording. */
function getSupportedMimeType(): string {
  for (const mimeType of MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(mimeType)) {
      return mimeType;
    }
  }
  return '';
}

/** Toggle between start and stop recording. */
function toggleRecording(): void {
  if (recordButton.textContent === 'Start Recording') {
    startRecording();
  } else {
    stopRecording();
    recordButton.textContent = 'Start Recording';
    playButton.disabled = false;
    downloadButton.disabled = false;

    const testVideo = document.getElementById('test') as HTMLVideoElement;
    const buffer = new Blob(recordedBlobs, { type: 'video/webm' });
    testVideo.src = window.URL.createObjectURL(buffer);
  }
}

/** Start screen recording with the best available codec. */
function startRecording(): void {
  recordedBlobs = [];
  const mimeType = getSupportedMimeType();

  try {
    mediaRecorder = new MediaRecorder(window.stream, { mimeType });
  } catch (e) {
    console.error('Failed to create MediaRecorder:', e);
    return;
  }

  recordButton.textContent = 'Stop Recording';
  playButton.disabled = true;
  downloadButton.disabled = true;

  mediaRecorder.onstop = () => trace('Recorder stopped');
  mediaRecorder.ondataavailable = handleDataAvailable;
  mediaRecorder.start(10);
  trace('MediaRecorder started');
}

/** Stop the current recording. */
function stopRecording(): void {
  mediaRecorder.stop();
  recordedVideo.controls = true;
}

recordedVideo.addEventListener('error', () => {
  document.getElementById('record')!.click();
  document.getElementById('download')!.click();
  trace('MediaRecording.recordedMedia.error()');
}, true);

/** Play back the recorded video stream info. */
function playRecording(): void {
  trace('Starting playback');
  const stream = (window as any).stream as MediaStream;
  if (stream?.getVideoTracks().length > 0) {
    trace(`Using video device: ${stream.getVideoTracks()[0].label}`);
  }
  if (stream?.getAudioTracks().length > 0) {
    trace(`Using audio device: ${stream.getAudioTracks()[0].label}`);
  }
}

/** Download the recorded video as a .webm file. */
function downloadRecording(): void {
  const blob = new Blob(recordedBlobs, { type: 'video/webm' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  a.download = 'test.webm';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }, 100);
}

// ── Message Routing ────────────────────────────────────────────────────────────

const DISPLAY_MEDIA_CONSTRAINTS = { video: true, audio: false };

/** Handle messages from content.ts and route to devtool.ts/panel.ts. */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.payload) {
    case 'startRecordScreen':
      navigator.mediaDevices
        .getDisplayMedia(DISPLAY_MEDIA_CONSTRAINTS)
        .then(handleStreamSuccess)
        .catch(handleStreamError);
      break;

    case 'stopRecordScreen':
      document.getElementById('record')!.click();
      document.getElementById('download')!.click();
      break;

    case 'startScreenShot':
      chrome.tabs.captureVisibleTab(null as any, {}, (dataUrl) => {
        const a = document.createElement('a');
        a.download = 'screenshot.png';
        a.href = dataUrl;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => document.body.removeChild(a), 100);
      });
      return true;

    case 'startWatchClipboardContents':
      startClipboardMonitor();
      break;

    case 'stopWatchClipboardContents':
      clearInterval(window.pasteRecord as number);
      break;
  }

  // Forward message to the corresponding devtools panel
  if (sender.tab) {
    const tabId = String(sender.tab.id);
    if (tabId in connections) {
      connections[tabId].postMessage(message);
    }
  }

  return true;
});

/** Start monitoring clipboard contents at 1-second intervals. */
function startClipboardMonitor(): void {
  clearInterval(window.pasteRecord as number);

  window.pasteRecord = setInterval(() => {
    const stored = localStorage.getItem('paste-info');
    const pasteArr: string[] = stored ? JSON.parse(stored) : [];

    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    document.execCommand('paste');
    const clipboardText = input.value;
    document.body.removeChild(input);

    // Only store if different from the last entry
    if (pasteArr.length === 0 || pasteArr[pasteArr.length - 1] !== clipboardText) {
      pasteArr.push(clipboardText);
      localStorage.setItem('paste-info', JSON.stringify(pasteArr));
    }
  }, 1000);
}
