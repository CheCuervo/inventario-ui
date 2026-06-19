import React, { useState, useEffect } from 'react';
import { API_URL } from './config'

function CrearProducto() {
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [supermercados, setSupermercados] = useState([]);
  const [cargandoDatos, setCargandoDatos] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });
  
  // Estados de control para vistas y filtros
  const [modo, setModo] = useState('lista'); // 'lista' | 'crear' | 'editar'
  const [busqueda, setBusqueda] = useState('');
  const [mostrarBuscador, setMostrarBuscador] = useState(false);

  const [formData, setFormData] = useState({
    id: null,
    nombre: '',
    stockIdeal: '',
    stockMinimoSugerido: '',
    unidadMedida: 'UND',
    categoriaId: '',
    supermercadoId: '',
    obligatorio: true
  });

  const cargarTodo = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers = { 'Authorization': `Bearer ${token}` };

      const [resCat, resSup, resProd] = await Promise.all([
        fetch(`${API_URL}/api/v1/inventario/categorias`, { headers }),
        fetch(`${API_URL}/api/v1/inventario/supermercados`, { headers }),
        fetch(`${API_URL}/api/v1/inventario/productos`, { headers })
      ]);

      if (resCat.ok) setCategorias(await resCat.json());
      if (resSup.ok) setSupermercados(await resSup.json());
      if (resProd.ok) setProductos(await resProd.json());
    } catch (error) {
      console.error('Error al cargar datos del panel:', error);
    } finally {
      setCargandoDatos(false);
    }
  };

  useEffect(() => {
    cargarTodo();
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const iniciarCreacion = () => {
    setFormData({
      id: null,
      nombre: '',
      stockIdeal: '',
      stockMinimoSugerido: '',
      unidadMedida: 'UND',
      categoriaId: '',
      supermercadoId: '',
      obligatorio: true
    });
    setMensaje({ tipo: '', texto: '' });
    setModo('crear');
  };

  const iniciarEdicion = (producto) => {
    setFormData({
      id: producto.id,
      nombre: producto.nombre,
      stockIdeal: producto.stockIdeal,
      stockMinimoSugerido: producto.stockMinimoSugerido,
      unidadMedida: producto.unidadMedida || 'UND',
      categoriaId: producto.categoriaId,
      supermercadoId: producto.supermercadoId,
      obligatorio: producto.obligatorio ?? true
    });
    setMensaje({ tipo: '', texto: '' });
    setModo('editar');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setMensaje({ tipo: '', texto: '' });

    const esEdicion = modo === 'editar';
    const url = esEdicion 
      ? `${API_URL}/api/v1/inventario/productos/${formData.id}`
      : `${API_URL}/api/v1/inventario/productos`;
      
    const metodo = esEdicion ? 'PUT' : 'POST';

    // 🔥 AJUSTE: Construimos un payload limpio, excluyendo el 'id' (ya va en la URL) 
    // y asegurando que los valores numéricos se envíen como Numbers y no como Strings
    const payload = {
      nombre: formData.nombre,
      stockIdeal: Number(formData.stockIdeal),
      stockMinimoSugerido: Number(formData.stockMinimoSugerido),
      unidadMedida: formData.unidadMedida,
      categoriaId: Number(formData.categoriaId),
      supermercadoId: Number(formData.supermercadoId),
      obligatorio: formData.obligatorio
    };

    try {
      const token = localStorage.getItem('token');
      const respuesta = await fetch(url, {
        method: metodo,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!respuesta.ok) {
        let errorMsg = `Error al ${esEdicion ? 'actualizar' : 'crear'} el producto`;
        try {
          const errData = await respuesta.json();
          if (errData.message) errorMsg = errData.message;
        } catch (e) { /* Si no es JSON, mantenemos el mensaje por defecto */ }
        throw new Error(errorMsg);
      }

      setMensaje({ 
        tipo: 'exito', 
        texto: esEdicion ? '¡Producto actualizado exitosamente!' : '¡Producto creado exitosamente!' 
      });
      
      await cargarTodo(); // Recarga la lista de productos
      
      setTimeout(() => {
        setModo('lista');
        setMensaje({ tipo: '', texto: '' });
      }, 1500);

    } catch (error) {
      setMensaje({ tipo: 'error', texto: error.message });
    } finally {
      setGuardando(false);
    }
  };

  if (cargandoDatos) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // Filtrado y agrupación por categoría
  const productosFiltrados = productos.filter(p => 
    p.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
    p.categoriaNombre.toLowerCase().includes(busqueda.toLowerCase()) ||
    p.supermercadoNombre.toLowerCase().includes(busqueda.toLowerCase())
  );

  const productosAgrupados = productosFiltrados.reduce((acc, prod) => {
    const categoria = prod.categoriaNombre || 'Sin Categoría';
    if (!acc[categoria]) acc[categoria] = [];
    acc[categoria].push(prod);
    return acc;
  }, {});

  return (
    <div className="w-full max-w-2xl mx-auto px-2 sm:px-4 py-6 pb-24">
      
      {/* 1. MODO CATÁLOGO / LISTA DE PRODUCTOS */}
      {modo === 'lista' && (
        <div className="space-y-4">
          
          {/* Encabezado Principal de la Lista */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 flex justify-between items-center">
            <div>
              <h2 className="text-lg font-black text-slate-800 tracking-tight flex items-center gap-1.5">
                📦 Catálogo de Productos
              </h2>
              <p className="text-[11px] font-bold text-slate-400 mt-0.5 uppercase tracking-wider">
                {productos.length} artículos registrados
              </p>
            </div>
            
            {/* Contenedor de Botones de Acción */}
            <div className="flex items-center gap-2">
              {/* 🔥 CORREGIDO: Cuadro azul con el diseño de más en SVG blanco unificado */}
              <button
                onClick={iniciarCreacion}
                className="w-10 h-10 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white rounded-xl shadow-md transition-all flex items-center justify-center shrink-0 cursor-pointer"
                title="Crear nuevo producto"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 stroke-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
              </button>

              {/* Botón de Lupa al extremo derecho */}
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
                title="Buscar productos"
              >
                🔍
              </button>
            </div>
          </div>

          {/* Buscador Dinámico Condicional */}
          {mostrarBuscador && (
            <div className="relative flex items-center animate-slide-up">
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                autoFocus
                placeholder="Buscar por nombre, categoría o súper..."
                className="w-full px-4 py-3 bg-white border-2 border-slate-200 focus:border-blue-500 rounded-xl text-sm font-semibold text-slate-700 outline-none shadow-sm transition-all pr-10"
              />
              <button 
                onClick={() => { setBusqueda(''); setMostrarBuscador(false); }}
                className="absolute right-3.5 text-slate-400 hover:text-slate-600 text-xs font-black p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* Renderizado de Productos Agrupados */}
          {Object.keys(productosAgrupados).length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center text-slate-500 border border-slate-100 shadow-sm">
              🤷‍♂️ No se encontraron productos coincidentes.
            </div>
          ) : (
            Object.entries(productosAgrupados).map(([catNombre, itemsCat]) => (
              <div key={catNombre} className="space-y-2">
                <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest px-2 pt-2">
                  🏷️ {catNombre}
                </h3>
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden divide-y divide-slate-100">
                  {itemsCat.map((p) => (
                    <div key={p.id} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50/50 transition-all">
                      <div className="min-w-0 flex-1">
                        <h4 className="font-bold text-slate-800 text-[15px] truncate">{p.nombre}</h4>
                        <div className="flex flex-wrap items-center gap-x-2 text-[10px] font-bold text-slate-400 mt-0.5 uppercase tracking-wider">
                          <span className="text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded font-bold">{p.supermercadoNombre}</span>
                          <span>Ideal: {p.stockIdeal} {p.unidadMedida}</span>
                          {p.obligatorio && <span className="text-amber-600 bg-amber-50 px-1 rounded font-black">🚨 Obligatorio</span>}
                        </div>
                      </div>
                      
                      <button
                        onClick={() => iniciarEdicion(p)}
                        className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-extrabold rounded-xl text-xs shadow-sm transition-all cursor-pointer border border-slate-200/40"
                      >
                        Editar ✏️
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 2. MODO FORMULARIO: CREAR O EDITAR PRODUCTO */}
      {(modo === 'crear' || modo === 'editar') && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 animate-fade-in">
          
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center text-xl shadow-inner">
                {modo === 'editar' ? '✏️' : '📦'}
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-800 tracking-tight">
                  {modo === 'editar' ? 'Editar Producto' : 'Productos'}
                </h2>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {modo === 'editar' ? 'Modificar datos del catálogo' : 'Añadir al catálogo de la despensa'}
                </p>
              </div>
            </div>

            <button
              onClick={() => setModo('lista')}
              className="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl text-xs transition-all cursor-pointer"
            >
              ← Volver
            </button>
          </div>

          {mensaje.texto && (
            <div className={`p-4 rounded-xl text-sm font-bold mb-6 border ${
              mensaje.tipo === 'exito' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-rose-50 text-rose-700 border-rose-100'
            }`}>
              {mensaje.tipo === 'exito' ? '✅ ' : '⚠️ '} {mensaje.texto}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Nombre */}
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 px-1">Nombre del producto</label>
              <input type="text" name="nombre" required value={formData.nombre} onChange={handleChange} placeholder="Ej. Arroz, Leche, Jabón..."
                className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 focus:border-blue-500 rounded-xl text-sm font-bold text-slate-800 outline-none transition-all"
              />
            </div>

            {/* Fila de Stocks */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 px-1">Meta Ideal</label>
                <input type="number" name="stockIdeal" step="any" required min="0.1" value={formData.stockIdeal} onChange={handleChange} placeholder="Ej: 5"
                  className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 focus:border-blue-500 rounded-xl text-sm font-bold text-slate-800 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 px-1">Min. Sugerido</label>
                <input type="number" name="stockMinimoSugerido" step="any" required min="0" value={formData.stockMinimoSugerido} onChange={handleChange} placeholder="Ej: 2"
                  className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 focus:border-blue-500 rounded-xl text-sm font-bold text-slate-800 outline-none transition-all"
                />
              </div>
            </div>

            {/* Fila de Selectores Técnicos */}
            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 px-1">Medida</label>
                <select name="unidadMedida" required value={formData.unidadMedida} onChange={handleChange}
                  className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 focus:border-blue-500 rounded-xl text-sm font-bold text-slate-800 outline-none transition-all">
                  <option value="UND">Unidades (UND)</option>
                  <option value="LB">Libras (LB)</option>
                  <option value="LT">Litros (LT)</option>
                  <option value="PKG">Paquetes (PKG)</option>
                </select>
              </div>
            </div>

            {/* Fila de Ubicación */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 px-1">Categoría</label>
                <select name="categoriaId" required value={formData.categoriaId} onChange={handleChange}
                  className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 focus:border-blue-500 rounded-xl text-sm font-bold text-slate-800 outline-none transition-all">
                  <option value="">Seleccione...</option>
                  {categorias.map(c => (<option key={c.id} value={c.id}>{c.nombre}</option>))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 px-1">Supermercado</label>
                <select name="supermercadoId" required value={formData.supermercadoId} onChange={handleChange}
                  className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 focus:border-blue-500 rounded-xl text-sm font-bold text-slate-800 outline-none transition-all">
                  <option value="">Seleccione...</option>
                  {supermercados.map(s => (<option key={s.id} value={s.id}>{s.nombre}</option>))}
                </select>
              </div>
            </div>

            {/* Checkbox Obligatorio */}
            <div className="flex items-center gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl mt-2 cursor-pointer" onClick={() => setFormData(prev => ({ ...prev, obligatorio: !prev.obligatorio }))}>
              <div className={`w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all ${formData.obligatorio ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-300'}`}>
                {formData.obligatorio && (
                  <svg className="w-4 h-4 stroke-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                )}
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800">Revisión Obligatoria</p>
                <p className="text-[10px] font-medium text-slate-500">¿Este producto siempre debe auditarse?</p>
              </div>
            </div>

            <button type="submit" disabled={guardando} className="w-full py-4 mt-4 bg-slate-800 hover:bg-slate-900 active:scale-[0.98] text-white font-black rounded-xl text-sm shadow-md transition-all flex justify-center cursor-pointer">
              {guardando ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                modo === 'editar' ? 'Guardar Cambios' : 'Guardar Producto'
              )}
            </button>
          </form>

        </div>
      )}

    </div>
  );
}

export default CrearProducto;