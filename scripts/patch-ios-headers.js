/**
 * Ensures React Native 0.88+ prebuilt XCFramework modular-header compatibility
 * for react-native-purchases-ui (RNPaywalls pod) on iOS Release builds.
 */
const fs = require('fs');
const path = require('path');

const TARGET_FILES = [
  path.join(__dirname, '..', 'node_modules', 'react-native-purchases-ui', 'ios', 'PaywallViewWrapper.m'),
  path.join(__dirname, '..', 'node_modules', 'react-native-purchases-ui', 'ios', 'CustomerCenterViewWrapper.m'),
];

let patchedCount = 0;

for (const filePath of TARGET_FILES) {
  if (!fs.existsSync(filePath)) continue;
  const original = fs.readFileSync(filePath, 'utf8');
  const updated = original.replace(/#import\s+"UIView\+React\.h"/g, '#import <React/UIView+React.h>');
  if (updated !== original) {
    fs.writeFileSync(filePath, updated, 'utf8');
    patchedCount += 1;
    console.log(`[patch-ios-headers] Patched ${path.relative(process.cwd(), filePath)}`);
  }
}

if (patchedCount === 0) {
  console.log('[patch-ios-headers] All iOS React header imports already up to date.');
}
