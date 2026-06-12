import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss()
  ],
  server: {
    proxy: {
      // Regla 1: Para el Login (Postman: /auth/login)
      // Todo lo que vaya a /auth irá directo a http://localhost:8080/auth sin alterar nada
      '/auth': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        secure: false,
      },
      // Regla 2: Para el Inventario y Listas (Postman: /api/v1/inventario/...)
      // Todo lo que empiece por /api irá directo a http://localhost:8080/api manteniendo la ruta intacta
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        secure: false,
      }
    }
  }
})