import type { Config } from "tailwindcss";
// Import ESM em vez de `require()` (@typescript-eslint/no-require-imports). O pacote é CJS
// (`export = plugin`); o loader de config do Tailwind resolve o default do CJS. Mesmo plugin,
// mesma versão — nada de comportamento muda.
import tailwindcssAnimate from "tailwindcss-animate";

export default {
  // Quadro #3445: o tema é o data-theme do <html> (light | dark); dark: segue ele.
  darkMode: ["selector", '[data-theme="dark"]'],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "1rem",
      screens: {
        "2xl": "430px",
      },
    },
    extend: {
      // Quadro #3445: pesos 300, 400, 500 e 600; nada de 700 (bold/extrabold/black viram 600).
      fontWeight: { bold: "600", extrabold: "600", black: "600" },
      fontFamily: {
        // Quadro #3445: Google Sans Flex servida pelo app (public/fonts/fontes.css) em todo texto.
        sans: ["var(--font-sans)"],
        display: ["var(--font-sans)"],
        body: ["var(--font-sans)"],
      },
      colors: {
        // Quadro #3445: paleta do Ernani (public/fonts/cores.css), com opacidade (bg-brand/15).
        "canvas": "rgb(var(--bg-rgb) / <alpha-value>)",
        "surface": "rgb(var(--surface-rgb) / <alpha-value>)",
        "surface-2": "rgb(var(--surface-2-rgb) / <alpha-value>)",
        "ink": "rgb(var(--text-rgb) / <alpha-value>)",
        "ink-muted": "rgb(var(--text-muted-rgb) / <alpha-value>)",
        "action": "rgb(var(--action-rgb) / <alpha-value>)",
        "on-action": "rgb(var(--on-action-rgb) / <alpha-value>)",
        "action-text": "rgb(var(--action-text-rgb) / <alpha-value>)",
        "brand": "rgb(var(--brand-rgb) / <alpha-value>)",
        "done": "rgb(var(--done-rgb) / <alpha-value>)",
        "done-fill": "rgb(var(--done-fill-rgb) / <alpha-value>)",
        "done-bg": "rgb(var(--done-bg-rgb) / <alpha-value>)",
        "water": "rgb(var(--water-rgb) / <alpha-value>)",
        "water-bg": "rgb(var(--water-bg-rgb) / <alpha-value>)",
        "diet": "rgb(var(--diet-rgb) / <alpha-value>)",
        "diet-fill": "rgb(var(--diet-fill-rgb) / <alpha-value>)",
        "diet-bg": "rgb(var(--diet-bg-rgb) / <alpha-value>)",
        "training": "rgb(var(--training-rgb) / <alpha-value>)",
        "training-bg": "rgb(var(--training-bg-rgb) / <alpha-value>)",
        "danger": "rgb(var(--danger-rgb) / <alpha-value>)",
        "danger-bg": "rgb(var(--danger-bg-rgb) / <alpha-value>)",
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
        },
        recovery: {
          fatigued: "rgb(var(--recovery-fatigued) / <alpha-value>)",
          recovering: "rgb(var(--recovery-recovering) / <alpha-value>)",
          recovered: "rgb(var(--recovery-recovered) / <alpha-value>)",
          weakened: "rgb(var(--recovery-weakened) / <alpha-value>)",
          neutral: "rgb(var(--recovery-neutral) / <alpha-value>)",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        xl: "calc(var(--radius) + 4px)",
        "2xl": "calc(var(--radius) + 8px)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(20px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "scale-in": {
          "0%": { transform: "scale(0.9)", opacity: "0" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "slide-up": {
          "0%": { transform: "translateY(100%)" },
          "100%": { transform: "translateY(0)" },
        },
        "pulse-orange": {
          "0%, 100%": { boxShadow: "0 0 0 0 hsla(24, 95%, 53%, 0.4)" },
          "50%": { boxShadow: "0 0 0 12px hsla(24, 95%, 53%, 0)" },
        },
        "progress-fill": {
          "0%": { width: "0%" },
          "100%": { width: "var(--progress-width)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 0.4s ease-out forwards",
        "fade-in-up": "fade-in-up 0.5s ease-out forwards",
        "scale-in": "scale-in 0.3s ease-out forwards",
        "slide-up": "slide-up 0.4s ease-out forwards",
        "pulse-orange": "pulse-orange 2s ease-in-out infinite",
        "progress-fill": "progress-fill 1s ease-out forwards",
        shimmer: "shimmer 2s linear infinite",
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;
