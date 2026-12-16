import tseslint from 'typescript-eslint';

export default [
  tseslint.configs.base,
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-debugger': 'error',
      'no-dupe-else-if': 'error',
      'no-dupe-keys': 'error',
      'no-duplicate-case': 'error',
      'no-fallthrough': 'error',
      'no-unreachable': 'error',
      'no-unsafe-finally': 'error',
      'no-constant-binary-expression': 'error',
      'no-async-promise-executor': 'error',
      '@typescript-eslint/no-non-null-asserted-optional-chain': 'error',
    },
  },
];
