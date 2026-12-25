declare const chrome: { sidePanel: { setPanelBehavior(behavior: { openPanelOnActionClick: boolean }): Promise<void> } };
void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
