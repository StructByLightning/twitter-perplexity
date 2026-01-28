//Offscreen document - runs transformers.js model directly
//Must configure ONNX runtime BEFORE importing transformers.js
//Using dynamic imports to control execution order

let tokenizer = null;
let model = null;
let loadingPromise = null;

function sendStatus(status) {
  chrome.runtime.sendMessage({type: "MODEL_STATUS", status});
}

async function loadModel() {
  if (model && tokenizer) return;
  if (loadingPromise) return loadingPromise;

  sendStatus("loading");

  loadingPromise = (async () => {
    try {
      //Import transformers.js and configure BEFORE loading any models
      const {AutoTokenizer, AutoModelForCausalLM, env} = await import("@huggingface/transformers");
      
      //Point WASM to local bundled files (CSP blocks CDN fetches)
      const extensionUrl = chrome.runtime.getURL("");
      env.backends.onnx.wasm.wasmPaths = extensionUrl;
      
      //Disable threading to avoid worker CSP issues
      env.backends.onnx.wasm.numThreads = 1;
      env.backends.onnx.wasm.proxy = false;
      
      //Configure model loading
      env.allowLocalModels = false;
      env.allowRemoteModels = true;
      env.useBrowserCache = true;
      
      const modelId = "HuggingFaceTB/SmolLM2-135M-Instruct";

      console.log("[Offscreen] Loading tokenizer...");
      tokenizer = await AutoTokenizer.from_pretrained(modelId);

      console.log("[Offscreen] Loading model...");
      model = await AutoModelForCausalLM.from_pretrained(modelId, {
        dtype: "q4",
      });

      console.log("[Offscreen] Model ready!");
      sendStatus("ready");
    } catch (error) {
      console.error("[Offscreen] Failed to load model:", error);
      sendStatus("error");
      throw error;
    }
  })();

  return loadingPromise;
}

async function calculatePerplexity(text) {
  const inputs = await tokenizer(text, {return_tensors: "pt"});
  const inputIds = inputs.input_ids;
  const numTokens = inputIds.dims[1];

  if (numTokens < 2) {
    return {score: null, error: "Text too short"};
  }

  const outputs = await model(inputs);
  const logits = outputs.logits;

  let totalLoss = 0;
  const logitsData = logits.data;
  const vocabSize = logits.dims[2];

  for (let i = 0; i < numTokens - 1; i++) {
    const offset = i * vocabSize;
    const positionLogits = logitsData.slice(offset, offset + vocabSize);

    const maxLogit = Math.max(...positionLogits);
    const expLogits = positionLogits.map((l) => Math.exp(l - maxLogit));
    const sumExp = expLogits.reduce((a, b) => a + b, 0);

    const nextTokenId = Number(inputIds.data[i + 1]);
    const logProb = Math.log(expLogits[nextTokenId] / sumExp);
    totalLoss -= logProb;
  }

  const avgLoss = totalLoss / (numTokens - 1);
  const rawPerplexity = Math.exp(avgLoss);

  const logPerp = Math.log(rawPerplexity);
  const score = Math.max(0, Math.min(100, Math.round((logPerp - 1.5) * 20)));

  return {score, rawPerplexity};
}

//Listen for messages from service worker
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.target !== "offscreen") return;

  if (message.type === "CALCULATE") {
    (async () => {
      try {
        await loadModel();
        const result = await calculatePerplexity(message.text);
        sendResponse({success: true, tweetId: message.tweetId, ...result});
      } catch (error) {
        sendResponse({success: false, tweetId: message.tweetId, error: error.message});
      }
    })();
    return true;
  }

  if (message.type === "PRELOAD") {
    (async () => {
      try {
        await loadModel();
        sendResponse({success: true});
      } catch (error) {
        sendResponse({success: false, error: error.message});
      }
    })();
    return true;
  }
});

console.log("[Offscreen] Ready to receive messages");
