const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');
const projectAnchor = path.join(projectRoot, 'package.json');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];

const SINGLETON_REACT_PACKAGES = [
  'react',
  'react-dom',
  'react-native-web',
  '@react-three/fiber',
  '@react-three/drei',
  'three',
];
const defaultResolveRequest = config.resolver.resolveRequest;

// Pin React 18 packages to apps/mobile/node_modules so hoisted root React 19
// (needed by Next.js in apps/admin-web) never leaks into Metro bundles.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const isReactSingleton = SINGLETON_REACT_PACKAGES.some(
    (pkg) => moduleName === pkg || moduleName.startsWith(`${pkg}/`),
  );
  const nextContext = isReactSingleton
    ? { ...context, originModulePath: projectAnchor }
    : context;

  if (defaultResolveRequest) {
    return defaultResolveRequest(nextContext, moduleName, platform);
  }
  return context.resolveRequest(nextContext, moduleName, platform);
};

module.exports = config;
