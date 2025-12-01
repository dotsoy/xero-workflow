console.log('Background script loaded');

// Enable side panel on all tabs
chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error: unknown) => console.error('Error setting panel behavior:', error));

// Optional: Open side panel when extension icon is clicked
chrome.action.onClicked.addListener((tab) => {
    if (tab.id) {
        chrome.sidePanel.open({ tabId: tab.id })
            .catch((error: unknown) => console.error('Error opening side panel:', error));
    }
});
