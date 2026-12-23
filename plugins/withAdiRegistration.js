// Config plugin: writes the Android Developer Verification ownership snippet
// into android/app/src/main/assets/adi-registration.properties during prebuild,
// so an EAS-built release APK (signed with our keystore) can prove ownership of
// the `com.speedcoaching.app` package in Play Console.
//
// This file is ONLY needed for the one-time package-name registration APK.
// Once Google has verified ownership, this plugin can be removed from app.json.
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

// The identifier Play Console showed under "How to sign an APK" — unique to the
// developer account, pasted verbatim as the file's contents.
const ADI_SNIPPET = 'C2MJX35EUIOBYAAAAAAAAAAAAA';

module.exports = function withAdiRegistration(config) {
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const assetsDir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'assets'
      );
      fs.mkdirSync(assetsDir, { recursive: true });
      fs.writeFileSync(
        path.join(assetsDir, 'adi-registration.properties'),
        `${ADI_SNIPPET}\n`
      );
      return cfg;
    },
  ]);
};
