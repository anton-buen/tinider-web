/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        tinider: {
          cream: '#FFF8E9',
          yellow: '#FFD84D',
          green: '#D6EBCB',
          mint: '#A9F3D0',
          pink: '#F3CACA',
          brown: '#382F27',
          muted: '#796D61',
          red: '#E74F44',
          white: '#FFFFFF',
        },
      },
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          '"Noto Sans"',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
