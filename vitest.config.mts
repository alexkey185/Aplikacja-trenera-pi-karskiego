import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    // Ten sam alias co w tsconfig.json, żeby testy importowały moduły
    // dokładnie tak, jak robi to aplikacja.
    alias: {
      '@': fileURLToPath(new URL('./', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['lib/**/*.test.ts', 'app/**/*.test.ts'],
    exclude: ['node_modules', 'e2e', '.next'],
    reporters: 'default',
  },
});
