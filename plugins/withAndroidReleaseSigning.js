const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_SIGNING_BLOCK = `        release {
            def ksPath = System.getenv("ANDROID_KEYSTORE_PATH")
            def ksPass = System.getenv("ANDROID_KEYSTORE_PASSWORD")
            def ksAlias = System.getenv("ANDROID_KEY_ALIAS")
            def ksKeyPass = System.getenv("ANDROID_KEY_PASSWORD")
            if (ksPath && ksPass && ksAlias && ksKeyPass) {
                storeFile file(ksPath)
                storePassword ksPass
                keyAlias ksAlias
                keyPassword ksKeyPass
            } else {
                storeFile signingConfigs.debug.storeFile
                storePassword signingConfigs.debug.storePassword
                keyAlias signingConfigs.debug.keyAlias
                keyPassword signingConfigs.debug.keyPassword
            }
        }`;

function injectReleaseSigning(buildGradle) {
  let updated = buildGradle;

  if (!updated.includes('def ksPath = System.getenv("ANDROID_KEYSTORE_PATH")')) {
    const signingConfigsDebugRegex =
      /(signingConfigs\s*\{[\s\S]*?debug\s*\{[\s\S]*?\}\s*)/;
    if (signingConfigsDebugRegex.test(updated)) {
      updated = updated.replace(
        signingConfigsDebugRegex,
        `$1\n${RELEASE_SIGNING_BLOCK}\n`
      );
    }
  }

  // Wire buildTypes.release.signingConfig to signingConfigs.release
  updated = updated.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?signingConfig\s+)signingConfigs\.debug/,
    '$1signingConfigs.release'
  );

  return updated;
}

module.exports = function withAndroidReleaseSigning(config) {
  return withAppBuildGradle(config, (modConfig) => {
    if (modConfig.modResults.language === 'groovy') {
      modConfig.modResults.contents = injectReleaseSigning(
        modConfig.modResults.contents
      );
    }
    return modConfig;
  });
};
