//Content script for Tweet Perplexity extension
//Adds perplexity score badges to tweets on Twitter/X

(function() {
  "use strict";
  
  const BADGE_CLASS = "perplexity-badge";
  const PROCESSED_ATTR = "data-perplexity-processed";
  
  let enabled = true;
  
  /**
   * Calculate a pseudo-perplexity score for text.
   * This uses heuristics based on:
   * - Vocabulary diversity (unique words / total words)
   * - Average word length variance
   * - Punctuation variety
   * - Character-level entropy estimation
   * 
   * Returns a score from 0-100 where:
   * - Low (0-40): Very predictable, formulaic text
   * - Medium (41-70): Normal variety
   * - High (71-100): Unusual, creative, or chaotic text
   */
  function calculatePerplexityScore(text) {
    if (!text || text.length < 10) {
      return null;
    }
    
    //Clean and normalize text
    const cleanText = text.toLowerCase().replace(/https?:\/\/\S+/g, "").trim();
    if (cleanText.length < 10) {
      return null;
    }
    
    //Tokenize into words
    const words = cleanText.match(/\b[a-z]+\b/g) || [];
    if (words.length < 3) {
      return null;
    }
    
    //1. Vocabulary diversity (0-25 points)
    const uniqueWords = new Set(words);
    const vocabDiversity = uniqueWords.size / words.length;
    const vocabScore = Math.min(25, vocabDiversity * 35);
    
    //2. Word length variance (0-25 points)
    const wordLengths = words.map(w => w.length);
    const avgLength = wordLengths.reduce((a, b) => a + b, 0) / wordLengths.length;
    const lengthVariance = wordLengths.reduce((sum, len) => {
      return sum + Math.pow(len - avgLength, 2);
    }, 0) / wordLengths.length;
    const lengthScore = Math.min(25, Math.sqrt(lengthVariance) * 8);
    
    //3. Character entropy estimation (0-30 points)
    const charFreq = {};
    for (const char of cleanText) {
      charFreq[char] = (charFreq[char] || 0) + 1;
    }
    let entropy = 0;
    const totalChars = cleanText.length;
    for (const char in charFreq) {
      const p = charFreq[char] / totalChars;
      entropy -= p * Math.log2(p);
    }
    //Normalize entropy (typical range 3-5 for English)
    const entropyScore = Math.min(30, (entropy - 2) * 12);
    
    //4. Uncommon patterns bonus (0-20 points)
    let patternScore = 0;
    //Numbers mixed with text
    if (/\d/.test(cleanText)) patternScore += 4;
    //Multiple punctuation types
    const punctuation = cleanText.match(/[^\w\s]/g) || [];
    const uniquePunct = new Set(punctuation);
    patternScore += Math.min(8, uniquePunct.size * 2);
    //Longer words (>8 chars)
    const longWords = words.filter(w => w.length > 8);
    patternScore += Math.min(8, longWords.length * 2);
    
    //Combine scores
    const totalScore = vocabScore + lengthScore + entropyScore + patternScore;
    
    //Clamp to 0-100
    return Math.max(0, Math.min(100, Math.round(totalScore)));
  }
  
  /**
   * Get badge color class based on score
   */
  function getScoreClass(score) {
    if (score <= 40) return "perplexity-low";
    if (score <= 70) return "perplexity-medium";
    return "perplexity-high";
  }
  
  /**
   * Create a badge element for a given score
   */
  function createBadge(score) {
    const badge = document.createElement("span");
    badge.className = `${BADGE_CLASS} ${getScoreClass(score)}`;
    badge.textContent = score;
    badge.title = `Perplexity Score: ${score}/100`;
    return badge;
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
   * Process a single tweet element
   */
  function processTweet(tweetElement) {
    //Skip if already processed
    if (tweetElement.hasAttribute(PROCESSED_ATTR)) {
      return;
    }
    
    const text = getTweetText(tweetElement);
    const score = calculatePerplexityScore(text);
    
    //Mark as processed regardless of whether we add a badge
    tweetElement.setAttribute(PROCESSED_ATTR, "true");
    
    if (score === null) {
      return;
    }
    
    const actionsBar = getActionsBar(tweetElement);
    if (!actionsBar) {
      return;
    }
    
    //Create and insert badge
    const badge = createBadge(score);
    
    //Create a wrapper to match Twitter's action button styling
    const wrapper = document.createElement("div");
    wrapper.className = "perplexity-wrapper";
    wrapper.appendChild(badge);
    
    actionsBar.appendChild(wrapper);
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
    
    //Listen for toggle messages from popup
    chrome.runtime.onMessage.addListener((message) => {
      if (message.type === "TOGGLE_ENABLED") {
        enabled = message.enabled;
        if (enabled) {
          processAllTweets();
        } else {
          removeBadges();
        }
      }
    });
    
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
