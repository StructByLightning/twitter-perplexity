//Content script for Tweet Perplexity extension
//Adds perplexity score badges to tweets on Twitter/X

(function() {
  "use strict";
  
  const BADGE_CLASS = "perplexity-badge";
  const PROCESSED_ATTR = "data-perplexity-processed";
  
  let enabled = true;
  let modelStatus = "idle"; //idle, loading, ready, error
  
  //Cache of calculated scores by tweet ID
  const scoreCache = new Map();
  
  //Queue of pending calculations
  const pendingCalculations = new Map();
  
  /**
   * Get badge color class based on score
   */
  function getScoreClass(score) {
    if (score <= 40) return "perplexity-low";
    if (score <= 70) return "perplexity-medium";
    return "perplexity-high";
  }
  
  /**
   * Create a badge element (loading state or with score)
   */
  function createBadge(score = null) {
    const badge = document.createElement("span");
    
    if (score === null) {
      //Loading state
      badge.className = `${BADGE_CLASS} perplexity-loading`;
      badge.textContent = "···";
      badge.title = "Calculating perplexity...";
    } else {
      badge.className = `${BADGE_CLASS} ${getScoreClass(score)}`;
      badge.textContent = score;
      badge.title = `Perplexity Score: ${score}/100`;
    }
    
    return badge;
  }
  
  /**
   * Update a badge with a calculated score
   */
  function updateBadge(tweetElement, score) {
    const badge = tweetElement.querySelector(`.${BADGE_CLASS}`);
    if (!badge) return;
    
    if (score === null) {
      //Error or couldn't calculate - remove badge
      badge.closest(".perplexity-wrapper")?.remove();
      return;
    }
    
    badge.className = `${BADGE_CLASS} ${getScoreClass(score)}`;
    badge.textContent = score;
    badge.title = `Perplexity Score: ${score}/100`;
  }
  
  /**
   * Request perplexity calculation from background/offscreen
   */
  function requestPerplexityScore(tweetId, text) {
    if (scoreCache.has(tweetId)) {
      return Promise.resolve(scoreCache.get(tweetId));
    }
    
    if (pendingCalculations.has(tweetId)) {
      return pendingCalculations.get(tweetId);
    }
    
    const promise = new Promise((resolve) => {
      chrome.runtime.sendMessage({
        type: "CALCULATE_PERPLEXITY",
        tweetId,
        text,
      }, (response) => {
        pendingCalculations.delete(tweetId);
        if (response?.success && response.score !== null) {
          scoreCache.set(tweetId, response.score);
          resolve(response.score);
        } else {
          resolve(null);
        }
      });
    });
    
    pendingCalculations.set(tweetId, promise);
    return promise;
  }
  
  /**
   * Find the text content of a tweet element
   */
  function getTweetText(tweetElement) {
    //Twitter uses data-testid="tweetText" for tweet content
    const textElement = tweetElement.querySelector('[data-testid="tweetText"]');
    return textElement?.textContent || "";
  }
  
  /**
   * Find the actions bar of a tweet (where like/retweet/reply buttons are)
   */
  function getActionsBar(tweetElement) {
    //Look for the group containing engagement buttons
    return tweetElement.querySelector('[role="group"]');
  }
  
  /**
   * Generate a unique ID for a tweet element
   */
  function getTweetId(tweetElement) {
    //Try to get the tweet's actual ID from the URL in the timestamp link
    const timeLink = tweetElement.querySelector('a[href*="/status/"] time')?.parentElement;
    if (timeLink) {
      const match = timeLink.href.match(/\/status\/(\d+)/);
      if (match) return match[1];
    }
    
    //Fallback: hash the text content
    const text = getTweetText(tweetElement);
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      const char = text.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return `hash-${hash}`;
  }
  
  /**
   * Process a single tweet element
   */
  function processTweet(tweetElement) {
    //Skip if already processed
    if (tweetElement.hasAttribute(PROCESSED_ATTR)) {
      return;
    }
    
    const text = getTweetText(tweetElement);
    
    //Skip if text is too short
    if (!text || text.length < 10) {
      tweetElement.setAttribute(PROCESSED_ATTR, "true");
      return;
    }
    
    const actionsBar = getActionsBar(tweetElement);
    if (!actionsBar) {
      return;
    }
    
    //Mark as processed
    tweetElement.setAttribute(PROCESSED_ATTR, "true");
    
    const tweetId = getTweetId(tweetElement);
    
    //Check cache first
    if (scoreCache.has(tweetId)) {
      const score = scoreCache.get(tweetId);
      const badge = createBadge(score);
      const wrapper = document.createElement("div");
      wrapper.className = "perplexity-wrapper";
      wrapper.setAttribute("data-tweet-id", tweetId);
      wrapper.appendChild(badge);
      actionsBar.appendChild(wrapper);
      return;
    }
    
    //Create loading badge
    const badge = createBadge(null);
    const wrapper = document.createElement("div");
    wrapper.className = "perplexity-wrapper";
    wrapper.setAttribute("data-tweet-id", tweetId);
    wrapper.appendChild(badge);
    actionsBar.appendChild(wrapper);
    
    //Request calculation
    requestPerplexityScore(tweetId, text).then((score) => {
      updateBadge(tweetElement, score);
    });
  }
  
  /**
   * Remove all badges from the page
   */
  function removeBadges() {
    document.querySelectorAll(`.${BADGE_CLASS}`).forEach(badge => {
      badge.closest(".perplexity-wrapper")?.remove();
    });
    document.querySelectorAll(`[${PROCESSED_ATTR}]`).forEach(el => {
      el.removeAttribute(PROCESSED_ATTR);
    });
  }
  
  /**
   * Process all tweets currently in the DOM
   */
  function processAllTweets() {
    if (!enabled) return;
    
    //Twitter uses article elements for tweets
    const tweets = document.querySelectorAll('article[data-testid="tweet"]');
    tweets.forEach(processTweet);
  }
  
  /**
   * Set up a MutationObserver to catch dynamically loaded tweets
   */
  function setupObserver() {
    const observer = new MutationObserver((mutations) => {
      if (!enabled) return;
      
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) {
            continue;
          }
          
          //Check if the added node is a tweet
          if (node.matches?.('article[data-testid="tweet"]')) {
            processTweet(node);
          }
          
          //Check for tweets within the added node
          const tweets = node.querySelectorAll?.('article[data-testid="tweet"]') || [];
          tweets.forEach(processTweet);
        }
      }
    });
    
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
    
    return observer;
  }
  
  /**
   * Initialize the extension
   */
  async function init() {
    //Load enabled state
    try {
      const result = await chrome.storage.sync.get(["enabled"]);
      enabled = result.enabled !== false;
    } catch (e) {
      //Storage API might not be available in some contexts
      enabled = true;
    }
    
    //Listen for messages from popup and background
    chrome.runtime.onMessage.addListener((message) => {
      if (message.type === "TOGGLE_ENABLED") {
        enabled = message.enabled;
        if (enabled) {
          processAllTweets();
        } else {
          removeBadges();
        }
      }
      
      if (message.type === "MODEL_STATUS") {
        modelStatus = message.status;
        console.log("[Perplexity] Model status:", modelStatus);
      }
      
      if (message.type === "PERPLEXITY_RESULT") {
        //Update the badge for this tweet
        const {tweetId, score} = message;
        if (tweetId && score !== undefined) {
          scoreCache.set(tweetId, score);
          const wrapper = document.querySelector(`.perplexity-wrapper[data-tweet-id="${tweetId}"]`);
          if (wrapper) {
            const badge = wrapper.querySelector(`.${BADGE_CLASS}`);
            if (badge) {
              if (score === null) {
                wrapper.remove();
              } else {
                badge.className = `${BADGE_CLASS} ${getScoreClass(score)}`;
                badge.textContent = score;
                badge.title = `Perplexity Score: ${score}/100`;
              }
            }
          }
        }
      }
    });
    
    //Preload the model in background
    chrome.runtime.sendMessage({type: "PRELOAD_MODEL"});
    
    //Process existing tweets
    processAllTweets();
    
    //Watch for new tweets
    setupObserver();
  }
  
  //Start when DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
