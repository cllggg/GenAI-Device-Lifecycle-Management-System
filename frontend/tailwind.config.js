/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#2563EB', // Royal Blue
          dark: '#3B82F6',
        },
        secondary: {
          DEFAULT: '#06B6D4', // Cyan
          dark: '#22D3EE',
        },
        background: {
          DEFAULT: '#F8FAFC', // Slate 50
          dark: '#0F172A',
        },
        surface: {
          DEFAULT: '#FFFFFF', // White
          dark: '#1E293B',
          hover: '#F1F5F9', // Slate 100
          'hover-dark': '#334155',
        },
        border: {
          DEFAULT: '#E2E8F0',
          dark: '#334155',
        },
        text: {
          primary: '#0F172A',
          'primary-dark': '#F8FAFC',
          secondary: '#64748B',
          'secondary-dark': '#94A3B8',
        },
        success: {
          DEFAULT: '#10B981',
          dark: '#34D399',
        },
        warning: {
          DEFAULT: '#F59E0B',
          dark: '#FBBF24',
        },
        danger: {
          DEFAULT: '#EF4444',
          dark: '#F87171',
        },
        citation: {
          DEFAULT: '#6366F1', // Indigo
          dark: '#818CF8',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      fontSize: {
        '2xl': ['2.441rem', { lineHeight: '1.2', fontWeight: '700' }],
        'xl': ['1.953rem', { lineHeight: '1.2', fontWeight: '700' }],
        'lg': ['1.563rem', { lineHeight: '1.2', fontWeight: '600' }],
        'md': ['1.25rem', { lineHeight: '1.4', fontWeight: '600' }],
        'base': ['1rem', { lineHeight: '1.5', fontWeight: '400' }],
        'sm': ['0.875rem', { lineHeight: '1.5', fontWeight: '400' }],
        'xs': ['0.75rem', { lineHeight: '1.5', fontWeight: '400' }],
      },
      spacing: {
        '1': '0.25rem',
        '2': '0.5rem',
        '3': '0.75rem',
        '4': '1rem',
        '6': '1.5rem',
        '8': '2rem',
        '12': '3rem',
      },
      borderRadius: {
        'sm': '0.375rem', // 6px
        'md': '0.625rem', // 10px
        'lg': '1rem', // 16px
      },
      boxShadow: {
        'sm': '0 2px 4px rgba(0,0,0,0.05)',
        'md': '0 4px 12px rgba(0,0,0,0.08)',
        'glow': '0 0 15px rgba(13,202,240,0.3)',
      },
    },
  },
  plugins: [],
}
