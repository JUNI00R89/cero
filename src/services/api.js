import axios from 'axios';

// aplique cambio en la url de la api

const API_URL = 'terrific-art-production-48d9.up.railway.app';

export const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

export const crearTransaccion = (data) => api.post('/transacciones', data);

export const actualizarTransaccion = (id, data) => api.put(`/transacciones/${id}`, data);

export const listarTransacciones = async (usuarioId) => {
  const res = await api.get(`/transacciones/usuario/${usuarioId}`);
  // Si el backend devuelve null, lo convertimos en array vacío
  return { ...res, data: Array.isArray(res.data) ? res.data : [] };
};

export const eliminarTransaccion = (id) => api.delete(`/transacciones/${id}`);