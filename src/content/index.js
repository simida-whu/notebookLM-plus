/**
 * NotebookLM+ Content Script Entry Point
 */

(function () {
  const NBLM = window.__NBLM;
  const LOG_PREFIX = '[NotebookLM+]';

  async function init() {
    const notebookId = NBLM.getNotebookId();
    if (!notebookId) {
      console.log(LOG_PREFIX, 'Not on a notebook page, waiting for navigation...');
      return;
    }

    console.log(LOG_PREFIX, 'Notebook detected:', notebookId);

    await NBLM.initLang();

    let firstLoad = true;

    NBLM.onSourcePanelReady(() => {
      console.log(LOG_PREFIX, 'Source panel detected, waiting for sources to load...');
    });

    NBLM.onSourceListChanged(() => {
      const sources = NBLM.getSourceList();
      if (firstLoad) {
        firstLoad = false;
        console.log(LOG_PREFIX, `${sources.length} sources loaded`);
        NBLM.injectSearchBar();
      } else {
        console.log(LOG_PREFIX, `Source list changed, now ${sources.length} sources`);
      }
      // Record timestamps for new sources
      NBLM.recordSourceTimestamps(notebookId, sources.map((s) => s.title));
      NBLM.reapplyFilter();
      NBLM.renderAllTags();
    });
  }

  // Handle SPA navigation
  let lastPath = location.pathname;
  new MutationObserver(() => {
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      console.log(LOG_PREFIX, 'Navigation detected:', lastPath);
      init();
    }
  }).observe(document.body, { childList: true, subtree: true });

  init();
})();
