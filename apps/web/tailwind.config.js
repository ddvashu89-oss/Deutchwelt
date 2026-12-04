import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    path.join(__dirname, './index.html'),
    path.join(__dirname, './src/**/*.{js,ts,jsx,tsx}'),
    './apps/web/index.html',
    './apps/web/src/**/*.{js,ts,jsx,tsx}',
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Shared heritage palette for public pages and every role workspace.
        forest: {
          DEFAULT: '#173b54', 50: '#f6f4ec', 100: '#e9ede9', 200: '#cbd9d7', 300: '#a6c0c0', 400: '#7ea3a8', 500: '#57838f', 600: '#3d6878', 700: '#2a5368', 800: '#20475e', 900: '#173b54', 950: '#0d263e',
        },
        // Gold accent; the legacy mint utility name is kept for existing pages.
        mint: {
          DEFAULT: '#e5b751',
          50: '#fffaf0',
          100: '#fbf0d6',
          200: '#f5dea5',
          300: '#efcc79',
          400: '#e5b751',
          500: '#c99a36',
          600: '#a97822',
          700: '#855d1a',
          800: '#664719',
          900: '#483314',
          950: '#30220e',
        },
        // Deep navy for typography and workspace navigation.
        navy: {
          DEFAULT: '#183b55', 50: '#f5f7f7', 100: '#e8eff0', 200: '#c9dbe1', 300: '#a3c0cc', 400: '#79a0b3', 500: '#547f96', 600: '#3b637c', 700: '#2b506b', 800: '#21445f', 900: '#183b55', 950: '#102a43',
        },
        // Legacy brand utility, now the dark gold used for accessible labels and buttons.
        germanRed: {
          DEFAULT: '#946313',
          50: '#fcf5e7',
          100: '#f8e8c4',
          200: '#efd193',
          300: '#dcb262',
          400: '#bc8734',
          500: '#946313',
          600: '#78500f',
          700: '#653f0c',
          800: '#52340d',
          900: '#3c270c',
        },
        canvas: {
          DEFAULT: '#f7f2e8',
          dark: '#efe4d2',
        },
        ivory: {
          DEFAULT: '#f7f2e8',
          50: '#fffcf6',
          100: '#f7f2e8',
          200: '#efe4d2',
        },
        dark: {
          DEFAULT: '#172c3e',
          muted: '#617181',
        },
        german: {
          der: '#2563EB',
          die: '#DC2626',
          das: '#16A34A',
          pl: '#D97706',
        }
      },
      fontFamily: {
        sans: ['"Source Sans 3"', 'system-ui', '-apple-system', 'sans-serif'],
        heading: ['"Bricolage Grotesque"', 'Arial', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '16px',
        '3xl': '22px',
        '4xl': '28px',
      },
      boxShadow: {
        'subtle': '0 1px 3px rgba(15, 27, 58, 0.06)',
        'card': '0 12px 32px -18px rgba(16, 29, 73, 0.35)',
        'card-hover': '0 24px 50px -24px rgba(16, 29, 73, 0.4)',
      }
    },
  },
  plugins: [],
};
