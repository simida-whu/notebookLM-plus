/**
 * NotebookLM+ Tag UI — render tags on source cards, add/remove with auto-complete.
 */

(function () {
  const NBLM = (window.__NBLM = window.__NBLM || {});
  const TAGS_ROW_CLASS = 'nblm-tags-row';

  // --- Render tags on all source cards ---

  async function renderAllTags() {
    const notebookId = NBLM.getNotebookId();
    if (!notebookId) return;

    try {
      const data = await NBLM.getNotebookData(notebookId);
      const cards = document.querySelectorAll('.single-source-container');

      cards.forEach((card) => {
        const titleEl = card.querySelector('.source-title span');
        const sourceTitle = titleEl?.textContent?.trim();
        if (!sourceTitle) return;

        const sourceData = data.sources[sourceTitle];
        const tagIds = sourceData?.tagIds || [];

        // Skip re-render if tags haven't changed
        const fingerprint = tagIds.join(',');
        if (card.dataset.nblmTagFingerprint === fingerprint) return;
        card.dataset.nblmTagFingerprint = fingerprint;

        renderTagsOnCard(card, tagIds, data.tags, notebookId, sourceTitle);
      });
    } catch (e) {
      console.error('[NotebookLM+] renderAllTags error:', e);
    }
  }

  function renderTagsOnCard(card, tagIds, tagDefs, notebookId, sourceTitle) {
    // Update fingerprint so renderAllTags can skip unchanged cards
    card.dataset.nblmTagFingerprint = tagIds.join(',');

    const titleColumn = card.querySelector('.source-title-column');
    if (!titleColumn) return;

    // Remove existing tags row
    let row = card.querySelector('.' + TAGS_ROW_CLASS);
    if (row) row.remove();

    // Create new row
    row = document.createElement('div');
    row.className = TAGS_ROW_CLASS;

    // Prevent all clicks in tag row from bubbling to source card's stretched button
    row.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
    });

    // Render each tag chip
    tagIds.forEach((tagId) => {
      const tagDef = tagDefs[tagId];
      if (!tagDef) return;

      const chip = createTagChip(tagDef, () => {
        removeTagAndRerender(notebookId, sourceTitle, tagId, card);
      });
      row.appendChild(chip);
    });

    // Add "+" button
    const addBtn = document.createElement('button');
    addBtn.className = 'nblm-tag-add-btn';
    addBtn.textContent = '+';
    addBtn.title = NBLM.t('addTag');
    addBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showTagInput(row, addBtn, notebookId, sourceTitle, card);
    });
    row.appendChild(addBtn);

    titleColumn.appendChild(row);
  }

  function createTagChip(tagDef, onRemove) {
    const chip = document.createElement('span');
    chip.className = 'nblm-tag-chip';
    chip.style.backgroundColor = tagDef.color;

    const label = document.createElement('span');
    label.className = 'nblm-tag-chip-label';
    label.textContent = tagDef.name;

    const removeBtn = document.createElement('button');
    removeBtn.className = 'nblm-tag-chip-remove';
    removeBtn.textContent = '\u00d7';
    removeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onRemove();
    });

    chip.appendChild(label);
    chip.appendChild(removeBtn);
    return chip;
  }

  async function removeTagAndRerender(notebookId, sourceTitle, tagId, card) {
    await NBLM.removeTagFromSource(notebookId, sourceTitle, tagId);
    const data = await NBLM.getNotebookData(notebookId);
    const sourceData = data.sources[sourceTitle];
    renderTagsOnCard(card, sourceData?.tagIds || [], data.tags, notebookId, sourceTitle);
    if (NBLM.refreshTagFilters) NBLM.refreshTagFilters();
  }

  // --- Inline tag input with auto-complete ---

  function showTagInput(row, addBtn, notebookId, sourceTitle, card) {
    // Don't create duplicate inputs
    if (row.querySelector('.nblm-tag-input-container')) return;

    addBtn.style.display = 'none';

    const container = document.createElement('div');
    container.className = 'nblm-tag-input-container';

    const input = document.createElement('input');
    input.className = 'nblm-tag-input';
    input.placeholder = NBLM.t('tagInputPlaceholder');

    // Append dropdown to document.body so it's not clipped by overflow containers
    const dropdown = document.createElement('div');
    dropdown.className = 'nblm-tag-autocomplete';
    dropdown.style.display = 'none';
    document.body.appendChild(dropdown);

    container.appendChild(input);
    row.insertBefore(container, addBtn);

    input.focus();

    // Position dropdown relative to input using fixed positioning
    function positionDropdown() {
      const rect = input.getBoundingClientRect();
      NBLM.positionDropdown(dropdown, rect);
      dropdown.style.minWidth = rect.width + 'px';
    }

    let activeIndex = -1;

    input.addEventListener('input', () => {
      activeIndex = -1;
      positionDropdown();
      updateAutocomplete(input, dropdown, notebookId, sourceTitle, container, addBtn, card);
    });

    input.addEventListener('keydown', (e) => {
      const items = dropdown.querySelectorAll('.nblm-tag-autocomplete-item');
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIndex = Math.min(activeIndex + 1, items.length - 1);
        highlightItem(items, activeIndex);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIndex = Math.max(activeIndex - 1, 0);
        highlightItem(items, activeIndex);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (activeIndex >= 0 && items[activeIndex]) {
          items[activeIndex].click();
        } else if (input.value.trim()) {
          selectOrCreateTag(input.value.trim(), notebookId, sourceTitle, card, container, addBtn);
        }
      } else if (e.key === 'Escape') {
        closeTagInput(container, addBtn);
      }
    });

    // Close on outside click (check both container and dropdown)
    const onClickOutside = (e) => {
      if (!container.contains(e.target) && !dropdown.contains(e.target)) {
        closeTagInput(container, addBtn);
        document.removeEventListener('click', onClickOutside, true);
      }
    };
    setTimeout(() => document.addEventListener('click', onClickOutside, true), 0);

    positionDropdown();
    updateAutocomplete(input, dropdown, notebookId, sourceTitle, container, addBtn, card);
  }

  async function updateAutocomplete(input, dropdown, notebookId, sourceTitle, container, addBtn, card) {
    const query = input.value.trim().toLowerCase();
    const allTags = await NBLM.getAllTags(notebookId);
    const sourceData = await NBLM.getSourceData(notebookId, sourceTitle);
    const existingIds = sourceData.tagIds || [];

    // Filter: exclude already-assigned tags, match query
    const options = Object.entries(allTags)
      .filter(([id]) => !existingIds.includes(id))
      .filter(([, tag]) => !query || tag.name.toLowerCase().includes(query))
      .slice(0, 8);

    dropdown.innerHTML = '';

    options.forEach(([id, tag]) => {
      const item = document.createElement('div');
      item.className = 'nblm-tag-autocomplete-item';
      item.dataset.tagId = id;

      const dot = document.createElement('span');
      dot.className = 'nblm-tag-autocomplete-dot';
      dot.style.backgroundColor = tag.color;

      const label = document.createTextNode(tag.name);

      item.appendChild(dot);
      item.appendChild(label);
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        assignExistingTag(id, notebookId, sourceTitle, container, addBtn, card);
      });
      dropdown.appendChild(item);
    });

    // "Create new" option if query doesn't exactly match any existing tag
    if (query && !Object.values(allTags).some((t) => t.name.toLowerCase() === query)) {
      const createItem = document.createElement('div');
      createItem.className = 'nblm-tag-autocomplete-item nblm-tag-autocomplete-create';
      createItem.textContent = `${NBLM.t('createTag')} "${input.value.trim()}"`;
      createItem.addEventListener('click', (e) => {
        e.stopPropagation();
        selectOrCreateTag(input.value.trim(), notebookId, sourceTitle, card, container, addBtn);
      });
      dropdown.appendChild(createItem);
    }

    dropdown.style.display = dropdown.children.length > 0 ? 'block' : 'none';
  }

  function highlightItem(items, index) {
    items.forEach((item, i) => {
      item.classList.toggle('active', i === index);
    });
  }

  async function assignExistingTag(tagId, notebookId, sourceTitle, container, addBtn, card) {
    await NBLM.addTagToSource(notebookId, sourceTitle, tagId);
    closeTagInput(container, addBtn);
    const data = await NBLM.getNotebookData(notebookId);
    renderTagsOnCard(card, data.sources[sourceTitle]?.tagIds || [], data.tags, notebookId, sourceTitle);
    if (NBLM.refreshTagFilters) NBLM.refreshTagFilters();
  }

  async function selectOrCreateTag(name, notebookId, sourceTitle, card, container, addBtn) {
    let existing = await NBLM.findTagByName(notebookId, name);
    let tagId;
    if (existing) {
      tagId = existing.id;
    } else {
      tagId = await NBLM.createTag(notebookId, name);
    }
    await NBLM.addTagToSource(notebookId, sourceTitle, tagId);
    closeTagInput(container, addBtn);
    const data = await NBLM.getNotebookData(notebookId);
    renderTagsOnCard(card, data.sources[sourceTitle]?.tagIds || [], data.tags, notebookId, sourceTitle);
    if (NBLM.refreshTagFilters) NBLM.refreshTagFilters();
  }

  function closeTagInput(container, addBtn) {
    // Remove dropdown from body
    document.querySelectorAll('body > .nblm-tag-autocomplete').forEach((el) => el.remove());
    if (container) container.remove();
    if (addBtn) addBtn.style.display = '';
  }

  // --- Expose ---

  Object.assign(NBLM, {
    renderAllTags,
    renderTagsOnCard,
  });
})();
