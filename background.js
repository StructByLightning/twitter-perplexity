//Background service worker for Tweet Perplexity extension

//Set default enabled state on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.set({enabled: true});
});
