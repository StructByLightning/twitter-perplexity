const path = require("path");
const CopyPlugin = require("copy-webpack-plugin");

module.exports = {
  mode: "production",
  devtool: false,
  entry: {
    offscreen: "./src/offscreen.js",
  },
  output: {
    path: path.resolve(__dirname, "dist"),
    filename: "[name].js",
    clean: true,
  },
  plugins: [
    new CopyPlugin({
      patterns: [
        {from: "src/manifest.json", to: "manifest.json"},
        {from: "src/content.js", to: "content.js"},
        {from: "src/background.js", to: "background.js"},
        {from: "src/offscreen.html", to: "offscreen.html"},
        {from: "src/popup.html", to: "popup.html"},
        {from: "src/popup.js", to: "popup.js"},
        {from: "src/styles.css", to: "styles.css"},
        {from: "icons", to: "icons"},
        //WASM files for ONNX runtime (needed because CSP blocks CDN fetches)
        {
          from: "node_modules/onnxruntime-web/dist/*.wasm",
          to: "[name][ext]",
        },
        {
          from: "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs",
          to: "ort-wasm-simd-threaded.mjs",
        },
        {
          from: "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.mjs",
          to: "ort-wasm-simd-threaded.jsep.mjs",
        },
      ],
    }),
  ],
  resolve: {
    extensions: [".js"],
  },
  //Needed for transformers.js
  experiments: {
    asyncWebAssembly: true,
  },
};
