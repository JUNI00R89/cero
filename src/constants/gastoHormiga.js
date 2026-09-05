// Umbral (en pesos) bajo el cual un gasto se considera "hormiga" — una
// compra pequeña que por sí sola parece insignificante, pero que suma
// bastante cuando se repite. Compartido entre GastoHormiga.js (resumen
// del mes) y rachas.js (racha de días sin gasto hormiga) para que ambos
// usen exactamente el mismo criterio.
export const UMBRAL_GASTO_HORMIGA = 15000;