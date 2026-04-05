/**
 * NotebookLM+ Search/Filter for source list.
 * Supports text search (titles + tag names), tag: syntax, and tag filter dropdown.
 */

(function () {
  const NBLM = (window.__NBLM = window.__NBLM || {});
  const WRAPPER_ID = 'nblm-search-wrapper';
  const DROPDOWN_ID = 'nblm-tag-filter-dropdown';

  function _showLoading(text) {
    _hideLoading();
    const toast = document.createElement('div');
    toast.className = 'nblm-loading-toast';
    toast.id = 'nblm-loading-toast';
    const spinner = document.createElement('div');
    spinner.className = 'nblm-loading-spinner';
    toast.appendChild(spinner);
    toast.appendChild(document.createTextNode(text || '...'));
    document.body.appendChild(toast);
  }

  function _hideLoading() {
    document.getElementById('nblm-loading-toast')?.remove();
  }

  let _activeTagIds = new Set();
  let _cachedNotebookData = null;
  let _cacheExpiry = 0;
  let _searchDebounceTimer = null;

  async function _getNotebookData(forceRefresh) {
    const notebookId = NBLM.getNotebookId();
    if (!notebookId) return { tags: {}, sources: {} };
    const now = Date.now();
    if (!forceRefresh && _cachedNotebookData && now < _cacheExpiry) {
      return _cachedNotebookData;
    }
    _cachedNotebookData = await NBLM.getNotebookData(notebookId);
    _cacheExpiry = now + 2000; // 2s cache
    return _cachedNotebookData;
  }

  function _invalidateCache() {
    _cachedNotebookData = null;
    _cacheExpiry = 0;
  }

  // Sort groups: each has two directions, cycle through on click
  // State: null → asc → desc → null
  const SORT_GROUPS = [
    { id: 'name', label: () => NBLM.t('sortByName'), asc: 'name-asc', desc: 'name-desc',
      icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h7M4 12h5M4 17h3"/><path d="M17 3l4 4-4 4"/><path d="M21 7H11"/></svg>' },
    { id: 'type', label: () => NBLM.t('sortByType'), asc: 'type', desc: null,
      icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>' },
    { id: 'time', label: () => NBLM.t('sortByTime'), asc: 'time-old', desc: 'time-new',
      icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>' },
  ];

  function injectSearchBar() {
    if (document.getElementById(WRAPPER_ID)) return;

    const panelContent = document.querySelector('.source-panel-content');
    if (!panelContent) return;

    const wrapper = document.createElement('div');
    wrapper.id = WRAPPER_ID;
    wrapper.className = 'nblm-search-wrapper';

    // Search row
    const searchRow = document.createElement('div');
    searchRow.className = 'nblm-search-row';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'nblm-search-input';
    input.placeholder = NBLM.t('searchPlaceholder');

    const clearBtn = document.createElement('button');
    clearBtn.className = 'nblm-search-clear';
    clearBtn.textContent = '\u00d7';
    clearBtn.title = NBLM.t('clearSearch');

    const count = document.createElement('span');
    count.className = 'nblm-search-count';

    const filterBtn = document.createElement('button');
    filterBtn.className = 'nblm-tag-filter-btn';
    filterBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg> ' + NBLM.t('filter');
    filterBtn.title = NBLM.t('filterByTag');

    const sortBtn = document.createElement('button');
    sortBtn.className = 'nblm-sort-btn';
    sortBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5h10M11 9h7M11 13h4M3 17l3 3 3-3M6 18V4"/></svg> ' + NBLM.t('sort');
    sortBtn.title = NBLM.t('sortSources');

    // Batch button (always visible in search row)
    const BATCH_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>';
    const batchBtn = document.createElement('button');
    batchBtn.className = 'nblm-sort-btn';
    batchBtn.innerHTML = BATCH_ICON + ' ' + NBLM.t('batch');
    batchBtn.title = NBLM.t('batchActions');

    let _lastBatchCount = -1;
    function _updateBatchCount() {
      const n = _getCheckedCount();
      if (n === _lastBatchCount) return;
      _lastBatchCount = n;
      if (n > 0) {
        batchBtn.innerHTML = BATCH_ICON + ' ' + NBLM.t('batch') + ' <span class="nblm-batch-count">' + n + '</span>';
        batchBtn.classList.add('active');
      } else {
        batchBtn.innerHTML = BATCH_ICON + ' ' + NBLM.t('batch');
        batchBtn.classList.remove('active');
      }
    }

    // Update batch count on clicks (checkbox toggles)
    panelContent.addEventListener('click', () => {
      setTimeout(_updateBatchCount, 50);
    });

    // Row 1: search input + clear
    searchRow.appendChild(input);
    searchRow.appendChild(clearBtn);

    // Row 2: buttons (wraps automatically)
    const btnRow = document.createElement('div');
    btnRow.className = 'nblm-btn-row';
    btnRow.appendChild(filterBtn);
    btnRow.appendChild(sortBtn);
    btnRow.appendChild(batchBtn);
    btnRow.appendChild(count);

    // Active filters row
    const filtersRow = document.createElement('div');
    filtersRow.className = 'nblm-active-filters';

    // Actions row (visible when filtering)
    const actionsRow = document.createElement('div');
    actionsRow.className = 'nblm-search-actions';

    const addBtn = document.createElement('button');
    addBtn.className = 'nblm-select-filtered';
    addBtn.textContent = NBLM.t('selectResults');

    const removeBtn = document.createElement('button');
    removeBtn.className = 'nblm-select-filtered';
    removeBtn.textContent = NBLM.t('deselectResults');

    actionsRow.appendChild(addBtn);
    actionsRow.appendChild(removeBtn);

    wrapper.appendChild(searchRow);
    wrapper.appendChild(btnRow);
    wrapper.appendChild(filtersRow);
    wrapper.appendChild(actionsRow);

    // Insert between "select all" row and the first source card
    const firstSource = panelContent.querySelector('.single-source-container');
    if (firstSource) {
      firstSource.parentNode.insertBefore(wrapper, firstSource);
    } else {
      const selectAllContainer = panelContent.querySelector('.select-checkbox-all-sources-container');
      if (selectAllContainer) {
        selectAllContainer.after(wrapper);
      } else {
        panelContent.prepend(wrapper);
      }
    }

    // Events
    input.addEventListener('input', () => {
      _onSearchChange(input, clearBtn, actionsRow);
    });

    clearBtn.addEventListener('click', () => {
      input.value = '';
      _activeTagIds.clear();
      clearBtn.classList.remove('visible');
      actionsRow.classList.remove('visible');
      _renderActiveFilters(filtersRow);
      applyFilter();
      input.focus();
    });

    filterBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFilterDropdown(filterBtn, filtersRow);
    });

    sortBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSortDropdown(sortBtn);
    });

    addBtn.addEventListener('click', () => toggleFilteredSources(true));
    removeBtn.addEventListener('click', () => toggleFilteredSources(false));

    batchBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showBatchMenu(batchBtn);
    });

    // Show filter button after data loads
    _refreshFilterButton(filterBtn);

    updateCount(false, 0, 0);
  }

  function _onSearchChange(input, clearBtn, actionsRow) {
    const hasContent = input.value.length > 0 || _activeTagIds.size > 0;
    clearBtn.classList.toggle('visible', hasContent);
    actionsRow.classList.toggle('visible', hasContent);
    clearTimeout(_searchDebounceTimer);
    _searchDebounceTimer = setTimeout(() => applyFilter(), 150);
  }

  // --- Tag filter dropdown ---

  async function toggleFilterDropdown(filterBtn, filtersRow) {
    const existing = document.getElementById(DROPDOWN_ID);
    if (existing) {
      existing.remove();
      return;
    }

    const data = await _getNotebookData();
    const tagEntries = Object.entries(data.tags);

    const dropdown = document.createElement('div');
    dropdown.id = DROPDOWN_ID;
    dropdown.className = 'nblm-tag-filter-dropdown';

    if (tagEntries.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'nblm-tag-filter-empty';
      empty.textContent = NBLM.t('noTagsYet');
      dropdown.appendChild(empty);
    } else {
      // Count sources per tag
      const tagCounts = {};
      for (const [, src] of Object.entries(data.sources)) {
        for (const tid of src.tagIds || []) {
          tagCounts[tid] = (tagCounts[tid] || 0) + 1;
        }
      }

      tagEntries.forEach(([id, tag]) => {
        const item = document.createElement('div');
        item.className = 'nblm-tag-filter-item';
        if (_activeTagIds.has(id)) item.classList.add('selected');

        const dot = document.createElement('span');
        dot.className = 'nblm-tag-filter-item-dot';
        dot.style.backgroundColor = tag.color;

        const name = document.createElement('span');
        name.className = 'nblm-tag-filter-item-name';
        name.textContent = tag.name;

        const cnt = document.createElement('span');
        cnt.className = 'nblm-tag-filter-item-count';
        cnt.textContent = tagCounts[id] || 0;

        item.appendChild(dot);
        item.appendChild(name);
        item.appendChild(cnt);

        item.addEventListener('click', (e) => {
          e.stopPropagation();
          if (_activeTagIds.has(id)) {
            _activeTagIds.delete(id);
            item.classList.remove('selected');
          } else {
            _activeTagIds.add(id);
            item.classList.add('selected');
          }
          _renderActiveFilters(filtersRow);
          _updateFilterBtnState(filterBtn);
          applyFilter();
        });

        dropdown.appendChild(item);
      });
    }

    // "Manage tags" link at bottom
    if (tagEntries.length > 0) {
      const manageLink = document.createElement('button');
      manageLink.className = 'nblm-manage-tags-link';
      manageLink.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg> ' + NBLM.t('manageTags');
      manageLink.addEventListener('click', (e) => {
        e.stopPropagation();
        dropdown.remove();
        NBLM.openTagManager();
      });
      dropdown.appendChild(manageLink);
    }

    document.body.appendChild(dropdown);

    // Position below filter button
    const rect = filterBtn.getBoundingClientRect();
    NBLM.positionDropdown(dropdown, rect);

    // Close on outside click
    const close = (e) => {
      if (!dropdown.contains(e.target) && e.target !== filterBtn) {
        dropdown.remove();
        document.removeEventListener('click', close, true);
      }
    };
    setTimeout(() => document.addEventListener('click', close, true), 0);
  }

  function _updateFilterBtnState(filterBtn) {
    filterBtn.classList.toggle('active', _activeTagIds.size > 0);
  }

  async function _refreshFilterButton(filterBtn) {
    const data = await _getNotebookData();
    const hasTags = Object.keys(data.tags).length > 0;
    if (filterBtn) {
      filterBtn.classList.toggle('visible', hasTags);
    }
  }

  // --- Active filter chips ---

  function _renderActiveFilters(filtersRow) {
    if (!filtersRow) {
      filtersRow = document.querySelector('.nblm-active-filters');
    }
    if (!filtersRow) return;

    filtersRow.innerHTML = '';
    const data = _cachedNotebookData || { tags: {} };

    _activeTagIds.forEach((id) => {
      const tag = data.tags[id];
      if (!tag) return;

      const chip = document.createElement('span');
      chip.className = 'nblm-active-filter-chip';
      chip.style.backgroundColor = tag.color;

      const label = document.createTextNode(tag.name);

      const removeBtn = document.createElement('button');
      removeBtn.className = 'nblm-active-filter-chip-remove';
      removeBtn.textContent = '\u00d7';
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        _activeTagIds.delete(id);
        _renderActiveFilters(filtersRow);
        const filterBtn = document.querySelector('.nblm-tag-filter-btn');
        _updateFilterBtnState(filterBtn);
        applyFilter();
      });

      chip.appendChild(label);
      chip.appendChild(removeBtn);
      filtersRow.appendChild(chip);
    });

    filtersRow.classList.toggle('visible', _activeTagIds.size > 0);

    // Show actions row if filters active
    const actionsRow = document.querySelector('.nblm-search-actions');
    const input = document.querySelector('.nblm-search-input');
    if (actionsRow) {
      const hasContent = (input && input.value.length > 0) || _activeTagIds.size > 0;
      actionsRow.classList.toggle('visible', hasContent);
    }
  }

  // --- Filter logic ---

  async function applyFilter() {
    const input = document.querySelector('.nblm-search-input');
    const query = input ? input.value : '';

    // Parse tag: syntax
    const tagPattern = /tag:(\S+)/gi;
    let match;
    const syntaxTagNames = [];
    while ((match = tagPattern.exec(query)) !== null) {
      syntaxTagNames.push(match[1].toLowerCase());
    }
    const textQuery = query.replace(/tag:\S+/gi, '').trim().toLowerCase();

    // Resolve syntax tag names to IDs
    const data = await _getNotebookData();
    const syntaxTagIds = new Set();
    for (const [id, tag] of Object.entries(data.tags)) {
      if (syntaxTagNames.includes(tag.name.toLowerCase())) {
        syntaxTagIds.add(id);
      }
    }

    // Combine with active tag filters
    const allFilterTagIds = new Set([..._activeTagIds, ...syntaxTagIds]);

    const cards = document.querySelectorAll('.single-source-container');
    let visible = 0;
    const total = cards.length;

    cards.forEach((card) => {
      const titleEl = card.querySelector('.source-title span');
      const title = (titleEl?.textContent || '').toLowerCase();

      const sourceTitle = titleEl?.textContent?.trim() || '';
      const sourceData = data.sources[sourceTitle];
      const cardTagIds = sourceData?.tagIds || [];

      // Get tag names for text matching
      const cardTagNames = cardTagIds
        .map((id) => data.tags[id]?.name?.toLowerCase() || '')
        .filter(Boolean);

      // Text match: title or any tag name
      const textMatch =
        !textQuery ||
        title.includes(textQuery) ||
        cardTagNames.some((n) => n.includes(textQuery));

      // Tag filter: must have ALL selected tags
      const tagMatch =
        allFilterTagIds.size === 0 ||
        [...allFilterTagIds].every((id) => cardTagIds.includes(id));

      if (textMatch && tagMatch) {
        card.classList.remove('nblm-hidden');
        visible++;
      } else {
        card.classList.add('nblm-hidden');
      }
    });

    const hasFilter = textQuery || allFilterTagIds.size > 0;
    updateCount(hasFilter, visible, total);
  }

  function updateCount(hasFilter, visible, total) {
    const countEl = document.querySelector('.nblm-search-count');
    if (!countEl) return;

    if (!hasFilter) {
      countEl.textContent = String(total || document.querySelectorAll('.single-source-container').length);
    } else {
      countEl.textContent = `${visible} / ${total}`;
    }
  }

  function toggleFilteredSources(select) {
    const cards = document.querySelectorAll('.single-source-container');
    cards.forEach((card) => {
      if (card.classList.contains('nblm-hidden')) return;
      const checkbox = card.querySelector('.select-checkbox input[type="checkbox"]');
      if (!checkbox) return;
      if (select && !checkbox.checked) checkbox.click();
      else if (!select && checkbox.checked) checkbox.click();
    });
  }

  function reapplyFilter() {
    applyFilter();
  }

  async function refreshTagFilters() {
    _invalidateCache();
    const filterBtn = document.querySelector('.nblm-tag-filter-btn');
    await _refreshFilterButton(filterBtn);

    const filtersRow = document.querySelector('.nblm-active-filters');
    // Remove any active filter IDs that no longer exist
    const data = await _getNotebookData();
    for (const id of [..._activeTagIds]) {
      if (!data.tags[id]) _activeTagIds.delete(id);
    }
    _renderActiveFilters(filtersRow);
    applyFilter();
  }

  // --- Batch operations (on checked/selected sources) ---

  const BATCH_MENU_ID = 'nblm-batch-menu';
  const BULK_PICKER_ID = 'nblm-bulk-tag-picker';

  function _getCheckedCount() {
    let n = 0;
    document.querySelectorAll('.single-source-container .select-checkbox input[type="checkbox"]').forEach((cb) => {
      if (cb.checked) n++;
    });
    return n;
  }

  function _getCheckedSourceTitles() {
    const titles = [];
    document.querySelectorAll('.single-source-container').forEach((card) => {
      const checkbox = card.querySelector('.select-checkbox input[type="checkbox"]');
      if (!checkbox?.checked) return;
      const titleEl = card.querySelector('.source-title span');
      if (titleEl?.textContent?.trim()) titles.push(titleEl.textContent.trim());
    });
    return titles;
  }

  function showBatchMenu(anchorBtn) {
    const existing = document.getElementById(BATCH_MENU_ID);
    if (existing) { existing.remove(); return; }

    const titles = _getCheckedSourceTitles();

    const dropdown = document.createElement('div');
    dropdown.id = BATCH_MENU_ID;
    dropdown.className = 'nblm-tag-filter-dropdown';

    if (titles.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'nblm-tag-filter-empty';
      empty.textContent = NBLM.t('noSourcesSelected');
      dropdown.appendChild(empty);
    } else {
      const _icon = (svg, text) => `<span class="nblm-menu-icon">${svg}</span> ${text}`;
      const IC_ADD = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>';
      const IC_REMOVE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/></svg>';
      const IC_CLEAR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20H7L3 16l9-9 7 7-3 3"/><path d="M6.05 17.95L2 22"/><path d="M15 4l5 5"/></svg>';
      const IC_DELETE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>';

      // + Add tag
      const addItem = document.createElement('div');
      addItem.className = 'nblm-tag-filter-item';
      addItem.innerHTML = _icon(IC_ADD, NBLM.t('addTagToSelected'));
      addItem.addEventListener('click', (e) => {
        e.stopPropagation();
        dropdown.remove();
        showBulkTagPicker(anchorBtn, true);
      });
      dropdown.appendChild(addItem);

      // − Remove tag
      const removeItem = document.createElement('div');
      removeItem.className = 'nblm-tag-filter-item';
      removeItem.innerHTML = _icon(IC_REMOVE, NBLM.t('removeTagFromSelected'));
      removeItem.addEventListener('click', (e) => {
        e.stopPropagation();
        dropdown.remove();
        showBulkTagPicker(anchorBtn, false);
      });
      dropdown.appendChild(removeItem);

      // Clear all tags
      const clearItem = document.createElement('div');
      clearItem.className = 'nblm-tag-filter-item nblm-batch-danger';
      clearItem.innerHTML = _icon(IC_CLEAR, NBLM.t('clearTagsOnSelected'));
      clearItem.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!clearItem._pending) {
          clearItem._pending = true;
          clearItem.innerHTML = _icon(IC_CLEAR, NBLM.t('confirmClear'));
          setTimeout(() => {
            clearItem._pending = false;
            clearItem.innerHTML = _icon(IC_CLEAR, NBLM.t('clearTagsOnSelected'));
          }, 3000);
          return;
        }
        dropdown.remove();
        await bulkClearTags();
      });
      dropdown.appendChild(clearItem);

      // Delete sources (dangerous — two-click confirm)
      const deleteItem = document.createElement('div');
      deleteItem.className = 'nblm-tag-filter-item nblm-batch-danger';
      deleteItem.innerHTML = _icon(IC_DELETE, NBLM.t('deleteSources'));
      deleteItem.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!deleteItem._pending) {
          deleteItem._pending = true;
          deleteItem.innerHTML = _icon(IC_DELETE, NBLM.t('confirmDelete'));
          setTimeout(() => {
            deleteItem._pending = false;
            deleteItem.innerHTML = _icon(IC_DELETE, NBLM.t('deleteSources'));
          }, 3000);
          return;
        }
        dropdown.remove();
        await bulkDeleteSources();
      });
      dropdown.appendChild(deleteItem);
    }

    document.body.appendChild(dropdown);
    const rect = anchorBtn.getBoundingClientRect();
    NBLM.positionDropdown(dropdown, rect);

    const close = (e) => {
      if (!dropdown.contains(e.target) && e.target !== anchorBtn) {
        dropdown.remove();
        document.removeEventListener('click', close, true);
      }
    };
    setTimeout(() => document.addEventListener('click', close, true), 0);
  }

  async function showBulkTagPicker(anchorBtn, isAdd) {
    document.getElementById(BULK_PICKER_ID)?.remove();

    const data = await _getNotebookData();
    const tagEntries = Object.entries(data.tags);

    if (tagEntries.length === 0 && !isAdd) return;

    const dropdown = document.createElement('div');
    dropdown.id = BULK_PICKER_ID;
    dropdown.className = 'nblm-tag-filter-dropdown';

    if (isAdd) {
      tagEntries.forEach(([id, tag]) => {
        const item = document.createElement('div');
        item.className = 'nblm-tag-filter-item';

        const dot = document.createElement('span');
        dot.className = 'nblm-tag-filter-item-dot';
        dot.style.backgroundColor = tag.color;

        const name = document.createElement('span');
        name.className = 'nblm-tag-filter-item-name';
        name.textContent = tag.name;

        item.appendChild(dot);
        item.appendChild(name);
        item.addEventListener('click', async (e) => {
          e.stopPropagation();
          await bulkAddTag(id);
          dropdown.remove();
        });
        dropdown.appendChild(item);
      });

      // Create new tag input
      const createRow = document.createElement('div');
      createRow.className = 'nblm-tag-filter-item';
      createRow.style.padding = '4px 12px';

      const newInput = document.createElement('input');
      newInput.className = 'nblm-tag-input';
      newInput.style.width = '100%';
      newInput.placeholder = NBLM.t('newTagPlaceholder');
      newInput.addEventListener('keydown', async (e) => {
        if (e.key === 'Enter' && newInput.value.trim()) {
          e.stopPropagation();
          const notebookId = NBLM.getNotebookId();
          let existing = await NBLM.findTagByName(notebookId, newInput.value.trim());
          const tagId = existing ? existing.id : await NBLM.createTag(notebookId, newInput.value.trim());
          await bulkAddTag(tagId);
          dropdown.remove();
        }
      });
      newInput.addEventListener('click', (e) => e.stopPropagation());
      createRow.appendChild(newInput);
      dropdown.appendChild(createRow);
    } else {
      if (tagEntries.length === 0) return;
      tagEntries.forEach(([id, tag]) => {
        const item = document.createElement('div');
        item.className = 'nblm-tag-filter-item';

        const dot = document.createElement('span');
        dot.className = 'nblm-tag-filter-item-dot';
        dot.style.backgroundColor = tag.color;

        const name = document.createElement('span');
        name.className = 'nblm-tag-filter-item-name';
        name.textContent = tag.name;

        item.appendChild(dot);
        item.appendChild(name);
        item.addEventListener('click', async (e) => {
          e.stopPropagation();
          await bulkRemoveTag(id);
          dropdown.remove();
        });
        dropdown.appendChild(item);
      });
    }

    document.body.appendChild(dropdown);
    const rect = anchorBtn.getBoundingClientRect();
    NBLM.positionDropdown(dropdown, rect);

    const close = (e) => {
      if (!dropdown.contains(e.target) && e.target !== anchorBtn) {
        dropdown.remove();
        document.removeEventListener('click', close, true);
      }
    };
    setTimeout(() => document.addEventListener('click', close, true), 0);
  }

  async function bulkAddTag(tagId) {
    const notebookId = NBLM.getNotebookId();
    if (!notebookId) return;
    const titles = _getCheckedSourceTitles();
    _showLoading(`Adding tag to ${titles.length} sources...`);
    await NBLM.batchAddTag(notebookId, titles, tagId);
    NBLM.renderAllTags();
    refreshTagFilters();
    _hideLoading();
  }

  async function bulkRemoveTag(tagId) {
    const notebookId = NBLM.getNotebookId();
    if (!notebookId) return;
    const titles = _getCheckedSourceTitles();
    _showLoading(`Removing tag from ${titles.length} sources...`);
    await NBLM.batchRemoveTag(notebookId, titles, tagId);
    NBLM.renderAllTags();
    refreshTagFilters();
    _hideLoading();
  }

  async function bulkClearTags() {
    const notebookId = NBLM.getNotebookId();
    if (!notebookId) return;
    const titles = _getCheckedSourceTitles();
    _showLoading(`Clearing tags on ${titles.length} sources...`);
    await NBLM.batchClearTags(notebookId, titles);
    NBLM.renderAllTags();
    refreshTagFilters();
    _hideLoading();
  }

  async function bulkDeleteSources() {
    const cards = Array.from(document.querySelectorAll('.single-source-container'));
    const checkedCards = cards.filter((card) => {
      const cb = card.querySelector('.select-checkbox input[type="checkbox"]');
      return cb?.checked;
    });
    if (checkedCards.length === 0) return;

    _showLoading(`Deleting ${checkedCards.length} sources...`);
    for (const card of checkedCards) {
      const moreBtn = card.querySelector('.source-item-more-button');
      if (!moreBtn) continue;

      moreBtn.click();

      // Wait for Angular Material menu to render
      await new Promise((resolve) => setTimeout(resolve, 300));

      // Find the delete menu item (mat-icon with "delete" text)
      const menuItems = document.querySelectorAll('.mat-mdc-menu-item, [mat-menu-item]');
      let deleteMenuItem = null;
      for (const item of menuItems) {
        const icon = item.querySelector('mat-icon');
        if (icon?.textContent?.trim() === 'delete') {
          deleteMenuItem = item;
          break;
        }
      }

      if (deleteMenuItem) {
        deleteMenuItem.click();
        // Wait for deletion to process
        await new Promise((resolve) => setTimeout(resolve, 500));
      } else {
        // Close menu if delete not found
        document.body.click();
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }
    _hideLoading();
  }

  // --- Sort ---

  const SORT_DROPDOWN_ID = 'nblm-sort-dropdown';
  let _currentSort = 'default';

  function _getSortDirection(groupId) {
    const group = SORT_GROUPS.find((g) => g.id === groupId);
    if (!group) return null;
    if (_currentSort === group.asc) return 'asc';
    if (_currentSort === group.desc) return 'desc';
    return null;
  }

  function toggleSortDropdown(sortBtn) {
    const existing = document.getElementById(SORT_DROPDOWN_ID);
    if (existing) {
      existing.remove();
      return;
    }

    const dropdown = document.createElement('div');
    dropdown.id = SORT_DROPDOWN_ID;
    dropdown.className = 'nblm-tag-filter-dropdown';

    SORT_GROUPS.forEach((group) => {
      const dir = _getSortDirection(group.id);

      const item = document.createElement('div');
      item.className = 'nblm-tag-filter-item';
      if (dir) item.classList.add('selected');

      const iconSpan = document.createElement('span');
      iconSpan.className = 'nblm-menu-icon';
      iconSpan.innerHTML = group.icon;

      const name = document.createElement('span');
      name.className = 'nblm-tag-filter-item-name';
      name.textContent = group.label();

      item.appendChild(iconSpan);
      item.appendChild(name);

      if (group.desc) {
        const arrow = document.createElement('span');
        arrow.className = 'nblm-sort-arrow';
        if (dir === 'asc') arrow.textContent = '\u2191';
        else if (dir === 'desc') arrow.textContent = '\u2193';
        item.appendChild(arrow);
      }

      item.addEventListener('click', (e) => {
        e.stopPropagation();
        // Cycle: null → asc → desc → null (or null → asc → null for type)
        if (!dir) {
          _currentSort = group.asc;
        } else if (dir === 'asc' && group.desc) {
          _currentSort = group.desc;
        } else {
          _currentSort = 'default';
        }
        sortBtn.classList.toggle('active', _currentSort !== 'default');
        applySortToDOM();
        dropdown.remove();
      });
      dropdown.appendChild(item);
    });

    document.body.appendChild(dropdown);
    const rect = sortBtn.getBoundingClientRect();
    NBLM.positionDropdown(dropdown, rect);

    const close = (e) => {
      if (!dropdown.contains(e.target) && e.target !== sortBtn) {
        dropdown.remove();
        document.removeEventListener('click', close, true);
      }
    };
    setTimeout(() => document.addEventListener('click', close, true), 0);
  }

  async function applySortToDOM() {
    const panelContent = document.querySelector('.source-panel-content');
    if (!panelContent) return;

    const cards = Array.from(document.querySelectorAll('.single-source-container'));
    if (cards.length === 0) return;

    if (_currentSort === 'default') {
      cards.sort((a, b) => {
        const ai = parseInt(a.dataset.nblmOrigIndex || '0', 10);
        const bi = parseInt(b.dataset.nblmOrigIndex || '0', 10);
        return ai - bi;
      });
    } else {
      // Save original index if not yet saved
      cards.forEach((card, i) => {
        if (!card.dataset.nblmOrigIndex) card.dataset.nblmOrigIndex = String(i);
      });

      // Load timestamps for time sort
      let data = null;
      if (_currentSort === 'time-new' || _currentSort === 'time-old') {
        data = await _getNotebookData();
      }

      cards.sort((a, b) => {
        const titleA = (a.querySelector('.source-title span')?.textContent || '').toLowerCase();
        const titleB = (b.querySelector('.source-title span')?.textContent || '').toLowerCase();

        if (_currentSort === 'name-asc') {
          return titleA.localeCompare(titleB);
        } else if (_currentSort === 'name-desc') {
          return titleB.localeCompare(titleA);
        } else if (_currentSort === 'type') {
          const typeA = NBLM.getSourceInfo(a).sourceType;
          const typeB = NBLM.getSourceInfo(b).sourceType;
          const cmp = typeA.localeCompare(typeB);
          return cmp !== 0 ? cmp : titleA.localeCompare(titleB);
        } else if (_currentSort === 'time-new' || _currentSort === 'time-old') {
          const rawA = a.querySelector('.source-title span')?.textContent?.trim() || '';
          const rawB = b.querySelector('.source-title span')?.textContent?.trim() || '';
          const tsA = data?.sources[rawA]?.firstSeen || 0;
          const tsB = data?.sources[rawB]?.firstSeen || 0;
          return _currentSort === 'time-new' ? tsB - tsA : tsA - tsB;
        }
        return 0;
      });
    }

    // Re-append in sorted order — use actual parent of cards
    const cardParent = cards[0].parentNode;
    cards.forEach((card) => cardParent.appendChild(card));

    // Re-render tags after DOM reorder
    NBLM.renderAllTags();
  }

  function removeSearchBar() {
    document.getElementById(WRAPPER_ID)?.remove();
    document.getElementById(DROPDOWN_ID)?.remove();
    document.getElementById(SORT_DROPDOWN_ID)?.remove();
    document.getElementById(BATCH_MENU_ID)?.remove();
    document.getElementById(BULK_PICKER_ID)?.remove();
    _activeTagIds.clear();
    _invalidateCache();
    _currentSort = 'default';
  }

  // Listen for language change from popup
  try {
    chrome.runtime?.onMessage?.addListener((msg) => {
      if (msg.type === 'nblm-lang-changed') {
        NBLM.setLang(msg.lang);
        removeSearchBar();
        injectSearchBar();
        applyFilter();
        NBLM.renderAllTags();
      }
    });
  } catch { /* ignore if context invalidated */ }

  Object.assign(NBLM, {
    injectSearchBar,
    reapplyFilter,
    refreshTagFilters,
    removeSearchBar,
  });
})();
