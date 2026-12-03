// eslint.config.mjs
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "out/**",
      "next-env.d.ts",
      "public/sw.js",
    ],
  },
  {
    rules: {
      // Reguła React 19 zbyt agresywna dla standardowego wzorca
      // setMounted(true) w useEffect — poprawne dla hydratacji SSR.
      "react-hooks/set-state-in-effect": "warn",
      // any do naprawy inkrementalnie — nie blokuje builda,
      // ale widoczne w `npm run lint` jako ostrzeżenia.
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
];

export default config;