const nx = require('@nx/eslint-plugin');

// Architectural rules live here; style rules are deliberately few and prettier owns formatting.
// eslint-config-airbnb* targets legacy eslintrc and does not run on ESLint 9 flat config,
// so the Airbnb rules that catch real defects are carried over by hand (see ADR 0001).
const airbnbDerived = {
  eqeqeq: ['error', 'always', { null: 'ignore' }],
  'no-param-reassign': ['error', { props: true }],
  'no-nested-ternary': 'error',
  'no-else-return': 'error',
  'no-lonely-if': 'error',
  'no-unneeded-ternary': 'error',
  'prefer-template': 'error',
  'prefer-const': 'error',
  'object-shorthand': 'error',
  'no-console': 'error',
  'no-throw-literal': 'error',
};

const typeScriptStrict = {
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
  '@typescript-eslint/no-non-null-assertion': 'error',
  '@typescript-eslint/no-shadow': 'error',
  '@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'no-public' }],
  '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
};

// Dependency direction inside an app: presentation -> application -> domain,
// infrastructure -> application. Wiring happens in the composition root (*.routes.ts, *.module.ts).
const layer = (dir, forbidden) => ({
  files: [`apps/*/src/**/${dir}/**/*.ts`],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: forbidden.map((other) => ({
          group: [`**/${other}`, `**/${other}/**`],
          message: `${dir} must not depend on ${other} (see ADR 0001).`,
        })),
      },
    ],
  },
});

// Nx ships some typescript-eslint blocks without a `files` filter, which makes TS-only rules
// run against Angular templates (virtual .html files) and crash.
const tsFiles = ['**/*.ts', '**/*.tsx', '**/*.cts', '**/*.mts'];
const isTypeScriptRuleBlock = (config) =>
  config.rules &&
  (config.name?.startsWith('typescript-eslint/') ||
    Object.keys(config.rules).some((rule) => rule.startsWith('@typescript-eslint/')));
const scopeToTypeScript = (configs) =>
  configs.map((config) =>
    !config.files && isTypeScriptRuleBlock(config) ? { ...config, files: tsFiles } : config,
  );

module.exports = [
  ...nx.configs['flat/base'],
  ...scopeToTypeScript(nx.configs['flat/typescript']),
  ...scopeToTypeScript(nx.configs['flat/javascript']),
  {
    ignores: [
      '**/dist',
      '**/coverage',
      '**/storybook-static',
      '**/generated',
      '**/android/**',
      '**/ios/**',
    ],
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: ['^.*/eslint(\\.base)?\\.config\\.[cm]?js$'],
          depConstraints: [
            {
              sourceTag: 'type:app',
              onlyDependOnLibsWithTags: [
                'type:ui',
                'type:native',
                'type:domain',
                'type:data-access',
                'type:util',
              ],
            },
            { sourceTag: 'type:ui', onlyDependOnLibsWithTags: ['type:ui', 'type:util'] },
            {
              sourceTag: 'type:data-access',
              onlyDependOnLibsWithTags: ['type:domain', 'type:util'],
            },
            { sourceTag: 'type:domain', onlyDependOnLibsWithTags: ['type:domain', 'type:util'] },
            { sourceTag: 'type:native', onlyDependOnLibsWithTags: ['type:util'] },
            { sourceTag: 'type:util', onlyDependOnLibsWithTags: ['type:util'] },
            { sourceTag: 'scope:api', onlyDependOnLibsWithTags: ['scope:shared'] },
            {
              sourceTag: 'scope:mobile',
              onlyDependOnLibsWithTags: ['scope:mobile', 'scope:shared'],
            },
            { sourceTag: 'scope:shared', onlyDependOnLibsWithTags: ['scope:shared'] },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: { ...airbnbDerived, ...typeScriptStrict },
  },
  layer('domain', ['application', 'infrastructure', 'presentation']),
  layer('application', ['infrastructure', 'presentation']),
  layer('infrastructure', ['presentation']),
  layer('presentation', ['infrastructure']),
  {
    files: ['**/*.spec.ts', '**/*.stories.ts'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off', 'no-console': 'off' },
  },
];
