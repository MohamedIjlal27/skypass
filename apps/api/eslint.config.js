const baseConfig = require('../../eslint.config.js');

module.exports = [
  ...baseConfig,
  {
    // Nest resolves constructor dependencies from emitted decorator metadata, which needs real imports.
    files: ['**/*.ts'],
    rules: { '@typescript-eslint/consistent-type-imports': 'off' },
  },
];
