import React, { useState, useEffect } from 'react'
import { API_URL } from './config'

function HacerLista() {
  const [items, setItems] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [tieneEvaluados, setTieneEvaluados] = useState(false)
  
  const [draggedId, setDraggedId] = useState(null)

  const [modalAbierto, setModalAbierto] = useState(false)
  const [itemSeleccionado, setItemSeleccionado] = useState(null)
  
  const [existenciaInput, setExistenciaInput] = useState('')
  const [compraInput, setCompraInput] = useState('')
  
  const [procesandoId, setProcesandoId] = useState(null)

  // 🔥 NUEVOS ESTADOS PARA EL BUSCADOR DE AUDITORÍA
  const [busqueda, setBusqueda] = useState('')
  const [mostrarBuscador, setMostrarBuscador] = useState(false)

  const cargarRevisionActiva = async () => {
    try {
      const token = localStorage.getItem('token')
      const respuesta = await fetch(`${API_URL}/api/v1/inventario/revision/activa`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        cache: 'no-store'
      })

      if (!respuesta.ok) throw new Error('No se pudo inicializar la revisión')
      
      const data = await respuesta.json()
      
      if (data && data.items) {
        const pendientes = data.items.filter(item => !item.revisado)
        const evaluados = data.items.some(item => item.revisado)
        setItems(pendientes)
        setTieneEvaluados(evaluados)
      }
    } catch (err) {
      setError(err.message)
      console.error(err)
    } finally {
      setCargando(false)
    }
  }

useEffect(() => {
    cargarRevisionActiva()

    // 🔥 CONFIGURACIÓN ABSOLUTA: Forzamos el puerto 8080 si estamos en desarrollo local
    let wsUrl;
    if (API_URL) {
      wsUrl = API_URL.replace(/^http/, 'ws') + '/ws/updates';
    } else if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      wsUrl = 'ws://localhost:8080/ws/updates'; // Apuesta segura al backend local
    } else {
      const protocolo = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      wsUrl = `${protocolo}//${window.location.host}/ws/updates`;
    }

    console.log("Conectando WebSocket de Revisión en:", wsUrl);
    const socket = new WebSocket(wsUrl)

    socket.onmessage = (event) => {
      if (event.data === 'refresh-revision') {
        cargarRevisionActiva()
      }
    }

    return () => {
      socket.close()
    }
  }, [])

  const forzarNuevaRevision = async () => {
    setCargando(true)
    try {
      const token = localStorage.getItem('token')
      const respuesta = await fetch(`${API_URL}/api/v1/inventario/revision/nueva`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (!respuesta.ok) throw new Error('No se pudo crear la nueva revisión')

      const data = await respuesta.json()
      if (data && data.items) {
        setItems(data.items)
        setTieneEvaluados(false)
      }
    } catch (err) {
      setError(err.message)
      console.error(err)
    } finally {
      setCargando(false)
    }
  }

  const sincronizarOrdenConBackend = async (listaOrdenada) => {
    try {
      const token = localStorage.getItem('token')
      const idsOrdenados = listaOrdenada.map(item => item.id)

      const respuesta = await fetch(`${API_URL}/api/v1/inventario/revision/reordenar`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(idsOrdenados)
      })
      if (!respuesta.ok) throw new Error('Error al sincronizar orden')
    } catch (err) {
      console.error(err)
    }
  }

  const ejecutarIntercambio = (targetId) => {
    if (!draggedId || draggedId === targetId) return

    const indexOrigen = items.findIndex(item => item.id === draggedId)
    const indexDestino = items.findIndex(item => item.id === targetId)

    if (indexOrigen === -1 || indexDestino === -1) return

    const nuevosItems = [...items]
    const [itemMovido] = nuevosItems.splice(indexOrigen, 1)
    nuevosItems.splice(indexDestino, 0, itemMovido)

    setItems(nuevosItems)
  }

  const handleDragStart = (id) => setDraggedId(id)
  const handleDragEnter = (targetId) => ejecutarIntercambio(targetId)
  const handleDragEnd = () => {
    setDraggedId(null)
    sincronizarOrdenConBackend(items)
  }

  const handleTouchStart = (id) => setDraggedId(id)

  const handleTouchMove = (e) => {
    if (!draggedId) return
    const touch = e.touches[0]
    const elementoBajoElDedo = document.elementFromPoint(touch.clientX, touch.clientY)
    const tarjetaTarget = elementoBajoElDedo?.closest('[data-id]')

    if (tarjetaTarget) {
      const targetId = parseInt(tarjetaTarget.getAttribute('data-id'), 10)
      if (targetId && targetId !== draggedId) {
        ejecutarIntercambio(targetId)
      }
    }
  }

  const handleTouchEnd = () => {
    setDraggedId(null)
    sincronizarOrdenConBackend(items)
  }

  const manejarExiste = async (itemId) => {
    setProcesandoId(itemId)
    try {
      const token = localStorage.getItem('token')
      const respuesta = await fetch(`${API_URL}/api/v1/inventario/revision/items/${itemId}/procesar?existe=true`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json' 
        },
        body: JSON.stringify({})
      })

      if (!respuesta.ok) throw new Error('Error en el servidor al procesar ítem')
      
      setItems(prev => prev.filter(item => item.id !== itemId))
      setTieneEvaluados(true)
    } catch (err) {
      console.error(err)
      alert("Error al procesar: " + err.message)
    } finally {
      setProcesandoId(null)
    }
  }

  const abrirPopupReposicion = (item) => {
    setItemSeleccionado(item)
    setExistenciaInput('0')
    const diferencia = item.stockIdeal || 1
    setCompraInput(diferencia <= 0 ? '1' : diferencia.toString())
    setModalAbierto(true)
  }

  const handleExistenciaChange = (valor, item) => {
    setExistenciaInput(valor)
    const existencia = valor === '' ? 0 : parseFloat(valor)
    if (isNaN(existencia)) return

    const ideal = item.stockIdeal || 0
    const diferencia = ideal - existencia

    if (diferencia <= 0) {
      setCompraInput('1')
    } else {
      setCompraInput(diferencia.toString())
    }
  }

  const guardarReposicion = async (e) => {
    e.preventDefault()
    if (!itemSeleccionado || existenciaInput === '' || compraInput === '' || isNaN(existenciaInput) || isNaN(compraInput)) return

    const itemId = itemSeleccionado.id
    setProcesandoId(itemId)

    try {
      const token = localStorage.getItem('token')
      itemSeleccionado.stockActual = parseFloat(existenciaInput);

      const respuesta = await fetch(
        `${API_URL}/api/v1/inventario/revision/items/${itemId}/procesar?existe=false&stockActual=${compraInput}`, 
        { 
          method: 'POST', 
          headers: { 
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json' 
          },
          body: JSON.stringify({ stockActual: parseFloat(existenciaInput) }) 
        }
      )

      if (!respuesta.ok) throw new Error('Error en el servidor al registrar reposición')

      setItems(prev => prev.filter(item => item.id !== itemId))
      setTieneEvaluados(true)
      setModalAbierto(false)
      setItemSeleccionado(null)
    } catch (err) {
      console.error(err)
      alert("Error al guardar: " + err.message)
    } finally {
      setProcesandoId(null)
    }
  }

  if (cargando) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    )
  }

  // 🔍 FILTRADO EN TIEMPO REAL PARA LOS PRODUCTOS DE LA DESPENSA
  const itemsFiltrados = items.filter(item => 
    item.productoNombre.toLowerCase().includes(busqueda.toLowerCase()) ||
    item.supermercadoNombre.toLowerCase().includes(busqueda.toLowerCase())
  );

  const obligatorios = itemsFiltrados.filter(i => i.obligatorio === true)
  const opcionales = itemsFiltrados.filter(i => i.obligatorio === false)

  const renderTarjetaProducto = (item) => {
    const estaSiendoArrastrado = draggedId === item.id

    return (
      <div 
        key={item.id}
        data-id={item.id}
        draggable="true"
        onDragStart={() => handleDragStart(item.id)}
        onDragEnter={() => handleDragEnter(item.id)}
        onDragEnd={handleDragEnd}
        onDragOver={(e) => e.preventDefault()}
        className={`bg-white rounded-2xl p-4 shadow-sm border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all duration-150 select-none ${
          estaSiendoArrastrado 
            ? 'opacity-30 border-dashed border-blue-500 bg-blue-50/40 scale-[0.97]' 
            : 'border-slate-100'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div 
            onTouchStart={() => handleTouchStart(item.id)}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="text-slate-300 font-bold text-xl p-1 cursor-grab active:cursor-grabbing hover:text-slate-400 touch-none shrink-0"
          >
            ⠿
          </div>

          <div className="min-w-0 flex-1">
            <h4 className="font-bold text-slate-800 tracking-tight text-[15px] truncate">{item.productoNombre}</h4>
            <div className="flex flex-wrap items-center gap-x-2 text-[10px] font-black text-slate-400 mt-0.5 uppercase tracking-wide">
              <span className="text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded-md font-bold">{item.supermercadoNombre}</span>
              <span>Ideal: {item.stockIdeal} {item.unidadMedida}</span>
              <span className="text-slate-300">•</span>
              <span>Mínimo: {item.stockMinimoSugerido} {item.unidadMedida}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
          <button
            onClick={() => abrirPopupReposicion(item)}
            disabled={procesandoId === item.id}
            className="flex-1 sm:flex-none px-3.5 py-2.5 bg-rose-50 text-rose-600 font-extrabold rounded-xl text-xs border border-rose-100 shadow-sm transition-all cursor-pointer whitespace-nowrap text-center hover:bg-rose-100 active:scale-95"
          >
            Agregar a la lista 🛒
          </button>

          <button
            onClick={() => manejarExiste(item.id)}
            disabled={procesandoId === item.id}
            className="flex-1 sm:flex-none px-4 py-2.5 bg-emerald-50 text-emerald-700 font-extrabold rounded-xl text-xs border border-emerald-100 shadow-sm transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 hover:bg-emerald-100 active:scale-95"
          >
            {procesandoId === item.id ? (
              <div className="w-3.5 h-3.5 border-2 border-emerald-700 border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>Hay existencia ✓</>
            )}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-2xl mx-auto px-2 sm:px-4 py-6 pb-24">
      
      {/* CABECERA CON BOTÓN DE BÚSQUEDA INTEGRADO */}
      <div className="bg-gradient-to-r from-teal-600 to-emerald-600 rounded-2xl p-5 text-white shadow-md mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h2 className="text-xl font-black tracking-tight">Revisión de Despensa</h2>
        
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {tieneEvaluados && (
            <button
              onClick={forzarNuevaRevision}
              className="py-2.5 px-4 bg-white/20 hover:bg-white/30 active:scale-95 text-white font-bold rounded-xl text-xs border border-white/30 transition-all cursor-pointer"
            >
              Crear nueva revisión 🔄
            </button>
          )}

          {/* 🔥 NUEVO: Botón de Lupa adaptado a la barra de degradado */}
          <button
            onClick={() => {
              setMostrarBuscador(!mostrarBuscador);
              if (mostrarBuscador) setBusqueda('');
            }}
            className={`w-10 h-10 flex items-center justify-center rounded-xl font-black transition-all active:scale-95 cursor-pointer border ${
              mostrarBuscador 
                ? 'bg-white text-teal-700 border-white shadow-md' 
                : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
            }`}
            title="Buscar productos en revisión"
          >
            🔍
          </button>
        </div>
      </div>

      {/* 🔥 NUEVO: Campo de texto del buscador */}
      {mostrarBuscador && (
        <div className="relative flex items-center animate-slide-up mb-5">
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            autoFocus
            placeholder="Buscar producto por nombre o supermercado..."
            className="w-full px-4 py-3 bg-white border-2 border-slate-200 focus:border-teal-600 rounded-xl text-sm font-semibold text-slate-700 outline-none shadow-sm transition-all pr-10"
          />
          <button 
            onClick={() => { setBusqueda(''); setMostrarBuscador(false); }}
            className="absolute right-3.5 text-slate-400 hover:text-slate-600 text-xs font-black p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {error && (
        <div className="bg-rose-50 text-rose-600 p-4 rounded-xl text-xs font-bold mb-4 border border-rose-100">
          ⚠️ {error}
        </div>
      )}

      {items.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-100 shadow-sm flex flex-col items-center">
          <span className="text-5xl block mb-3">🎉</span>
          <p className="text-lg font-black text-slate-800 mb-4">¡Revisión Completa!</p>
          
          {!tieneEvaluados && (
            <button
              onClick={forzarNuevaRevision}
              className="py-3 px-6 bg-slate-800 hover:bg-slate-900 text-white font-black rounded-xl text-sm shadow-md transition-all cursor-pointer"
            >
              Crear nueva revisión 🔄
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          
          {/* 🔥 NUEVO: Manejo por si los filtros vacían ambas listas */}
          {obligatorios.length === 0 && opcionales.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center text-slate-500 border border-slate-100 shadow-sm">
              🤷‍♂️ No se encontraron artículos que coincidan con la búsqueda.
            </div>
          ) : (
            <>
              {obligatorios.length > 0 && (
                <div>
                  <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3 px-1 flex justify-between">
                    <span>🚨 Productos Obligatorios</span>
                    <span className="bg-slate-100 text-slate-600 px-2 rounded font-black">{obligatorios.length}</span>
                  </h3>
                  <div className="space-y-2.5">
                    {obligatorios.map(renderTarjetaProducto)}
                  </div>
                </div>
              )}

              {opcionales.length > 0 && (
                <div className="pt-2">
                  <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3 px-1 flex justify-between">
                    <span>🍪 Productos Opcionales</span>
                    <span className="bg-slate-100 text-slate-600 px-2 rounded font-black">{opcionales.length}</span>
                  </h3>
                  <div className="space-y-2.5">
                    {opcionales.map(renderTarjetaProducto)}
                  </div>
                </div>
              )}
            </>
          )}

        </div>
      )}

      {/* MODAL DE REPOSICIÓN */}
      {modalAbierto && itemSeleccionado && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0" onClick={() => setModalAbierto(false)}></div>
          <div className="relative w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-6 shadow-2xl z-10 border border-slate-100">
            <div className="w-12 h-1 bg-slate-200 rounded-full mx-auto mb-4 sm:hidden"></div>
            
            <div className="flex justify-between items-start mb-4">
              <h3 className="text-base font-black text-slate-800 tracking-tight mt-1 truncate max-w-[90%]">
                Agregar: {itemSeleccionado.productoNombre}
              </h3>
              <button onClick={() => setModalAbierto(false)} className="text-slate-400 text-lg font-bold p-1">✕</button>
            </div>

            <p className="text-[11px] font-bold text-slate-400 bg-slate-50 p-2 rounded-lg mb-4 border border-slate-100">
              📊 Meta Ideal configurada: <span className="text-blue-600">{itemSeleccionado.stockIdeal} {itemSeleccionado.unidadMedida}</span>
            </p>

            <form onSubmit={guardarReposicion} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 px-1">
                  1. Existencia Actual en Despensa
                </label>
                <div className="relative flex items-center">
                  <input
                    type="number"
                    step="any"
                    required
                    min="0"
                    value={existenciaInput}
                    onChange={(e) => handleExistenciaChange(e.target.value, itemSeleccionado)}
                    onFocus={() => {
                      if (existenciaInput === '0') setExistenciaInput('')
                    }}
                    onBlur={() => {
                      if (existenciaInput === '') handleExistenciaChange('0', itemSeleccionado)
                    }}
                    placeholder="0"
                    className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 focus:border-blue-500 rounded-xl text-sm font-bold text-slate-800 outline-none pr-16 transition-all"
                  />
                  <span className="absolute right-4 font-black text-slate-400 text-xs uppercase">
                    {itemSeleccionado.unidadMedida}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 px-1">
                  2. ¿Cuánto quieres comprar? (Sugerido)
                </label>
                <div className="relative flex items-center">
                  <input
                    type="number"
                    step="any"
                    required
                    min="0.1"
                    value={compraInput}
                    onChange={(e) => setCompraInput(e.target.value)}
                    placeholder="Cantidad a pedir"
                    className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 focus:border-blue-500 rounded-xl text-sm font-bold text-slate-800 outline-none pr-16 transition-all"
                  />
                  <span className="absolute right-4 font-black text-slate-400 text-xs uppercase">
                    {itemSeleccionado.unidadMedida}
                  </span>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button 
                  type="button" 
                  onClick={() => setModalAbierto(false)} 
                  className="flex-1 py-3 bg-slate-100 text-slate-600 font-bold rounded-xl text-xs"
                >
                  Cancelar
                </button>
                <button 
                  type="submit" 
                  disabled={procesandoId === itemSeleccionado.id} 
                  className="flex-1 py-3 bg-slate-800 text-white font-black rounded-xl text-xs flex items-center justify-center"
                >
                  {procesandoId === itemSeleccionado.id ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    'Confirmar'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  )
}

export default HacerLista