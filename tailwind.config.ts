import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        accent: {
          50: "#fefce8",
          100: "#fef9c3",
          500: "#b45309",
          600: "#92400e",
          700: "#78350f",
          800: "#451a03",
        },
      },
    },
  },
  plugins: [],
};

export default config;
