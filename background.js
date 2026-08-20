/**
 * TabGrouper Background Service Worker
 * Handles badge updates, keyboard shortcuts, and installation events
 */

chrome.runtime.onInstalled.addListener((details) => {
  console.log('[TabGrouper] Installed', details.reason);

  chrome.action.setBadgeBackgroundColor({ color: '#3b82f6' });

  if (details.reason === 'install') {
    chrome.storage.local.set({ snapshots: [] });
  }
});

async function updateBadge() {
  try {
    const tabs = await chrome.tabs.query({});
    const count = tabs.length;
    const text = count > 99 ? '99+' : String(count);
    await chrome.action.setBadgeText({ text });
  } catch (err) {
    console.warn('[TabGrouper] Badge update failed', err);
  }
}

chrome.tabs.onCreated.addListener(updateBadge);
chrome.tabs.onRemoved.addListener(updateBadge);
chrome.tabs.onAttached.addListener(updateBadge);
chrome.tabs.onDetached.addListener(updateBadge);

updateBadge();