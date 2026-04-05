/**
 * NotebookLM+ Background Service Worker
 * Minimal scaffold for message routing.
 */

chrome.runtime.onInstalled.addListener(() => {
  console.log('[NotebookLM+] Extension installed');
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_NOTEBOOK_DATA') {
    // Forward storage operations if needed from popup
    sendResponse({ ok: true });
  }
  return false;
});
