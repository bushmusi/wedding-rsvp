/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Brand: deep emerald + champagne on ivory
        gold: '#1F4D3F', // primary accent (emerald); name kept so existing classes keep working
        goldLight: '#D8BC86', // champagne highlight
        champagne: '#C9A46A',
        emerald: { 50: '#EEF4F1', 100: '#D6E5DE', 700: '#1F4D3F', 800: '#183E33', 900: '#10261F' },
        ivory: '#FBF8F3',
        blush: '#F3E7E1',
        royal: '#10261F',
        ink: '#23302B',
        parchment: '#FFFFFF',
        sage: '#6E8B7A',
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', '"Noto Sans Ethiopic"', 'serif'],
        body: ['"EB Garamond"', '"Noto Sans Ethiopic"', 'serif'],
        sans: ['ui-sans-serif', 'system-ui', '"Segoe UI"', 'Roboto', '"Helvetica Neue"', 'Arial', '"Noto Sans Ethiopic"', '"Nyala"', 'sans-serif'],
        script: ['Parisienne', '"Noto Sans Ethiopic"', 'cursive'],
        ethiopic: ['"Noto Sans Ethiopic"', 'sans-serif'],
      },
      keyframes: {
        floatPetal: {
          '0%': { transform: 'translateY(-10%) rotate(0)', opacity: '0' },
          '10%': { opacity: '1' },
          '100%': { transform: 'translateY(110vh) rotate(360deg)', opacity: '0' },
        },
      },
      animation: {
        floatPetal: 'floatPetal 9s linear infinite',
      },
    },
  },
  plugins: [],
}
