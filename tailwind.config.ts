import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        pitch: {
          night: "#07111F",
          card: "#101A2A",
          panel: "#151F31",
          line: "#2A3750",
          orange: "#F5A623",
          green: "#35D07F",
          red: "#FF6B6B",
          blue: "#64B5F6"
        }
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(245,166,35,0.18), 0 22px 60px rgba(0,0,0,0.28)"
      }
    }
  },
  plugins: []
};

export default config;
