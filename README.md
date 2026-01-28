# Tweet Perplexity Score

A Chrome extension that adds **real** perplexity score badges to tweets on Twitter/X, using a local LLM (SmolLM2-135M) via transformers.js.

## What is Perplexity Score?

The perplexity score (0-100) measures how "surprising" or unpredictable the text is to a language model:

- **� Low (0-40)**: Suspiciously predictable - potential bot/AI-generated content
- **🟡 Medium (41-70)**: Normal variety - typical human writing
- **🟢 High (71-100)**: Creative/unusual text - likely human, could also be nonsense

## Installation

1. Go to `chrome://extensions`
2. Enable **Developer mode** (toggle in top right)
3. Click **Load unpacked**
4. Select this folder

## Usage

1. Navigate to twitter.com or x.com
2. **First time**: The model downloads (~135MB, cached after)
3. Badges show "···" while calculating, then fill in with scores
4. Scores are cached per tweet

## How It Works

Uses [transformers.js](https://huggingface.co/docs/transformers.js) to run **SmolLM2-135M** directly in the browser via an offscreen document. For each tweet:

1. Tokenize the text
2. Run the model to get predicted probabilities for each token
3. Calculate cross-entropy (how wrong the model was)
4. Perplexity = exp(average cross-entropy)
5. Normalize to 0-100 scale

## Files

```
├── manifest.json    # Extension configuration
├── content.js       # Finds tweets, shows badges
├── background.js    # Service worker, manages offscreen doc
├── offscreen.js     # Loads model, calculates perplexity
├── styles.css       # Badge styling
├── popup.html/js    # Toggle UI
└── icons/           # Extension icons (Phosphor chart-bar)
```

## Performance

- **Model download**: ~135MB (one-time, cached by browser)
- **Per tweet**: ~100-300ms (WebGPU) or ~300-800ms (WASM fallback)
- Results are cached by tweet ID
