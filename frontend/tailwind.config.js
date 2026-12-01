/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f5f2ff', 100: '#eee9ff', 200: '#ddd3ff', 300: '#bfaaff',
          400: '#9f8cff', 500: '#7c5cff', 600: '#6842e8', 700: '#5630c7',
          800: '#45289e', 900: '#382477', 950: '#211443',
        },
        ink: '#17151d', night: '#050505', canvas: '#f5f3f9',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        card: '0 8px 32px rgb(23 21 29 / 0.05)',
        brand: '0 12px 30px rgb(124 92 255 / 0.22)',
      },
    },
  },
  plugins: [],
}
