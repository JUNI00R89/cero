// Precios de referencia de mercado — SOLO informativo, nunca una
// recomendación de inversión. Usa la API pública de CoinGecko (gratuita,
// sin necesidad de clave) para un puñado fijo de criptomonedas grandes.
//
// A propósito no se guarda en caché: si no hay internet, esta sección
// simplemente no se muestra (ver useConexion.js) en vez de mostrar un
// precio viejo disfrazado de actual.
const ACTIVOS = [
  { id: 'bitcoin',  simbolo: 'BTC', nombre: 'Bitcoin' },
  { id: 'ethereum', simbolo: 'ETH', nombre: 'Ethereum' },
  { id: 'solana',   simbolo: 'SOL', nombre: 'Solana' },
];

const IDS = ACTIVOS.map((a) => a.id).join(',');
const URL = `https://api.coingecko.com/api/v3/simple/price?ids=${IDS}&vs_currencies=usd&include_24hr_change=true`;

export async function obtenerPreciosMercado() {
  const response = await fetch(URL);
  if (!response.ok) throw new Error('No se pudo obtener el precio del mercado');
  const data = await response.json();

  return ACTIVOS.map((activo) => {
    const info = data[activo.id];
    if (!info || typeof info.usd !== 'number') return null;
    return {
      ...activo,
      precioUsd: info.usd,
      cambio24h: info.usd_24h_change ?? 0,
    };
  }).filter(Boolean);
}