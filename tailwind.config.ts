import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      screens: {
        // A phone held sideways, or any window that is wide but short. The
        // tutorial puts its example beside its text there (Tutorial.tsx).
        flat: { raw: '(orientation: landscape) and (max-height: 30rem)' },
      },
      colors: {
        ink: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
          950: '#020617',
        },
        accent: {
          DEFAULT: '#2563eb',
          hover: '#1d4ed8',
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        nav: '0 -2px 12px rgba(15, 23, 42, 0.08)',
      },
      safelist: ['safe-bottom'],
    },
  },
  plugins: [],
} satisfies Config;
