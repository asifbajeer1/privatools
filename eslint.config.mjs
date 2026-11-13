import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypeScript from 'eslint-config-next/typescript';

const config = [
  ...nextCoreWebVitals,
  ...nextTypeScript,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    ignores: [
      '.next/**',
      '.netlify/**',
      '.phase-3c-1-2-poc/**',
      'out/**',
      'build/**',
      'coverage/**',
      'test-results/**',
      'handoff/**',
      'node_modules/**',
      'next-env.d.ts',
    ],
  },
];

export default config;
