/**
 * NotebookLM+ i18n — bilingual string table (EN / 中文).
 * Usage: NBLM.t('key') returns the string in the current language.
 */

(function () {
  const NBLM = (window.__NBLM = window.__NBLM || {});

  const STRINGS = {
    // Search bar
    searchPlaceholder:   { en: 'Search sources...', zh: '搜索来源...' },
    clearSearch:         { en: 'Clear search', zh: '清除搜索' },
    filter:              { en: 'Filter', zh: '筛选' },
    filterByTag:         { en: 'Filter by tag', zh: '按标签筛选' },
    sort:                { en: 'Sort', zh: '排序' },
    sortSources:         { en: 'Sort sources', zh: '排序来源' },

    // Bulk actions
    batch:               { en: 'Batch', zh: '批量' },
    batchActions:        { en: 'Batch actions', zh: '批量操作' },
    addTagToSelected:    { en: 'Add tag', zh: '添加标签' },
    removeTagFromSelected: { en: 'Remove tag', zh: '移除标签' },
    clearTagsOnSelected: { en: 'Clear all tags', zh: '清除所有标签' },
    confirmClear:        { en: 'Confirm clear?', zh: '确认清除？' },
    deleteSources:       { en: 'Delete sources', zh: '删除来源' },
    confirmDelete:       { en: 'Confirm delete?', zh: '确认删除？' },
    selectResults:       { en: 'Select results', zh: '选择结果' },
    deselectResults:     { en: 'Deselect results', zh: '取消选择' },
    noSourcesSelected:   { en: 'No sources selected', zh: '未选择来源' },

    // Tag filter dropdown
    noTagsYet:           { en: 'No tags yet', zh: '暂无标签' },
    manageTags:          { en: 'Manage tags...', zh: '管理标签...' },
    newTagPlaceholder:   { en: 'New tag name...', zh: '新标签名...' },

    // Sort options
    sortByName:          { en: 'By name', zh: '按名称' },
    sortByType:          { en: 'By type', zh: '按类型' },
    sortByTime:          { en: 'By time', zh: '按时间' },

    // Tags on cards
    addTag:              { en: 'Add tag', zh: '添加标签' },
    tagInputPlaceholder: { en: 'Tag name...', zh: '标签名...' },
    createTag:           { en: '+ Create', zh: '+ 创建' },

    // Tag manager
    tagManager:          { en: 'Tag Manager', zh: '标签管理' },
    tagManagerEmpty:     { en: 'No tags yet. Add tags to sources using the + button.', zh: '暂无标签。使用 + 按钮为来源添加标签。' },
    changeColor:         { en: 'Change color', zh: '更改颜色' },
    deleteTag:           { en: 'Delete tag', zh: '删除标签' },
    sources:             { en: 'sources', zh: '个来源' },
  };

  let _lang = 'en';

  async function initLang() {
    try {
      if (!chrome.runtime?.id) return;
      const result = await chrome.storage.local.get('nblm_lang');
      _lang = result.nblm_lang || 'en';
    } catch {
      _lang = 'en';
    }
  }

  function t(key) {
    const entry = STRINGS[key];
    if (!entry) return key;
    return entry[_lang] || entry.en;
  }

  function setLang(lang) {
    _lang = lang;
    try {
      if (chrome.runtime?.id) {
        chrome.storage.local.set({ nblm_lang: lang });
      }
    } catch { /* ignore */ }
  }

  function getLang() {
    return _lang;
  }

  Object.assign(NBLM, { t, setLang, getLang, initLang });
})();
