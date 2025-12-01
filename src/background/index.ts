console.log('Background script loaded');

// Check if Side Panel API is available (Chrome 114+)
if (chrome.sidePanel) {
    // Enable side panel on all tabs
    chrome.sidePanel
        .setPanelBehavior({ openPanelOnActionClick: true })
        .catch((error: unknown) => console.error('Error setting panel behavior:', error));

    // Open side panel when extension icon is clicked
    chrome.action.onClicked.addListener((tab) => {
        if (tab.id && chrome.sidePanel) {
            chrome.sidePanel.open({ tabId: tab.id })
                .catch((error: unknown) => console.error('Error opening side panel:', error));
        }
    });
} else {
    console.error('Side Panel API is not available. Please update Chrome to version 114 or later.');

    // Fallback: Open popup or new tab
    chrome.action.onClicked.addListener(() => {
        chrome.tabs.create({
            url: chrome.runtime.getURL('src/sidepanel/index.html')
        });
    });
}
