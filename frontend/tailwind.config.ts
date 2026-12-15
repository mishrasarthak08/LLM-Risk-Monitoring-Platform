import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
      },
      colors: {
        canvas: "var(--bg-canvas)",
        surface: "var(--bg-surface)",
        elevated: "var(--bg-elevated)",
        subtle: "var(--bg-subtle)",
        code: "var(--bg-code)",
        line: "var(--border-subtle)",
        "line-control": "var(--border-control)",
        "line-strong": "var(--border-strong)",
        ink: "var(--text-primary)",
        "ink-secondary": "var(--text-secondary)",
        "ink-muted": "var(--text-muted)",
        accent: "rgb(var(--accent-rgb) / <alpha-value>)",
        mineral: "rgb(var(--mineral-rgb) / <alpha-value>)",
        viridian: "rgb(var(--viridian-rgb) / <alpha-value>)",
        ochre: "rgb(var(--ochre-rgb) / <alpha-value>)",
        carmine: "rgb(var(--carmine-rgb) / <alpha-value>)",
        /* Migration aliases for Stage 2 views */
        cobalt: "rgb(var(--cobalt-rgb) / <alpha-value>)",
        sage: "rgb(var(--sage-rgb) / <alpha-value>)",
        berry: "rgb(var(--berry-rgb) / <alpha-value>)",
        "primary-bg": "var(--btn-primary-bg)",
        "primary-fg": "var(--btn-primary-fg)",
      },
    },
  },
  plugins: [],
};
export default config;
