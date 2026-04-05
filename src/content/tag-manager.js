/**
 * NotebookLM+ Tag Manager — overlay for managing all tag definitions.
 */

(function () {
  const NBLM = (window.__NBLM = window.__NBLM || {});
  const OVERLAY_ID = 'nblm-tag-manager-overlay';

  async function openTagManager() {
    if (document.getElementById(OVERLAY_ID)) return;

    const notebookId = NBLM.getNotebookId();
    if (!notebookId) return;

    const overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.className = 'nblm-tag-manager-overlay';

    const panel = document.createElement('div');
    panel.className = 'nblm-tag-manager';

    // Header
    const header = document.createElement('div');
    header.className = 'nblm-tag-manager-header';

    const title = document.createElement('span');
    title.className = 'nblm-tag-manager-title';
    title.textContent = NBLM.t('tagManager');

    const closeBtn = document.createElement('button');
    closeBtn.className = 'nblm-tag-manager-close';
    closeBtn.textContent = '\u00d7';
    closeBtn.addEventListener('click', () => closeTagManager());

    header.appendChild(title);
    header.appendChild(closeBtn);

    // List
    const list = document.createElement('div');
    list.className = 'nblm-tag-manager-list';

    panel.appendChild(header);
    panel.appendChild(list);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    // Close on overlay click
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeTagManager();
    });

    // Close on Escape
    const onKey = (e) => {
      if (e.key === 'Escape') {
        closeTagManager();
        document.removeEventListener('keydown', onKey);
      }
    };
    document.addEventListener('keydown', onKey);

    await renderTagList(list, notebookId);
  }

  async function renderTagList(list, notebookId) {
    list.innerHTML = '';

    const data = await NBLM.getNotebookData(notebookId);
    const tagEntries = Object.entries(data.tags);

    if (tagEntries.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'nblm-tag-manager-empty';
      empty.textContent = NBLM.t('tagManagerEmpty');
      list.appendChild(empty);
      return;
    }

    // Count sources per tag
    const tagCounts = {};
    for (const [, src] of Object.entries(data.sources)) {
      for (const tid of src.tagIds || []) {
        tagCounts[tid] = (tagCounts[tid] || 0) + 1;
      }
    }

    tagEntries.forEach(([id, tag]) => {
      const item = document.createElement('div');
      item.className = 'nblm-tag-manager-item';

      // Color circle
      const colorBtn = document.createElement('div');
      colorBtn.className = 'nblm-tag-manager-color';
      colorBtn.style.backgroundColor = tag.color;
      colorBtn.title = NBLM.t('changeColor');
      colorBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showColorPicker(colorBtn, tag.color, async (newColor) => {
          await NBLM.updateTag(notebookId, id, { color: newColor });
          colorBtn.style.backgroundColor = newColor;
          NBLM.renderAllTags();
          if (NBLM.refreshTagFilters) NBLM.refreshTagFilters();
        });
      });

      // Name input
      const nameInput = document.createElement('input');
      nameInput.className = 'nblm-tag-manager-name';
      nameInput.value = tag.name;
      let debounceTimer;
      nameInput.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(async () => {
          const newName = nameInput.value.trim();
          if (newName && newName !== tag.name) {
            await NBLM.updateTag(notebookId, id, { name: newName });
            tag.name = newName;
            NBLM.renderAllTags();
            if (NBLM.refreshTagFilters) NBLM.refreshTagFilters();
          }
        }, 500);
      });
      nameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') nameInput.blur();
      });

      // Count
      const count = document.createElement('span');
      count.className = 'nblm-tag-manager-count';
      count.textContent = `${tagCounts[id] || 0} ${NBLM.t('sources')}`;

      // Delete button
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'nblm-tag-manager-delete';
      deleteBtn.textContent = '\u{1f5d1}';
      deleteBtn.title = NBLM.t('deleteTag');
      deleteBtn.addEventListener('click', async () => {
        if (!deleteBtn._confirmPending) {
          deleteBtn._confirmPending = true;
          deleteBtn.textContent = '?';
          deleteBtn.style.opacity = '1';
          deleteBtn.classList.add('nblm-tag-manager-delete-confirm');
          deleteBtn._timeout = setTimeout(() => {
            deleteBtn._confirmPending = false;
            deleteBtn.textContent = '\u{1f5d1}';
            deleteBtn.style.opacity = '';
            deleteBtn.classList.remove('nblm-tag-manager-delete-confirm');
          }, 3000);
          return;
        }
        clearTimeout(deleteBtn._timeout);
        await NBLM.deleteTag(notebookId, id);
        item.remove();
        NBLM.renderAllTags();
        if (NBLM.refreshTagFilters) NBLM.refreshTagFilters();
        // Show empty state if no tags left
        const remaining = list.querySelectorAll('.nblm-tag-manager-item');
        if (remaining.length === 0) {
          await renderTagList(list, notebookId);
        }
      });

      item.appendChild(colorBtn);
      item.appendChild(nameInput);
      item.appendChild(count);
      item.appendChild(deleteBtn);
      list.appendChild(item);
    });
  }

  function showColorPicker(anchor, currentColor, onSelect) {
    // Remove existing
    document.querySelectorAll('.nblm-color-picker').forEach((el) => el.remove());

    const picker = document.createElement('div');
    picker.className = 'nblm-color-picker';

    NBLM.TAG_COLORS.forEach((color) => {
      const swatch = document.createElement('div');
      swatch.className = 'nblm-color-picker-swatch';
      if (color === currentColor) swatch.classList.add('active');
      swatch.style.backgroundColor = color;
      swatch.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelect(color);
        picker.remove();
      });
      picker.appendChild(swatch);
    });

    anchor.style.position = 'relative';
    document.body.appendChild(picker);

    // Position next to the color circle
    const rect = anchor.getBoundingClientRect();
    NBLM.positionDropdown(picker, rect);

    const close = (e) => {
      if (!picker.contains(e.target) && e.target !== anchor) {
        picker.remove();
        document.removeEventListener('click', close, true);
      }
    };
    setTimeout(() => document.addEventListener('click', close, true), 0);
  }

  function closeTagManager() {
    document.getElementById(OVERLAY_ID)?.remove();
    document.querySelectorAll('.nblm-color-picker').forEach((el) => el.remove());
  }

  Object.assign(NBLM, {
    openTagManager,
    closeTagManager,
  });
})();
