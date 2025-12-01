console.log('Background script loaded');

// Open side panel on action click
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error: unknown) => console.error(error));
