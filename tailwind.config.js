/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'soft-white': '#F0F1EC',
        'mist-grey': '#D9DED6',
        eucalyptus: '#8B9B8D',
        'forest-green': '#356B50',
        'deep-ink': '#202923',
        'muted-coral': '#B66E64',
        'soft-ochre': '#B69B61',
        'dusty-blue': '#718D9A',
        periwinkle: '#5B6AD0',
        'periwinkle-deep': '#3E4CA8',
        'muted-lavender': '#85819A',
        'pale-sage': '#B7C2B8',
      },
      fontFamily: {
        display: ['"Archivo Black"', '"Oswald"', 'sans-serif'],
        condensed: ['"Oswald"', '"Archivo Black"', 'sans-serif'],
        sans: ['"Manrope"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      borderColor: {
        hairline: 'rgba(32, 41, 35, 0.10)',
      },
      boxShadow: {
        editorial: '0 8px 30px rgba(32, 41, 35, 0.05)',
        panel: '0 16px 40px rgba(32, 41, 35, 0.08)',
      },
    },
  },
  plugins: [],
};
