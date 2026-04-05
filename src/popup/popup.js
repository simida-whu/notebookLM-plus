document.addEventListener('DOMContentLoaded', async () => {
  const langSelect = document.getElementById('lang');

  // Load saved language
  const result = await chrome.storage.local.get('nblm_lang');
  langSelect.value = result.nblm_lang || 'en';

  // Save on change
  langSelect.addEventListener('change', async () => {
    await chrome.storage.local.set({ nblm_lang: langSelect.value });
    // Notify content scripts to refresh
    const tabs = await chrome.tabs.query({ url: '*://notebooklm.google.com/*' });
    for (const tab of tabs) {
      chrome.tabs.sendMessage(tab.id, { type: 'nblm-lang-changed', lang: langSelect.value }).catch(() => {});
    }
  });
});
