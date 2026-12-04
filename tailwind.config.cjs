/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'sans-serif',
        ],
      },
      colors: {
        navy: {
          DEFAULT: '#0F1E36',
          light: '#1A2D4D',
          dark: '#0A1527',
        },
        cobalt: {
          DEFAULT: '#2563EB',
          hover: '#1D4ED8',
          soft: '#EFF6FF',
        },
        'warm-white': '#FAF9F6',
        limebrand: {
          DEFAULT: '#D9F27A',
          soft: '#ECFCCB',
        },
      },
    },
  },
  plugins: [],
};
