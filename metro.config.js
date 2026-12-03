// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// expo-sqlite-এর ওয়েব সংস্করণ wa-sqlite (WebAssembly) ব্যবহার করে
config.resolver.assetExts.push('wasm');

// ওয়েবে SharedArrayBuffer-এর জন্য ক্রস-অরিজিন আইসোলেশন হেডার (ডেভ সার্ভার)
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;
