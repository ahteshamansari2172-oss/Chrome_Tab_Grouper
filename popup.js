/**
 * TabGrouper v1.0.0
 * Auto-group Chrome tabs by domain/keyword. Save & restore snapshots.
 * Cost: ₹0 | APIs: Chrome Extension APIs only | Author: You
 */

/* ═══════════════════════════════════════════════════════════════
   CONFIGURATION
   ═══════════════════════════════════════════════════════════════ */
const GROUP_COLORS = ['blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange'];
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 300;

/* ═══════════════════════════════════════════════════════════════
   UTILITY FUNCTIONS
   ═══════════════════════════════════════════════════════════════ */
function log(level, msg, data) {
  const prefix = `[TabGrouper ${level.toUpperCase()}]`;
  if (data) console[level](prefix, msg, data);
  else console[level](prefix, msg);
}

function getDomain(url) {
  try {
    if (!url || url.startsWith('chrome://') || url.startsWith('chrome-extension://') || url.startsWith('about:') || url.startsWith('edge://')) {
      return 'Browser';
    }
    const urlObj = new URL(url);
    return urlObj.hostname.replace(/^www\./, '');
  } catch (e) {
    log('warn', 'URL parse failed, using fallback', url);
    return 'Other';
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function showStatus(msg, type = 'normal') {
  const el = document.getElementById('statusMsg');
  if (!el) return;
  el.textContent = msg;
  el.className = '';
  if (type === 'success') el.classList.add('status-success');
  if (type === 'error') el.classList.add('status-error');
  if (type === 'warn') el.classList.add('status-warn');
  setTimeout(() => { el.className = ''; el.textContent = 'Ready'; }, 3000);
}

/* ═══════════════════════════════════════════════════════════════
   CORE: TAB GROUPING ENGINE
   ═══════════════════════════════════════════════════════════════ */
async function groupTabsByDomain() {
  try {
    showStatus('Grouping by domain...', 'warn');

    const tabs = await chrome.tabs.query({ currentWindow: true });
    if (!tabs || tabs.length === 0) {
      showStatus('No tabs found', 'error');
      return;
    }

    const groupableTabs = tabs.filter(t => !t.pinned);
    if (groupableTabs.length === 0) {
      showStatus('No groupable tabs', 'warn');
      return;
    }

    const domainMap = new Map();
    for (const tab of groupableTabs) {
      const domain = getDomain(tab.url);
      if (!domainMap.has(domain)) domainMap.set(domain, []);
      domainMap.get(domain).push(tab.id);
    }

    if (domainMap.size === 1 && groupableTabs.length > 1) {
      const singleDomain = Array.from(domainMap.keys())[0];
      showStatus(`All tabs are ${singleDomain}`, 'warn');
    }

    let colorIndex = 0;
    let createdCount = 0;

    for (const [domain, tabIds] of domainMap) {
      if (tabIds.length < 2) continue;

      const color = GROUP_COLORS[colorIndex % GROUP_COLORS.length];
      colorIndex++;

      let groupId = null;
      let attempts = 0;
      while (attempts < MAX_RETRIES) {
        try {
          groupId = await chrome.tabs.group({ tabIds });
          if (groupId) {
            await chrome.tabGroups.update(groupId, {
              title: domain,
              color: color,
              collapsed: false
            });
            break;
          }
        } catch (err) {
          attempts++;
          log('warn', `Group creation attempt ${attempts} failed for ${domain}`, err.message);
          if (attempts >= MAX_RETRIES) {
            log('error', `Failed to create group for ${domain} after ${MAX_RETRIES} attempts`);
            break;
          }
          await new Promise(r => setTimeout(r, RETRY_DELAY_MS));
        }
      }

      if (groupId) createdCount++;
    }

    showStatus(`Created ${createdCount} domain groups`, 'success');
    await refreshStats();

  } catch (err) {
    log('error', 'groupTabsByDomain failed', err);
    showStatus('Grouping failed: ' + err.message, 'error');
  }
}

async function groupTabsByKeyword() {
  try {
    const input = document.getElementById('keywordInput');
    const keyword = input.value.trim().toLowerCase();
    if (!keyword) {
      showStatus('Enter a keyword', 'warn');
      return;
    }

    showStatus(`Grouping by "${keyword}"...`, 'warn');

    const tabs = await chrome.tabs.query({ currentWindow: true });
    const matched = tabs.filter(t =>
      (t.title && t.title.toLowerCase().includes(keyword)) ||
      (t.url && t.url.toLowerCase().includes(keyword))
    );

    if (matched.length < 2) {
      showStatus(`Only ${matched.length} tab matched`, 'warn');
      return;
    }

    const tabIds = matched.map(t => t.id);
    const groupId = await chrome.tabs.group({ tabIds });
    await chrome.tabGroups.update(groupId, {
      title: keyword,
      color: 'pink',
      collapsed: false
    });

    showStatus(`Grouped ${matched.length} tabs as "${keyword}"`, 'success');
    input.value = '';
    await refreshStats();

  } catch (err) {
    log('error', 'groupTabsByKeyword failed', err);
    showStatus('Keyword grouping failed', 'error');
  }
}

async function ungroupAll() {
  try {
    showStatus('Ungrouping all...', 'warn');

    const tabs = await chrome.tabs.query({ currentWindow: true });
    const groupedTabs = tabs.filter(t => t.groupId && t.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE);

    if (groupedTabs.length === 0) {
      showStatus('No grouped tabs', 'warn');
      return;
    }

    const batchSize = 20;
    for (let i = 0; i < groupedTabs.length; i += batchSize) {
      const batch = groupedTabs.slice(i, i + batchSize).map(t => t.id);
      await chrome.tabs.ungroup(batch);
    }

    showStatus(`Ungrouped ${groupedTabs.length} tabs`, 'success');
    await refreshStats();

  } catch (err) {
    log('error', 'ungroupAll failed', err);
    showStatus('Ungroup failed', 'error');
  }
}

/* ═══════════════════════════════════════════════════════════════
   CORE: SNAPSHOT MANAGER
   ═══════════════════════════════════════════════════════════════ */
async function saveSnapshot() {
  try {
    const input = document.getElementById('snapshotName');
    let name = input.value.trim();
    if (!name) {
      const now = new Date();
      name = `Snapshot ${now.toLocaleString()}`;
    }

    showStatus('Saving snapshot...', 'warn');

    const tabs = await chrome.tabs.query({ currentWindow: true });
    const groups = await chrome.tabGroups.query({});

    const snapshotGroups = [];
    const groupColorMap = {};

    for (const group of groups) {
      groupColorMap[group.id] = {
        title: group.title || 'Untitled',
        color: group.color || 'blue',
        collapsed: group.collapsed || false
      };
    }

    const tabsByGroup = new Map();
    const ungroupedUrls = [];

    for (const tab of tabs) {
      if (tab.groupId && tab.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE) {
        if (!tabsByGroup.has(tab.groupId)) tabsByGroup.set(tab.groupId, []);
        tabsByGroup.get(tab.groupId).push(tab.url);
      } else {
        ungroupedUrls.push(tab.url);
      }
    }

    for (const [groupId, urls] of tabsByGroup) {
      const meta = groupColorMap[groupId] || { title: 'Untitled', color: 'blue', collapsed: false };
      snapshotGroups.push({
        title: meta.title,
        color: meta.color,
        collapsed: meta.collapsed,
        urls: urls
      });
    }

    const snapshot = {
      id: 'snap_' + Date.now(),
      name: name,
      createdAt: Date.now(),
      groups: snapshotGroups,
      ungrouped: ungroupedUrls
    };

    const data = await chrome.storage.local.get('snapshots');
    const snapshots = Array.isArray(data.snapshots) ? data.snapshots : [];
    snapshots.unshift(snapshot);

    if (snapshots.length > 20) snapshots.pop();

    await chrome.storage.local.set({ snapshots });
    showStatus('Snapshot saved!', 'success');
    input.value = '';
    await renderSnapshots();

  } catch (err) {
    log('error', 'saveSnapshot failed', err);
    if (err.message && err.message.includes('QUOTA')) {
      showStatus('Storage full — delete old snapshots', 'error');
    } else {
      showStatus('Save failed', 'error');
    }
  }
}

async function restoreSnapshot(snapshotId) {
  try {
    showStatus('Restoring snapshot...', 'warn');

    const data = await chrome.storage.local.get('snapshots');
    const snapshots = Array.isArray(data.snapshots) ? data.snapshots : [];
    const snapshot = snapshots.find(s => s.id === snapshotId);

    if (!snapshot) {
      showStatus('Snapshot not found', 'error');
      return;
    }

    const newWindow = await chrome.windows.create({ focused: true });

    for (const group of snapshot.groups || []) {
      if (!group.urls || group.urls.length === 0) continue;

      const tabIds = [];
      for (const url of group.urls) {
        try {
          const tab = await chrome.tabs.create({ windowId: newWindow.id, url: url, active: false });
          tabIds.push(tab.id);
        } catch (e) {
          log('warn', `Failed to create tab for ${url}`, e.message);
        }
      }

      if (tabIds.length >= 2) {
        try {
          const groupId = await chrome.tabs.group({ tabIds });
          await chrome.tabGroups.update(groupId, {
            title: group.title || 'Restored',
            color: group.color || 'blue',
            collapsed: group.collapsed || false
          });
        } catch (e) {
          log('warn', 'Failed to recreate group', e.message);
        }
      }
    }

    for (const url of snapshot.ungrouped || []) {
      try {
        await chrome.tabs.create({ windowId: newWindow.id, url: url, active: false });
      } catch (e) {
        log('warn', `Failed to create ungrouped tab for ${url}`, e.message);
      }
    }

    const newWindowTabs = await chrome.tabs.query({ windowId: newWindow.id });
    const emptyTab = newWindowTabs.find(t => t.url === 'chrome://newtab/');
    if (emptyTab) {
      await chrome.tabs.remove(emptyTab.id);
    }

    showStatus('Snapshot restored!', 'success');

  } catch (err) {
    log('error', 'restoreSnapshot failed', err);
    showStatus('Restore failed', 'error');
  }
}

async function deleteSnapshot(snapshotId) {
  try {
    const data = await chrome.storage.local.get('snapshots');
    let snapshots = Array.isArray(data.snapshots) ? data.snapshots : [];
    snapshots = snapshots.filter(s => s.id !== snapshotId);
    await chrome.storage.local.set({ snapshots });
    await renderSnapshots();
    showStatus('Snapshot deleted', 'success');
  } catch (err) {
    log('error', 'deleteSnapshot failed', err);
    showStatus('Delete failed', 'error');
  }
}

/* ═══════════════════════════════════════════════════════════════
   UI: RENDERING
   ═══════════════════════════════════════════════════════════════ */
async function refreshStats() {
  try {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    const groups = await chrome.tabGroups.query({});

    const tabCount = tabs.length;
    const groupCount = groups.length;

    document.getElementById('tabCount').textContent = `${tabCount} tab${tabCount !== 1 ? 's' : ''}`;
    document.getElementById('groupCount').textContent = `${groupCount} group${groupCount !== 1 ? 's' : ''}`;
  } catch (err) {
    log('warn', 'refreshStats failed', err);
  }
}

async function renderSnapshots() {
  try {
    const container = document.getElementById('snapshotList');
    const data = await chrome.storage.local.get('snapshots');
    const snapshots = Array.isArray(data.snapshots) ? data.snapshots : [];

    if (snapshots.length === 0) {
      container.innerHTML = '<div class="snapshot-item"><span style="color:#64748b;font-size:11px;">No snapshots yet</span></div>';
      return;
    }

    container.innerHTML = snapshots.map(snap => {
      const date = new Date(snap.createdAt).toLocaleDateString();
      const groupCount = (snap.groups || []).length;
      return `
        <div class="snapshot-item">
          <div class="snapshot-info">
            <div class="snapshot-name">${escapeHtml(snap.name)}</div>
            <div class="snapshot-meta">${groupCount} groups • ${date}</div>
          </div>
          <div class="snapshot-actions">
            <button class="btn btn-success" style="padding:4px 10px;font-size:11px;" data-restore="${snap.id}">Restore</button>
            <button class="btn btn-danger" data-delete="${snap.id}">×</button>
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('[data-restore]').forEach(btn => {
      btn.addEventListener('click', () => restoreSnapshot(btn.dataset.restore));
    });
    container.querySelectorAll('[data-delete]').forEach(btn => {
      btn.addEventListener('click', () => deleteSnapshot(btn.dataset.delete));
    });

  } catch (err) {
    log('error', 'renderSnapshots failed', err);
  }
}

/* ═══════════════════════════════════════════════════════════════
   INITIALIZATION
   ═══════════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', async () => {
  try {
    document.getElementById('btnGroupDomain').addEventListener('click', groupTabsByDomain);
    document.getElementById('btnGroupKeyword').addEventListener('click', groupTabsByKeyword);
    document.getElementById('btnUngroupAll').addEventListener('click', ungroupAll);
    document.getElementById('btnSaveSnapshot').addEventListener('click', saveSnapshot);

    document.getElementById('keywordInput').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') groupTabsByKeyword();
    });

    document.getElementById('snapshotName').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') saveSnapshot();
    });

    await refreshStats();
    await renderSnapshots();

  } catch (err) {
    log('error', 'Popup init failed', err);
    showStatus('Initialization error', 'error');
  }
});