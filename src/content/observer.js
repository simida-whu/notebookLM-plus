/**
 * MutationObserver-based detection for NotebookLM source panel.
 * Handles SPA navigation (notebook switches without page reload).
 */

(function () {
  const NBLM = (window.__NBLM = window.__NBLM || {});

  const SOURCE_PANEL_SELECTOR = '.source-panel';
  const SOURCE_CARD_SELECTOR = '.single-source-container';

  let _panelReadyCallbacks = [];
  let _listChangedCallbacks = [];
  let _panelDetected = false;
  let _lastSourceCount = 0;
  let _observer = null;

  function onSourcePanelReady(callback) {
    _panelReadyCallbacks.push(callback);
    // If panel already exists, fire immediately
    if (_panelDetected && document.querySelector(SOURCE_PANEL_SELECTOR)) {
      callback();
    }
  }

  function onSourceListChanged(callback) {
    _listChangedCallbacks.push(callback);
  }

  function _notifyPanelReady() {
    _panelReadyCallbacks.forEach((cb) => {
      try { cb(); } catch (e) { console.error('[NotebookLM+] panelReady callback error:', e); }
    });
  }

  function _notifyListChanged() {
    _listChangedCallbacks.forEach((cb) => {
      try { cb(); } catch (e) { console.error('[NotebookLM+] listChanged callback error:', e); }
    });
  }

  function _checkSourcePanel() {
    const panel = document.querySelector(SOURCE_PANEL_SELECTOR);
    if (panel && !_panelDetected) {
      _panelDetected = true;
      _notifyPanelReady();
    } else if (!panel && _panelDetected) {
      // Panel removed (navigated away from notebook)
      _panelDetected = false;
      _lastSourceCount = 0;
    }

    // Check source count changes
    if (_panelDetected) {
      const currentCount = document.querySelectorAll(SOURCE_CARD_SELECTOR).length;
      if (currentCount !== _lastSourceCount) {
        _lastSourceCount = currentCount;
        _notifyListChanged();
      }
    }
  }

  let _throttleTimer = null;

  function _throttledCheck() {
    if (_throttleTimer) return;
    _throttleTimer = setTimeout(() => {
      _throttleTimer = null;
      _checkSourcePanel();
    }, 200);
  }

  function startObserving() {
    if (_observer) return;

    // Initial check
    _checkSourcePanel();

    _observer = new MutationObserver(() => {
      _throttledCheck();
    });

    _observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  function stopObserving() {
    if (_observer) {
      _observer.disconnect();
      _observer = null;
    }
  }

  // Auto-start
  startObserving();

  Object.assign(NBLM, {
    onSourcePanelReady,
    onSourceListChanged,
    startObserving,
    stopObserving,
  });
})();
