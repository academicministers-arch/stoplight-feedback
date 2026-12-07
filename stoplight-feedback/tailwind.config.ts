import type { Config } from "tailwindcss";

/**
 * Colours come from CSS variables defined in globals.css and follow the Stoplight Approach brand:
 *   forest = green (go, the main colour)   clay = orange (slow down, accent)   stop = red (stop)
 *   sand   = neutral greys (the site uses a light grey page background)
 * The admin area (.admin-ui) reuses the same scales and adds a dark mode. The scale names are kept so every
 * component picks up whichever palette is active.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        forest: { 50: "rgb(var(--forest-50) / <alpha-value>)", 100: "rgb(var(--forest-100) / <alpha-value>)", 200: "rgb(var(--forest-200) / <alpha-value>)", 300: "rgb(var(--forest-300) / <alpha-value>)", 400: "rgb(var(--forest-400) / <alpha-value>)", 500: "rgb(var(--forest-500) / <alpha-value>)", 600: "rgb(var(--forest-600) / <alpha-value>)", 700: "rgb(var(--forest-700) / <alpha-value>)", 800: "rgb(var(--forest-800) / <alpha-value>)", 900: "rgb(var(--forest-900) / <alpha-value>)" },
        clay: { 50: "rgb(var(--clay-50) / <alpha-value>)", 100: "rgb(var(--clay-100) / <alpha-value>)", 200: "rgb(var(--clay-200) / <alpha-value>)", 300: "rgb(var(--clay-300) / <alpha-value>)", 400: "rgb(var(--clay-400) / <alpha-value>)", 500: "rgb(var(--clay-500) / <alpha-value>)", 600: "rgb(var(--clay-600) / <alpha-value>)", 700: "rgb(var(--clay-700) / <alpha-value>)", 800: "rgb(var(--clay-800) / <alpha-value>)", 900: "rgb(var(--clay-900) / <alpha-value>)" },
        stop: { 50: "rgb(var(--stop-50) / <alpha-value>)", 100: "rgb(var(--stop-100) / <alpha-value>)", 200: "rgb(var(--stop-200) / <alpha-value>)", 300: "rgb(var(--stop-300) / <alpha-value>)", 400: "rgb(var(--stop-400) / <alpha-value>)", 500: "rgb(var(--stop-500) / <alpha-value>)", 600: "rgb(var(--stop-600) / <alpha-value>)", 700: "rgb(var(--stop-700) / <alpha-value>)", 800: "rgb(var(--stop-800) / <alpha-value>)", 900: "rgb(var(--stop-900) / <alpha-value>)" },
        sand: { 50: "rgb(var(--sand-50) / <alpha-value>)", 100: "rgb(var(--sand-100) / <alpha-value>)", 200: "rgb(var(--sand-200) / <alpha-value>)", 300: "rgb(var(--sand-300) / <alpha-value>)" },
        ink: { DEFAULT: "rgb(var(--ink) / <alpha-value>)", soft: "rgb(var(--ink-soft) / <alpha-value>)", mute: "rgb(var(--ink-mute) / <alpha-value>)" },
      },
      fontFamily: {
        sans: ["'Outfit Variable'", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["'Outfit Variable'", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: { soft: "0 1px 2px rgba(30,30,30,.06), 0 12px 30px -16px rgba(0,80,50,.28)" },
      keyframes: {
        sheet: { from: { opacity: "0", transform: "translateY(12px)" }, to: { opacity: "1", transform: "none" } },
      },
      animation: { sheet: "sheet .2s ease-out" },
    },
  },
  plugins: [],
};
export default config;
