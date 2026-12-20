// Arma el JSX de cada widget con sus datos al día. Lo usan el task handler
// de Android (widget-task-handler.js, cuando el sistema pide redibujar) y la
// app (AgregarTransaccionScreen, para refrescar al instante tras guardar),
// así los dos siempre dibujan exactamente lo mismo.
import React from 'react';
import { GastadoHoyWidget } from './GastadoHoyWidget';
import { ConsejoSemanaWidget } from './ConsejoSemanaWidget';
import { calcularDatosWidget } from '../utils/widgetData';
import { obtenerConsejos } from '../services/recomendaciones';

export const WIDGETS = { GASTADO_HOY: 'GastadoHoy', CONSEJO_SEMANA: 'ConsejoSemana' };

// `info` es opcional: el resultado de calcularDatosWidget() si ya se tiene.
export async function renderizarWidget(nombre, info) {
  const datos = info ?? (await calcularDatosWidget());

  if (nombre === WIDGETS.CONSEJO_SEMANA) {
    let consejo = null;
    try {
      consejo = (await obtenerConsejos())[0] ?? null;
    } catch (e) {
      console.log('No se pudo calcular el consejo para el widget:', e.message);
    }
    return <ConsejoSemanaWidget consejo={consejo} colorAcento={datos.colorAcento} />;
  }

  return (
    <GastadoHoyWidget
      monto={datos.total}
      diaLabel={datos.diaLabel}
      progresoSemana={datos.progresoSemana}
      colorAcento={datos.colorAcento}
    />
  );
}
