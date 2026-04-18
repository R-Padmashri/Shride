/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        pastelblue: '#A7C7E7',
        pastelpink: '#FFD1DC',
        pastelgreen: '#B5EAD7',
        pastelyellow: '#FFFACD',
        pastellavender: '#E3C7F7',
        pastelgray: '#F7F7FA',
        pastelnavy: '#7F9FC9',
        pasteltext: '#2D2D2D',
      },
    },
  },
  plugins: [],
}