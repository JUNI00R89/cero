// Arma el JSX de cada widget con sus datos al día. Lo usan el task handler
// de Android (widget-task-handler.js, cuando el sistema pide redibujar) y la
// app (AgregarTransaccionScreen, para refrescar al instante tras guardar),
// así los dos siempre dibujan exactamente lo mismo.
import React from 'react';
import { Platform } from 'react-native';
import { GastadoHoyWidget } from './GastadoHoyWidget';
import { ConsejoSemanaWidget } from './ConsejoSemanaWidget';
import { calcularDatosWidget } from '../utils/widgetData';
import { obtenerConsejos } from '../services/recomendaciones';
import { cargarMonedaGuardada } from '../utils/moneda';

export const WIDGETS = { GASTADO_HOY: 'GastadoHoy', CONSEJO_SEMANA: 'ConsejoSemana' };

// `info` es opcional: el resultado de calcularDatosWidget() si ya se tiene.
// `widgetInfo` es el que pasa Android (con width/height en dp de esa copia
// del widget); con él el consejo se adapta al tamaño elegido.
export async function renderizarWidget(nombre, info, widgetInfo) {
  const datos = info ?? (await calcularDatosWidget());

  if (nombre === WIDGETS.CONSEJO_SEMANA) {
    let consejo = null;
    try {
      consejo = (await obtenerConsejos())[0] ?? null;
    } catch (e) {
      console.log('No se pudo calcular el consejo para el widget:', e.message);
    }
    return (
      <ConsejoSemanaWidget
        consejo={consejo}
        colorAcento={datos.colorAcento}
        ancho={widgetInfo?.width ?? 0}
        alto={widgetInfo?.height ?? 0}
      />
    );
  }

  return (
    <GastadoHoyWidget
      monto={datos.total}
      diaLabel={datos.diaLabel}
      gastoSemana={datos.gastoSemana}
      limiteSemanal={datos.limiteSemanal}
      colorAcento={datos.colorAcento}
    />
  );
}

// Redibuja ya mismo todas las copias de los widgets que haya en la pantalla
// de inicio, cada una con su tamaño. Se usa al guardar una transacción y al
// abrir la app, para no esperar el ciclo de ~30 min de Android.
export async function refrescarWidgets(info) {
  if (Platform.OS !== 'android') return;
  try {
    const { requestWidgetUpdate } = require('react-native-android-widget');
    // Moneda elegida y sus tasas ya cargadas: al abrir la app esto corre
    // antes de que ThemeContext termine de pedir las tasas.
    await cargarMonedaGuardada();
    const datos = info ?? (await calcularDatosWidget());
    for (const widgetName of Object.values(WIDGETS)) {
      await requestWidgetUpdate({
        widgetName,
        renderWidget: (widgetInfo) => renderizarWidget(widgetName, datos, widgetInfo),
      });
    }
  } catch (e) {
    console.log('No se pudieron refrescar los widgets:', e.message);
  }
}
