import React, { useState, useEffect } from 'react'
import { API_URL } from './config'

function ListaMercado() {
  const [supermercados, setSupermercados] = useState([])
  const [cargando, setCargando] = useState(true)
  const [colapsados, setColapsados] = useState({})
  const [modalAgregarAbierto, setModalAgregarAbierto] = useState(false)
  const [productosDisponibles, setProductosDisponibles] = useState([])
  const [productoSeleccionadoId, setProductoSeleccionadoId] = useState('')
  const [cantidadInput, setCantidadInput] = useState('')
  const [guardandoManual, setGuardandoManual] = useState(false)

  // Estados para el buscador dinámico
  const [busqueda, setBusqueda] = useState('')
  const [mostrarBuscador, setMostrarBuscador] = useState(false)

  const obtenerListaActiva = async () => {
    try {
      const token = localStorage.getItem('token')
      const respuesta = await fetch(`${API_URL}/api/v1/inventario/lista-mercado/activa`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        cache: 'no-store'
      })
      
      if (!respuesta.ok) {
        setSupermercados([])
        return
      }
      
      const data = await respuesta.json()
      let datosAgrupados = []
      
      // Mantenemos la estructura: Supermercados -> Categorías -> Items
      if (data && data.supermercados && Array.isArray(data.supermercados)) {
        data.supermercados.forEach(sup => {
          let categoriasDelSuper = []

          if (sup.categorias && Array.isArray(sup.categorias)) {
            sup.categorias.forEach(categoria => {
              let itemsDeCategoria = []

              if (categoria.items && Array.isArray(categoria.items)) {
                categoria.items.forEach(item => {
                  itemsDeCategoria.push({
                    id: item.id || item.itemId, 
                    nombre: item.nombre || item.productoNombre,
                    cantidad: item.cantidadSugerida || item.cantidad,
                    unidad: item.unidadMedida || 'UND',
                    comprado: item.comprado ?? item.comprado_en_super ?? item.compradoEnSuper ?? false,
                    ordenSupermercado: item.ordenSupermercado
                  })
                })
              }

              if (itemsDeCategoria.length > 0) {
                // Ordenar comprados y orden preferido
                itemsDeCategoria.sort((a, b) => {
                  if (a.comprado !== b.comprado) {
                    return a.comprado - b.comprado;
                  }
                  return (a.ordenSupermercado || 0) - (b.ordenSupermercado || 0);
                });

                categoriasDelSuper.push({
                  categoriaNombre: categoria.categoriaNombre || 'Sin Categoría',
                  items: itemsDeCategoria
                })
              }
            })
          }

          if (categoriasDelSuper.length > 0) {
            datosAgrupados.push({
              nombreSupermercado: sup.supermercadoNombre,
              categorias: categoriasDelSuper
            })
          }
        })
      }
      
      setSupermercados(datosAgrupados)
    } catch (err) {
      setSupermercados([])
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    obtenerListaActiva()

    let wsUrl;
    if (API_URL) {
      wsUrl = API_URL.replace(/^http/, 'ws') + '/ws/updates';
    } else if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      wsUrl = 'ws://localhost:8080/ws/updates';
    } else {
      const protocolo = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      wsUrl = `${protocolo}//${window.location.host}/ws/updates`;
    }
    
    console.log("Conectando WebSocket de Mercado en:", wsUrl);
    const socket = new WebSocket(wsUrl)
    socket.onmessage = (event) => {
      if (event.data === 'refresh-lista') {
        obtenerListaActiva()
      }
    }
    return () => {
      socket.close()
    }
  }, [])

  const abrirModalAgregar = async () => {
    try {
      const token = localStorage.getItem('token')
      const respuesta = await fetch(`${API_URL}/api/v1/inventario/lista-mercado/productos-disponibles`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      if (respuesta.ok) {
        const data = await respuesta.json()
        const productosOrdenados = data.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''))
        setProductosDisponibles(productosOrdenados)
        setModalAgregarAbierto(true)
      }
    } catch (err) {
      console.error(err)
    }
  }

  const guardarProductoManual = async (e) => {
    e.preventDefault()
    if (!productoSeleccionadoId || !cantidadInput || isNaN(cantidadInput)) return
    
    setGuardandoManual(true)
    try {
      const token = localStorage.getItem('token')
      const respuesta = await fetch(
        `${API_URL}/api/v1/inventario/lista-mercado/items/manual?productoId=${productoSeleccionadoId}&cantidad=${cantidadInput}`,
        {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` }
        }
      )
      if (respuesta.ok) {
        setModalAgregarAbierto(false)
        setProductoSeleccionadoId('')
        setCantidadInput('')
        obtenerListaActiva()
      }
    } catch (err) {
      console.error(err)
    } finally {
      setGuardandoManual(false)
    }
  }

  const alternarComprado = async (id, estadoActual) => {
    const nuevoEstado = !estadoActual
    
    // Actualización optimista respetando las categorías
    setSupermercados(prev => 
      prev.map(sup => {
        const nuevasCategorias = sup.categorias.map(cat => {
          const itemsModificados = cat.items.map(item => 
            item.id === id ? { ...item, comprado: nuevoEstado } : item
          )
          itemsModificados.sort((a, b) => {
            if (a.comprado !== b.comprado) {
              return a.comprado - b.comprado;
            }
            return (a.ordenSupermercado || 0) - (b.ordenSupermercado || 0);
          })
          return { ...cat, items: itemsModificados }
        })
        return { ...sup, categorias: nuevasCategorias }
      })
    )
    
    try {
      const token = localStorage.getItem('token')
      await fetch(`${API_URL}/api/v1/inventario/lista-mercado/items/${id}/comprado?comprado=${nuevoEstado}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
    } catch (err) {
      console.error(err)
    }
  }

  const cambiarCantidad = async (id, nuevaCantidad) => {
    if (nuevaCantidad <= 0) {
      const confirmar = window.confirm("¿Deseas eliminar este producto de tu lista de mercado?");
      if (!confirmar) return;
    }

    setSupermercados(prev => 
      prev.map(sup => {
        const nuevasCategorias = sup.categorias.map(cat => {
          let itemsModificados = cat.items.map(item => 
            item.id === id ? { ...item, cantidad: nuevaCantidad } : item
          );
          if (nuevaCantidad <= 0) {
            itemsModificados = itemsModificados.filter(item => item.id !== id);
          }
          return { ...cat, items: itemsModificados };
        }).filter(cat => cat.items.length > 0);
        return { ...sup, categorias: nuevasCategorias };
      }).filter(sup => sup.categorias.length > 0)
    );

    try {
      const token = localStorage.getItem('token');
      const respuesta = await fetch(`${API_URL}/api/v1/inventario/lista-mercado/items/${id}/cantidad?cantidad=${nuevaCantidad}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      if (!respuesta.ok) {
        obtenerListaActiva();
      }
    } catch (err) {
      console.error("Error al actualizar cantidad:", err);
      obtenerListaActiva();
    }
  };

  const procesarAccionLista = async (endpoint) => {
    try {
      const token = localStorage.getItem('token')
      const respuesta = await fetch(`${API_URL}/api/v1/inventario/lista-mercado/${endpoint}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      if (respuesta.ok) {
        setSupermercados([])
      }
    } catch (err) {
      console.error(err)
    }
  }

  const toggleSeccion = (nombre) => {
    setColapsados(prev => ({ ...prev, [nombre]: !prev[nombre] }))
  }

  // Actualización de contadores para doble nivel de anidación
  const totalProductos = supermercados.reduce((acc, sup) => 
    acc + sup.categorias.reduce((catAcc, cat) => catAcc + cat.items.length, 0), 0)
    
  const totalComprados = supermercados.reduce((acc, sup) => 
    acc + sup.categorias.reduce((catAcc, cat) => catAcc + cat.items.filter(i => i.comprado).length, 0), 0)

  const prodSeleccionado = productosDisponibles.find(p => p.id === parseInt(productoSeleccionadoId, 10))

  if (cargando) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    )
  }

  // Filtrado seguro manejando Categorías anidadas
  const supermercadosFiltrados = supermercados.map(sup => {
    const categoriasFiltradas = sup.categorias.map(cat => {
      const itemsFiltrados = cat.items.filter(item => 
        (item.nombre || '').toLowerCase().includes(busqueda.toLowerCase()) ||
        (cat.categoriaNombre || '').toLowerCase().includes(busqueda.toLowerCase())
      );
      return { ...cat, items: itemsFiltrados };
    }).filter(cat => cat.items.length > 0);
    return { ...sup, categorias: categoriasFiltradas };
  }).filter(sup => sup.categorias.length > 0);

  return (
    <div className="w-full max-w-2xl mx-auto px-2 sm:px-4 py-6">
      
      {/* ENCABEZADO PRINCIPAL DE LA LISTA */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 mb-5 flex flex-col gap-3 relative z-10">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-lg font-black text-slate-800 tracking-tight flex items-center gap-1.5">
              🛒 Lista Activa
            </h2>
            <p className="text-[11px] font-bold text-slate-400 mt-0.5 uppercase tracking-wider">
              {totalComprados} de {totalProductos} en el carrito
            </p>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={abrirModalAgregar}
              className="w-10 h-10 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white rounded-xl shadow-md transition-all flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Agregar Producto"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 stroke-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            </button>
            <button
              onClick={() => {
                setMostrarBuscador(!mostrarBuscador);
                if (mostrarBuscador) setBusqueda('');
              }}
              className={`w-10 h-10 flex items-center justify-center rounded-xl border font-bold transition-all active:scale-95 cursor-pointer ${
                mostrarBuscador 
                  ? 'bg-blue-50 border-blue-200 text-blue-600 shadow-inner' 
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
              title="Buscar en la lista"
            >
              🔍
            </button>
          </div>
        </div>

        {/* Campo de texto desplegable */}
        {mostrarBuscador && (
          <div className="relative flex items-center animate-slide-up mt-1">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              autoFocus
              placeholder="Buscar producto por nombre o categoría..."
              className="w-full px-4 py-2.5 bg-slate-50 border-2 border-slate-200 focus:border-blue-500 rounded-xl text-sm font-semibold text-slate-700 outline-none transition-all pr-10"
            />
            <button 
              onClick={() => { setBusqueda(''); setMostrarBuscador(false); }}
              className="absolute right-3.5 text-slate-400 hover:text-slate-600 text-xs font-black p-1 cursor-pointer"
            >
              ✖
            </button>
          </div>
        )}

        {supermercados.length > 0 && (
          <div className="flex gap-2 pt-3 border-t border-slate-100">
            <button
              onClick={() => {
                if(window.confirm("¿Seguro que deseas cancelar toda la lista?")) procesarAccionLista('cancelar');
              }}
              className="flex-1 py-2.5 bg-rose-50 text-rose-600 font-bold rounded-xl text-xs transition-all active:bg-rose-100 border border-rose-100"
            >
              Cancelar Lista 🗑️
            </button>
            <button
              onClick={() => procesarAccionLista('finalizar')}
              className="flex-1 py-2.5 bg-emerald-50 text-emerald-700 font-bold rounded-xl text-xs transition-all active:bg-emerald-100 border border-emerald-100"
            >
              Finalizar Compra ✅
            </button>
          </div>
        )}
      </div>

      {supermercados.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center text-slate-500 border border-slate-100 shadow-sm">
          <span className="text-4xl block mb-2">🎈</span>
          <p className="text-lg font-bold text-slate-700">No hay compras programadas</p>
        </div>
      ) : supermercadosFiltrados.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center text-slate-500 border border-slate-100 shadow-sm">
          🤷‍♂️ No se encontraron artículos que coincidan con la búsqueda.
        </div>
      ) : (
        supermercadosFiltrados.map((sup) => {
          // Ajustamos conteos específicos para este supermercado iterando categorías
          const totalItemsSuper = sup.categorias.reduce((acc, cat) => acc + cat.items.length, 0);
          const compradosEnEsteSuper = sup.categorias.reduce((acc, cat) => acc + cat.items.filter(i => i.comprado).length, 0);
          const estaOculto = colapsados[sup.nombreSupermercado] || false;

          return (
            <div key={sup.nombreSupermercado} className="mb-6">
              <h3 
                onClick={() => toggleSeccion(sup.nombreSupermercado)}
                className="text-sm font-black text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between px-2 cursor-pointer select-none hover:opacity-80 transition-all"
              >
                <span className="flex items-center gap-2 text-slate-700 font-extrabold normal-case text-base">
                  🏪 {sup.nombreSupermercado} <span className="text-xs text-slate-400">{estaOculto ? '▶' : '▼'}</span>
                </span>
                <span className="text-xs font-bold bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full">
                  {compradosEnEsteSuper} de {totalItemsSuper}
                </span>
              </h3>

              {!estaOculto && (
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden transition-all">
                  {sup.categorias.map((cat, index) => (
                    <div key={cat.categoriaNombre} className={index > 0 ? "border-t border-slate-200/60" : ""}>
                      
                      {/* Título de la Categoría */}
                      <div className="bg-slate-50/50 px-4 py-2 border-b border-slate-100">
                        <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                          🏷️ {cat.categoriaNombre}
                        </h4>
                      </div>

                      {/* Lista de Items de la Categoría */}
                      <ul className="divide-y divide-slate-100">
                        {cat.items.map((producto) => (
                          <li 
                            key={producto.id}
                            onClick={() => alternarComprado(producto.id, producto.comprado)}
                            className={`flex items-center justify-between p-4 cursor-pointer select-none transition-all duration-150 ${
                              producto.comprado ? 'bg-slate-50/70' : 'hover:bg-blue-50/30'
                            }`}
                          >
                            <div className="flex items-center gap-4 min-w-0">
                              <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                                producto.comprado ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 bg-white'
                              }`}>
                                {producto.comprado && (
                                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 stroke-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                  </svg>
                                )}
                              </div>
                              
                              <div className="min-w-0">
                                <p className={`font-semibold tracking-tight truncate text-slate-800 ${
                                  producto.comprado ? 'line-through text-slate-400 font-normal' : ''
                                }`}>
                                  {producto.nombre}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => cambiarCantidad(producto.id, producto.cantidad - 1)}
                                className="w-7 h-7 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-bold rounded-lg flex items-center justify-center text-sm shadow-sm border border-slate-200/60 transition-all cursor-pointer"
                              >
                                -
                              </button>
                              
                              <div className="px-2.5 py-1 rounded-xl text-xs font-black bg-blue-50 text-blue-700 min-w-[55px] text-center">
                                {producto.cantidad} {producto.unidad}
                              </div>

                              <button
                                onClick={() => cambiarCantidad(producto.id, producto.cantidad + 1)}
                                className="w-7 h-7 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-bold rounded-lg flex items-center justify-center text-sm shadow-sm border border-slate-200/60 transition-all cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>

                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })
      )}

      {/* MODAL DE AGREGAR PRODUCTO MANUAL */}
      {modalAgregarAbierto && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0" onClick={() => setModalAgregarAbierto(false)}></div>
          <div className="relative w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-6 shadow-2xl z-10 border border-slate-100">
            <div className="w-12 h-1 bg-slate-200 rounded-full mx-auto mb-4 sm:hidden"></div>
            
            <div className="flex justify-between items-start mb-4">
              <h3 className="text-lg font-black text-slate-800 tracking-tight">Agregar a la lista</h3>
              <button onClick={() => setModalAgregarAbierto(false)} className="text-slate-400 text-lg font-bold p-1">✖</button>
            </div>

            <form onSubmit={guardarProductoManual} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 px-1">Producto</label>
                <select
                  required
                  value={productoSeleccionadoId}
                  onChange={(e) => setProductoSeleccionadoId(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 focus:border-blue-500 rounded-xl text-sm font-bold text-slate-800 outline-none transition-all"
                >
                  <option value="">Selecciona un producto...</option>
                  {productosDisponibles.map(p => (
                    <option key={p.id} value={p.id}>{p.nombre}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 px-1">Cantidad</label>
                <div className="relative flex items-center">
                  <input
                    type="number"
                    step="any"
                    required
                    value={cantidadInput}
                    onChange={(e) => setCantidadInput(e.target.value)}
                    placeholder="Cantidad a comprar"
                    className="w-full px-4 py-3.5 bg-slate-50 border-2 border-slate-200 focus:border-blue-500 rounded-xl text-base font-bold text-slate-800 outline-none pr-16 transition-all"
                  />
                  <span className="absolute right-4 font-black text-slate-400 text-xs uppercase">
                    {prodSeleccionado ? prodSeleccionado.unidadMedida : ''}
                  </span>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button 
                  type="button" 
                  onClick={() => setModalAgregarAbierto(false)}
                  className="flex-1 py-3 bg-slate-100 text-slate-600 font-bold rounded-xl text-xs"
                >
                  Cancelar
                </button>
                <button 
                  type="submit" 
                  disabled={guardandoManual}
                  className="flex-1 py-3 bg-slate-800 text-white font-black rounded-xl text-xs flex items-center justify-center"
                >
                  {guardandoManual ? (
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

export default ListaMercado