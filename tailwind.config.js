/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,jsx}',
    './src/components/**/*.{js,jsx}',
    './src/app/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        base: {
          900: '#12121f',
          800: '#1a1a2e',
          700: '#22223a',
          600: '#2c2c47',
          500: '#3a3a5a',
        },
        accent: {
          DEFAULT: '#6699cc',
          bright: '#7fb3ff',
        },
        mdf: '#d4a574',
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
