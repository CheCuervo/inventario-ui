import React, { useState, useEffect } from 'react'
import Login from './Login'
import ListaMercado from './ListaMercado'
import HacerLista from './HacerLista'
import CrearProducto from './CrearProducto'

// 🔥 1. INTERCEPTOR GLOBAL DE FETCH
// Sobrescribimos el fetch nativo para detectar cuando el token ha expirado en CUALQUIER petición
const originalFetch = window.fetch;
window.fetch = async (...args) => {
  try {
    const response = await originalFetch(...args);
    // Si el backend dice "No autorizado" o "Prohibido" (Token expirado/inválido)
    if (response.status === 401 || response.status === 403) {
      window.dispatchEvent(new Event('sesionExpirada')); // Disparamos la alarma
    }
    return response;
  } catch (error) {
    throw error;
  }
};

function App() {
  const [autenticado, setAutenticado] = useState(false)
  const [vista, setVista] = useState('ver-lista')

  const cerrarSesion = () => {
    localStorage.removeItem('token')
    setAutenticado(false)
  }

  useEffect(() => {
    // Verificar si hay token al cargar la app
    const token = localStorage.getItem('token')
    if (token) setAutenticado(true)

    // 🔥 2. ESCUCHAR LA ALARMA DE SESIÓN EXPIRADA
    // Si cualquier componente dispara el evento, cerramos la sesión
    window.addEventListener('sesionExpirada', cerrarSesion);

    // Limpieza del listener al desmontar
    return () => {
      window.removeEventListener('sesionExpirada', cerrarSesion);
    };
  }, [])

  if (!autenticado) {
    return <Login onLoginSuccess={() => setAutenticado(true)} />
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      
      {/* BARRA SUPERIOR (Desktop y Cabecera) */}
      <nav className="w-full bg-white border-b border-slate-200 px-4 py-3.5 shadow-sm sticky top-0 z-50">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <span className="text-xl">🏠</span>
            <span className="font-black text-slate-800 tracking-tight text-lg">MiDespensa</span>
          </div>

          {/* MENÚ DE ESCRITORIO */}
          <div className="hidden md:flex items-center gap-2">
            <button onClick={() => setVista('ver-lista')} className={`px-4 py-2 font-bold text-sm rounded-xl transition-all ${vista === 'ver-lista' ? 'bg-blue-50 text-blue-600' : 'text-slate-500 hover:bg-slate-100'}`}>
              🛒 Ver Lista Activa
            </button>
            <button onClick={() => setVista('hacer-lista')} className={`px-4 py-2 font-bold text-sm rounded-xl transition-all ${vista === 'hacer-lista' ? 'bg-blue-50 text-blue-600' : 'text-slate-500 hover:bg-slate-100'}`}>
              ✏️ Hacer Lista
            </button>
            <button onClick={() => setVista('crear-producto')} className={`px-4 py-2 font-bold text-sm rounded-xl transition-all ${vista === 'crear-producto' ? 'bg-blue-50 text-blue-600' : 'text-slate-500 hover:bg-slate-100'}`}>
              📦 Crear Producto
            </button>
          </div>

          <button onClick={cerrarSesion} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl transition-all text-xs">
            Salir 🚪
          </button>
        </div>
      </nav>

      {/* CONTENEDOR DE RENDIMIENTO DINÁMICO */}
      <main className="flex-1 w-full bg-slate-50">
        {vista === 'ver-lista' && <ListaMercado />}
        {vista === 'hacer-lista' && <HacerLista />}
        {vista === 'crear-producto' && <CrearProducto />}
      </main>

      {/* BARRA DE NAVEGACIÓN INFERIOR (Celulares) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_12px_rgba(0,0,0,0.05)] px-4 py-2.5 flex justify-around items-center z-50">
        
        <button onClick={() => setVista('ver-lista')} className={`flex flex-col items-center gap-1 transition-all ${vista === 'ver-lista' ? 'text-blue-600 scale-105' : 'text-slate-400'}`}>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={vista === 'ver-lista' ? 2.5 : 2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
          </svg>
          <span className="text-[10px] font-bold tracking-tight">Lista</span>
        </button>

        <button onClick={() => setVista('hacer-lista')} className={`flex flex-col items-center gap-1 transition-all ${vista === 'hacer-lista' ? 'text-blue-600 scale-105' : 'text-slate-400'}`}>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={vista === 'hacer-lista' ? 2.5 : 2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
          <span className="text-[10px] font-bold tracking-tight">Revisar</span>
        </button>

        <button onClick={() => setVista('crear-producto')} className={`flex flex-col items-center gap-1 transition-all ${vista === 'crear-producto' ? 'text-blue-600 scale-105' : 'text-slate-400'}`}>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={vista === 'crear-producto' ? 2.5 : 2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
          <span className="text-[10px] font-bold tracking-tight">Productos</span>
        </button>

      </div>
    </div>
  )
}

export default App