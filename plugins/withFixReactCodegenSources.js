const {
  createRunOncePlugin,
  withDangerousMod,
} = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARKER = '# [fix-react-codegen-sources]';

/**
 * Ensures ReactCodegen compiles every component/*.cpp even when basenames collide
 * (rnscreens vs safeareacontext). Survives `expo prebuild`.
 */
function withFixReactCodegenSources(config) {
  return withDangerousMod(config, [
    'ios',
    async (cfg) => {
      const podfilePath = path.join(cfg.modRequest.platformProjectRoot, 'Podfile');
      let contents = fs.readFileSync(podfilePath, 'utf8');
      if (contents.includes(MARKER)) {
        return cfg;
      }

      const hook = `
  ${MARKER}
  require File.join(__dir__, '..', 'scripts', 'fix-react-codegen-sources.rb')
  fix_react_codegen_sources!(installer)
`;

      if (/post_install do \|installer\|/.test(contents)) {
        contents = contents.replace(
          /post_install do \|installer\|/,
          (match) => `${match}${hook}`,
        );
      } else {
        contents += `
post_install do |installer|
${hook}
end
`;
      }

      // Drop broken EMWDAT install! line if present (undefined installation_method).
      contents = contents.replace(
        /^install! 'cocoapods', installation_method\.last\.merge\(:deterministic_uuids => true\)\n/m,
        "install! 'cocoapods', :deterministic_uuids => true\n",
      );

      fs.writeFileSync(podfilePath, contents);
      return cfg;
    },
  ]);
}

module.exports = createRunOncePlugin(
  withFixReactCodegenSources,
  'withFixReactCodegenSources',
  '1.0.0',
);
