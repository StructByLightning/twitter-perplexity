//Background service worker for Tweet Perplexity extension

let creatingOffscreen = null;

/**
 * Ensure the offscreen document exists for model inference
 */
async function ensureOffscreenDocument() {
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
  });
  
  if (existingContexts.length > 0) {
    return;
  }
  
  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }
  
  creatingOffscreen = chrome.offscreen.createDocument({
    url: "offscreen.html",
    reasons: ["DOM_PARSER"], //Using DOM_PARSER as it allows longer-running tasks
    justification: "Run ML model for perplexity calculation",
  });
  
  await creatingOffscreen;
  creatingOffscreen = null;
}

//Set default enabled state on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.set({enabled: true});
});

//Handle messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "CALCULATE_PERPLEXITY") {
    (async () => {
      try {
        await ensureOffscreenDocument();
        
        //Forward to offscreen document
        const response = await chrome.runtime.sendMessage({
          target: "offscreen",
          type: "CALCULATE",
          text: message.text,
          tweetId: message.tweetId,
        });
        
        //Send result back to the specific tab
        if (sender.tab?.id) {
          chrome.tabs.sendMessage(sender.tab.id, {
            type: "PERPLEXITY_RESULT",
            ...response,
          });
        }
        
        sendResponse(response);
      } catch (error) {
        sendResponse({success: false, error: error.message});
      }
    })();
    return true;
  }
  
  if (message.type === "PRELOAD_MODEL") {
    (async () => {
      try {
        await ensureOffscreenDocument();
        const response = await chrome.runtime.sendMessage({
          target: "offscreen",
          type: "PRELOAD",
        });
        sendResponse(response);
      } catch (error) {
        sendResponse({success: false, error: error.message});
      }
    })();
    return true;
  }
  
  //Forward model status to content script
  if (message.type === "MODEL_STATUS" && sender.tab === undefined) {
    //Broadcast to all Twitter tabs
    chrome.tabs.query({url: ["*://twitter.com/*", "*://x.com/*"]}, (tabs) => {
      for (const tab of tabs) {
        chrome.tabs.sendMessage(tab.id, message).catch(() => {});
      }
    });
  }
});
