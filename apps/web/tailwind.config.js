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
        // Deep Forest Green / Pine Palette (Donezo Theme)
        forest: {
          DEFAULT: '#244f78',
          50: '#f2f7fa',
          100: '#e3eff5',
          200: '#c6deea',
          300: '#a1c8dc',
          400: '#78abc5',
          500: '#548da9',
          600: '#376d8d',
          700: '#295b7b',
          800: '#244f78',
          900: '#193e5c',
          950: '#112d44',
        },
        // Fresh Mint Accent
        mint: {
          DEFAULT: '#f4dc93',
          50: '#fffbef',
          100: '#fcf3d9',
          200: '#fae9b5',
          300: '#f4dc93',
          400: '#e7c56a',
          500: '#cfa74d',
          600: '#af8838',
          700: '#826329',
          800: '#694e20',
          900: '#503d19',
          950: '#372910',
        },
        // Navy aliased to sleek deep pine/forest so all existing classes match seamlessly
        navy: {
          DEFAULT: '#254c65',
          50: '#f4f7f8',
          100: '#e5edf0',
          200: '#cfdfe4',
          300: '#b0c6cf',
          400: '#8faab6',
          500: '#718d9b',
          600: '#536f80',
          700: '#38596c',
          800: '#254c65',
          900: '#1e394c',
          950: '#132c3b',
        },
        germanRed: {
          DEFAULT: '#D94747',
          50: '#FDF2F2',
          100: '#FCE6E6',
          200: '#F9C2C2',
          300: '#F49393',
          400: '#EC6161',
          500: '#D94747',
          600: '#BF2828',
          700: '#991B1B',
          800: '#7F1D1D',
          900: '#691D1D',
        },
        canvas: {
          DEFAULT: '#f5f5ee',
          dark: '#EEECE6',
        },
        ivory: {
          DEFAULT: '#F4F5F7',
          50: '#FCFAF7',
          100: '#f5f5ee',
          200: '#EEECE6',
        },
        dark: {
          DEFAULT: '#111827',
          muted: '#6B7280',
        },
        german: {
          der: '#2563EB',
          die: '#DC2626',
          das: '#16A34A',
          pl: '#D97706',
        }
      },
      fontFamily: {
        sans: ['Source Sans 3', 'system-ui', '-apple-system', 'sans-serif'],
        heading: ['Bricolage Grotesque', 'Arial', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '10px',
        '3xl': '14px',
        '4xl': '18px',
      },
      boxShadow: {
        'subtle': '0 1px 3px 0 rgba(17, 24, 39, 0.04), 0 1px 2px -1px rgba(17, 24, 39, 0.04)',
        'card': '0 4px 6px -1px rgba(17, 24, 39, 0.05), 0 2px 4px -2px rgba(17, 24, 39, 0.04)',
        'card-hover': '0 12px 20px -3px rgba(17, 24, 39, 0.08), 0 4px 6px -4px rgba(17, 24, 39, 0.04)',
      }
    },
  },
  plugins: [],
};
