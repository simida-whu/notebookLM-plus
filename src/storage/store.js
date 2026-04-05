/**
 * Storage layer for NotebookLM+ extension data.
 * Uses chrome.storage.local, keyed by notebook ID.
 *
 * Data schema per notebook:
 * {
 *   "nb_{notebookId}": {
 *     tags: {
 *       "t_abc123": { name: "Important", color: "#e8453c" },
 *       "t_def456": { name: "To Review", color: "#1a73e8" }
 *     },
 *     sources: {
 *       "{sourceTitle}": {
 *         tagIds: ["t_abc123"],
 *         status: "unread" | "read" | "important" | "to-clean"
 *       }
 *     }
 *   }
 * }
 */

(function () {
  const NBLM = (window.__NBLM = window.__NBLM || {});
  const KEY_PREFIX = 'nb_';

  const TAG_COLORS = [
    '#6366f1', '#8b5cf6', '#a855f7', '#d946ef',
    '#ec4899', '#f43f5e', '#ef4444', '#f97316',
    '#f59e0b', '#84cc16', '#22c55e', '#14b8a6',
    '#06b6d4', '#0ea5e9', '#3b82f6', '#6474dc',
  ];

  function _key(notebookId) {
    return KEY_PREFIX + notebookId;
  }

  function _generateTagId() {
    return 't_' + Math.random().toString(36).substring(2, 8);
  }

  function _randomColor() {
    return TAG_COLORS[Math.floor(Math.random() * TAG_COLORS.length)];
  }

  function _isContextValid() {
    try {
      return !!chrome.runtime?.id;
    } catch {
      return false;
    }
  }

  async function getNotebookData(notebookId) {
    if (!_isContextValid()) return { tags: {}, sources: {} };
    const key = _key(notebookId);
    const result = await chrome.storage.local.get(key);
    const data = result[key] || {};
    if (!data.tags) data.tags = {};
    if (!data.sources) data.sources = {};
    return data;
  }

  async function _saveNotebookData(notebookId, data) {
    if (!_isContextValid()) return;
    const key = _key(notebookId);
    await chrome.storage.local.set({ [key]: data });
  }

  // --- Tag definitions ---

  async function createTag(notebookId, name, color) {
    const data = await getNotebookData(notebookId);
    const id = _generateTagId();
    data.tags[id] = { name, color: color || _randomColor() };
    await _saveNotebookData(notebookId, data);
    return id;
  }

  async function updateTag(notebookId, tagId, updates) {
    const data = await getNotebookData(notebookId);
    if (!data.tags[tagId]) return;
    Object.assign(data.tags[tagId], updates);
    await _saveNotebookData(notebookId, data);
  }

  async function deleteTag(notebookId, tagId) {
    const data = await getNotebookData(notebookId);
    delete data.tags[tagId];
    // Remove from all sources
    for (const source of Object.values(data.sources)) {
      if (source.tagIds) {
        source.tagIds = source.tagIds.filter((id) => id !== tagId);
      }
    }
    await _saveNotebookData(notebookId, data);
  }

  async function getAllTags(notebookId) {
    const data = await getNotebookData(notebookId);
    return data.tags;
  }

  async function findTagByName(notebookId, name) {
    const data = await getNotebookData(notebookId);
    for (const [id, tag] of Object.entries(data.tags)) {
      if (tag.name.toLowerCase() === name.toLowerCase()) return { id, ...tag };
    }
    return null;
  }

  // --- Source tag assignments ---

  async function getSourceData(notebookId, sourceTitle) {
    const data = await getNotebookData(notebookId);
    return data.sources[sourceTitle] || { tagIds: [], status: 'unread', firstSeen: 0 };
  }

  async function recordSourceTimestamps(notebookId, sourceTitles) {
    if (!_isContextValid()) return;
    const data = await getNotebookData(notebookId);
    const now = Date.now();
    let changed = false;
    for (const title of sourceTitles) {
      if (!data.sources[title]) {
        data.sources[title] = { tagIds: [], status: 'unread', firstSeen: now };
        changed = true;
      } else if (!data.sources[title].firstSeen) {
        data.sources[title].firstSeen = now;
        changed = true;
      }
    }
    if (changed) await _saveNotebookData(notebookId, data);
  }

  async function addTagToSource(notebookId, sourceTitle, tagId) {
    const data = await getNotebookData(notebookId);
    if (!data.sources[sourceTitle]) {
      data.sources[sourceTitle] = { tagIds: [], status: 'unread' };
    }
    if (!data.sources[sourceTitle].tagIds.includes(tagId)) {
      data.sources[sourceTitle].tagIds.push(tagId);
    }
    await _saveNotebookData(notebookId, data);
  }

  async function removeTagFromSource(notebookId, sourceTitle, tagId) {
    const data = await getNotebookData(notebookId);
    if (!data.sources[sourceTitle]) return;
    data.sources[sourceTitle].tagIds = (data.sources[sourceTitle].tagIds || []).filter(
      (id) => id !== tagId
    );
    await _saveNotebookData(notebookId, data);
  }

  async function clearSourceTags(notebookId, sourceTitle) {
    const data = await getNotebookData(notebookId);
    if (!data.sources[sourceTitle]) return;
    data.sources[sourceTitle].tagIds = [];
    await _saveNotebookData(notebookId, data);
  }

  async function setSourceStatus(notebookId, sourceTitle, status) {
    const data = await getNotebookData(notebookId);
    if (!data.sources[sourceTitle]) {
      data.sources[sourceTitle] = { tagIds: [], status: 'unread' };
    }
    data.sources[sourceTitle].status = status;
    await _saveNotebookData(notebookId, data);
  }

  async function removeSourceData(notebookId, sourceTitle) {
    const data = await getNotebookData(notebookId);
    delete data.sources[sourceTitle];
    await _saveNotebookData(notebookId, data);
  }

  // --- Batch operations (single read + single write) ---

  async function batchAddTag(notebookId, sourceTitles, tagId) {
    const data = await getNotebookData(notebookId);
    for (const title of sourceTitles) {
      if (!data.sources[title]) {
        data.sources[title] = { tagIds: [], status: 'unread' };
      }
      if (!data.sources[title].tagIds.includes(tagId)) {
        data.sources[title].tagIds.push(tagId);
      }
    }
    await _saveNotebookData(notebookId, data);
  }

  async function batchRemoveTag(notebookId, sourceTitles, tagId) {
    const data = await getNotebookData(notebookId);
    for (const title of sourceTitles) {
      if (data.sources[title]) {
        data.sources[title].tagIds = (data.sources[title].tagIds || []).filter(
          (id) => id !== tagId
        );
      }
    }
    await _saveNotebookData(notebookId, data);
  }

  async function batchClearTags(notebookId, sourceTitles) {
    const data = await getNotebookData(notebookId);
    for (const title of sourceTitles) {
      if (data.sources[title]) {
        data.sources[title].tagIds = [];
      }
    }
    await _saveNotebookData(notebookId, data);
  }

  Object.assign(NBLM, {
    getNotebookData,
    createTag,
    updateTag,
    deleteTag,
    getAllTags,
    findTagByName,
    getSourceData,
    recordSourceTimestamps,
    addTagToSource,
    removeTagFromSource,
    clearSourceTags,
    setSourceStatus,
    removeSourceData,
    batchAddTag,
    batchRemoveTag,
    batchClearTags,
    TAG_COLORS,
  });
})();
