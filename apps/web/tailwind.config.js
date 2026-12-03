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
        // DeutschWelt midnight-blue system
        forest: {
          DEFAULT: '#10254f', 50: '#f1f5ff', 100: '#e3eaff', 200: '#c6d4ff', 300: '#9fb7ff', 400: '#728fff', 500: '#4f67f6', 600: '#3547db', 700: '#2938b1', 800: '#172c63', 900: '#10254f', 950: '#07162f',
        },
        // Fresh Mint Accent
        mint: {
          DEFAULT: '#ffcf1b',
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
        // Primary dashboard navy
        navy: {
          DEFAULT: '#0c1b38', 50: '#f3f6ff', 100: '#e7edff', 200: '#cbd7ff', 300: '#a5b8ff', 400: '#7b91fa', 500: '#5969e8', 600: '#414bc8', 700: '#343da2', 800: '#172b55', 900: '#0c1b38', 950: '#050d1e',
        },
        germanRed: {
          DEFAULT: '#ED1C24',
          50: '#FDF2F2',
          100: '#FCE6E6',
          200: '#F9C2C2',
          300: '#F49393',
          400: '#EC6161',
          500: '#ED1C24',
          600: '#BF2828',
          700: '#991B1B',
          800: '#7F1D1D',
          900: '#691D1D',
        },
        canvas: {
          DEFAULT: '#f4f5ff',
          dark: '#e9ecfb',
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
