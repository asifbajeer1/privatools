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
      '.open-next/**',
      '.wrangler/**',
      '.netlify/**',
      'cloudflare-env.d.ts',
      'out/**',
      'build/**',
      'coverage/**',
      'test-results/**',
      'node_modules/**',
      'next-env.d.ts',
    ],
  },
];

export default config;
