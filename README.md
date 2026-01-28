# Tweet Perplexity Score

A Chrome extension that adds perplexity score badges to tweets on Twitter/X.

## What is Perplexity Score?

The perplexity score (0-100) measures how "surprising" or varied the text is:

- **🟢 Low (0-40)**: Predictable, formulaic text - common phrases, repetitive patterns
- **🟡 Medium (41-70)**: Normal variety - typical human writing
- **🔴 High (71-100)**: Unusual, creative, or chaotic text - unique vocabulary, unexpected patterns

## Installation

1. **Generate icons** (required for first install):
   - Open `generate-icons.html` in your browser
   - Click "Download All Icons"
   - Move the downloaded PNGs to the `icons/` folder

2. **Load the extension**:
   - Go to `chrome://extensions`
   - Enable "Developer mode" (toggle in top right)
   - Click "Load unpacked"
   - Select this folder

3. **Use it**:
   - Navigate to twitter.com or x.com
   - Perplexity badges will appear next to the engagement buttons on each tweet

## How It Works

The extension calculates a pseudo-perplexity score based on:

- **Vocabulary diversity**: Ratio of unique words to total words
- **Word length variance**: How much word lengths vary
- **Character entropy**: Information density of the text
- **Pattern analysis**: Presence of numbers, punctuation variety, unusual word lengths

This is a heuristic approximation. For true perplexity measurement, you'd need a language model API (like GPT or a dedicated perplexity service).

## Files

```
├── manifest.json       # Extension configuration
├── content.js          # Main script that runs on Twitter pages
├── styles.css          # Badge styling
├── popup.html/js       # Extension popup UI
├── background.js       # Service worker
├── generate-icons.html # Tool to create required icons
└── icons/              # Extension icons (PNG files)
```

## Customization

To use a real perplexity API instead of the heuristic calculation, modify the `calculatePerplexityScore()` function in `content.js`.
