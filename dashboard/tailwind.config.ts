import type { Config } from 'tailwindcss';

// Obsidian Violet Glassmorphic theme tokens for RoadSafe Authority Portal.
const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          bg: '#0B0814',
          card: '#140F23',
          sidebar: '#0E0A18',
          surface: '#1C1530',
          text: '#F8FAFC',
          muted: '#A19CB8',
          primary: '#A855F7',
          glow: '#7C3AED',
        },
        status: {
          pending: '#F59E0B',
          likely: '#F97316',
          danger: '#F43F5E',
          safe: '#10B981',
        },
      },
      borderRadius: {
        card: '20px',
      },
    },
  },
  plugins: [],
};

export default config;
