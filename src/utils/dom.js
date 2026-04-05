/**
 * DOM helpers for extracting source data from NotebookLM pages.
 * Selectors based on technical research (2026-04-05).
 */

const SELECTORS = {
  sourcePanel: '.source-panel',
  sourcePanelContent: '.source-panel-content',
  sourceCard: '.single-source-container',
  sourceButton: '.source-stretched-button',
  sourceTitle: '.source-title span',
  sourceCheckbox: '.select-checkbox input[type="checkbox"]',
  selectAllCheckbox: '.select-checkbox-all-sources input[type="checkbox"]',
  moreButton: '.source-item-more-button',
  addSourceButton: '.add-source-button',
  iconContainer: '.icon-and-menu-container',
};

function getNotebookId() {
  const match = location.pathname.match(/\/notebook\/([a-f0-9-]+)/);
  return match ? match[1] : null;
}

function getSourceElements() {
  return document.querySelectorAll(SELECTORS.sourceCard);
}

function getSourceInfo(element) {
  const button = element.querySelector(SELECTORS.sourceButton);
  const titleSpan = element.querySelector(SELECTORS.sourceTitle);
  const checkbox = element.querySelector(SELECTORS.sourceCheckbox);
  const iconContainer = element.querySelector(SELECTORS.iconContainer);

  const title = titleSpan?.textContent?.trim() || button?.getAttribute('aria-label') || '';

  // Detect source type from icon
  const faviconImg = iconContainer?.querySelector('img[src*="favicon"]');
  const icons = iconContainer?.querySelectorAll('mat-icon, .google-symbols');
  const iconTexts = Array.from(icons || []).map(i => i.textContent?.trim());
  let sourceType = 'unknown';
  let sourceUrl = null;

  if (faviconImg) {
    sourceType = 'web';
    const match = faviconImg.src.match(/[?&](?:domain|url)=([^&]+)/);
    sourceUrl = match ? decodeURIComponent(match[1]) : null;
  } else if (iconTexts.includes('video_youtube')) {
    sourceType = 'youtube';
  } else if (iconTexts.includes('description') || iconTexts.includes('picture_as_pdf')) {
    sourceType = 'document';
  } else if (iconTexts.includes('slideshow')) {
    sourceType = 'slides';
  }

  return {
    title,
    sourceType,
    sourceUrl,
    isChecked: checkbox?.checked ?? false,
  };
}

function getSourceList() {
  const elements = getSourceElements();
  return Array.from(elements).map((el, index) => ({
    index,
    element: el,
    ...getSourceInfo(el),
  }));
}

function positionDropdown(dropdown, anchorRect) {
  const gap = 4;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const dw = dropdown.offsetWidth || 180;
  const dh = dropdown.offsetHeight || 200;

  let top;
  if (anchorRect.bottom + gap + dh <= vh) {
    top = anchorRect.bottom + gap;
  } else if (anchorRect.top - gap - dh >= 0) {
    top = anchorRect.top - gap - dh;
  } else {
    top = Math.max(4, vh - dh - 4);
  }

  let left = anchorRect.left;
  if (left + dw > vw - 4) {
    left = Math.max(4, vw - dw - 4);
  }

  dropdown.style.top = top + 'px';
  dropdown.style.left = left + 'px';
}

// Expose globally for content script (no module bundler)
window.__NBLM = window.__NBLM || {};
Object.assign(window.__NBLM, {
  SELECTORS,
  getNotebookId,
  getSourceElements,
  getSourceInfo,
  getSourceList,
  positionDropdown,
});
