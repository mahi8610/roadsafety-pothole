import type { Config } from 'tailwindcss';

// Unified Google Maps Light theme tokens for RoadSafe Authority Portal.
const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          bg: '#F8FAFC',
          card: '#FFFFFF',
          sidebar: '#FFFFFF',
          text: '#1E293B',
          muted: '#5F6368',
          primary: '#1A73E8',
        },
        status: {
          pending: '#F59E0B',
          likely: '#F97316',
          danger: '#EF4444',
          safe: '#22C55E',
        },
      },
      borderRadius: {
        card: '16px',
      },
    },
  },
  plugins: [],
};

export default config;
