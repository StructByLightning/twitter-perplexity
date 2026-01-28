//Popup script for Tweet Perplexity extension

document.addEventListener("DOMContentLoaded", async () => {
  const toggle = document.getElementById("enableToggle");
  
  //Load saved state
  const result = await chrome.storage.sync.get(["enabled"]);
  toggle.checked = result.enabled !== false; //Default to true
  
  //Save state on change and notify content script
  toggle.addEventListener("change", async () => {
    await chrome.storage.sync.set({enabled: toggle.checked});
    
    //Notify active tab
    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    if (tab?.id) {
      chrome.tabs.sendMessage(tab.id, {
        type: "TOGGLE_ENABLED",
        enabled: toggle.checked
      }).catch(() => {
        //Tab might not have content script loaded
      });
    }
  });
});
