import eslint from '@eslint/js';
import boundaries from 'eslint-plugin-boundaries';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'coverage/**', 'node_modules/**', 'android/**', 'ios/**'] },
  eslint.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { boundaries, 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    settings: {
      'boundaries/elements': [
        { type: 'app', pattern: 'src/app/**' },
        { type: 'games', pattern: 'src/games/*/**' },
        { type: 'engine', pattern: 'src/engine/**' },
        { type: 'components', pattern: 'src/components/**' },
        { type: 'hooks', pattern: 'src/hooks/**' },
        { type: 'stores', pattern: 'src/stores/**' },
        { type: 'services', pattern: 'src/services/**' },
        { type: 'utils', pattern: 'src/utils/**' },
        { type: 'types', pattern: 'src/types/**' },
        { type: 'constants', pattern: 'src/constants/**' },
        { type: 'locales', pattern: 'src/locales/**' },
        { type: 'styles', pattern: 'src/styles/**' },
        { type: 'theme', pattern: 'src/theme/**' },
        { type: 'settingsTypes', pattern: 'src/types/settings.ts' }
      ]
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['error', { allowConstantExport: true }],
      'boundaries/element-types': ['error', { default: 'disallow', rules: [
        { from: ['app'], allow: ['app','games','engine','components','hooks','stores','services','utils','types','constants','locales','styles','theme'] },
        { from: ['games'], allow: ['engine','components','hooks','utils','types','constants','locales'] },
        { from: ['engine'], allow: ['engine','utils','types','constants','services','theme','settingsTypes'] },
        { from: ['components'], allow: ['components','hooks','utils','types','styles','constants'] },
        { from: ['hooks'], allow: ['engine','stores','utils','types','constants','theme','settingsTypes'] },
        { from: ['stores'], allow: ['engine','services','utils','types','constants','theme','settingsTypes'] },
        { from: ['services'], allow: ['utils','types','constants'] },
        { from: ['utils'], allow: ['utils','types','constants'] },
        { from: ['types'], allow: [] },
        { from: ['constants'], allow: [] },
        { from: ['locales'], allow: ['types','constants'] },
        { from: ['styles'], allow: ['constants'] },
        { from: ['theme'], allow: ['types'] }
      ]}],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }]
    }
  }
);
