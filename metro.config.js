// Learn more https://docs.expo.io/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');
const resolveFrom = require('resolve-from');

const config = getDefaultConfig(__dirname);

// react-native-webrtc needs event-target-shim v6, React Native needs v5.
// Resolve the shim relative to react-native-webrtc for its own imports only
// (required on Expo SDK 50+, per @config-plugins/react-native-webrtc README).
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (
    moduleName.startsWith('event-target-shim') &&
    context.originModulePath.includes('react-native-webrtc')
  ) {
    return {
      filePath: resolveFrom(context.originModulePath, moduleName),
      type: 'sourceFile',
    };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
