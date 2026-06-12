import React, { useState, useEffect } from 'react';
import { API_URL } from './config'

function CrearProducto() {
  const [categorias, setCategorias] = useState([]);
  const [supermercados, setSupermercados] = useState([]);
  const [cargandoDatos, setCargandoDatos] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  const [formData, setFormData] = useState({
    nombre: '',
    stockIdeal: '',
    stockMinimoSugerido: '',
    unidadMedida: 'UND',
    ordenUbicacion: 0, // 🔥 Se inicializa en 0 por defecto
    categoriaId: '',
    supermercadoId: '',
    obligatorio: true
  });

  useEffect(() => {
    const cargarListas = async () => {
      try {
        const token = localStorage.getItem('token');
        const headers = { 'Authorization': `Bearer ${token}` };

        // Cargamos categorías y supermercados al mismo tiempo
        const [resCat, resSup] = await Promise.all([
          fetch(`${API_URL}/api/v1/inventario/categorias`, { headers }),
          fetch(`${API_URL}/api/v1/inventario/supermercados`, { headers })
        ]);

        if (resCat.ok) setCategorias(await resCat.json());
        if (resSup.ok) setSupermercados(await resSup.json());
      } catch (error) {
        console.error('Error al cargar selectores:', error);
      } finally {
        setCargandoDatos(false);
      }
    };
    cargarListas();
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setMensaje({ tipo: '', texto: '' });

    try {
      const token = localStorage.getItem('token');
      const respuesta = await fetch('${API_URL}/api/v1/inventario/productos', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      if (!respuesta.ok) throw new Error('Error al guardar el producto');

      setMensaje({ tipo: 'exito', texto: '¡Producto creado exitosamente!' });
      
      // Limpiamos el formulario (dejamos los selectores y unidad por defecto, y orden en 0)
      setFormData(prev => ({
        ...prev, nombre: '', stockIdeal: '', stockMinimoSugerido: '', ordenUbicacion: 0, obligatorio: true
      }));

      // Ocultar mensaje de éxito después de 3 segundos
      setTimeout(() => setMensaje({ tipo: '', texto: '' }), 3000);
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

  return (
    <div className="w-full max-w-2xl mx-auto px-4 py-6 pb-24">
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        
        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center text-2xl shadow-inner">
            📦
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-800 tracking-tight">Nuevo Producto</h2>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Añadir al inventario</p>
          </div>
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

          {/* Fila de Selectores Técnicos (Orden de ruta removido) */}
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 px-1">Medida</label>
              <select name="unidadMedida" required value={formData.unidadMedida} onChange={handleChange}
                className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 focus:border-blue-500 rounded-xl text-sm font-bold text-slate-800 outline-none transition-all">
                <option value="UND">Unidades (UND)</option>
                <option value="LB">Libras (LB)</option>
                <option value="LT">Litros (LT)</option>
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

          <button type="submit" disabled={guardando} className="w-full py-4 mt-4 bg-slate-800 hover:bg-slate-900 active:scale-[0.98] text-white font-black rounded-xl text-sm shadow-md transition-all flex justify-center">
            {guardando ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : 'Guardar Producto'}
          </button>
        </form>

      </div>
    </div>
  );
}

export default CrearProducto;