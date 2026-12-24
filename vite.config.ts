import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
export default defineConfig(({command})=>{const production=command==='build';return {plugins:[react(),tailwind(),{name:'aidtrace-production-csp',transformIndexHtml(html:string){if(!production)return html;const csp="default-src 'none'; script-src 'self'; style-src 'self'; worker-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";return html.replace('</head>',`    <meta http-equiv="Content-Security-Policy" content="${csp}">\n  </head>`)} }],test:{environment:'jsdom'}}})
