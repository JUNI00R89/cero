import React from 'react';
import { GastadoHoyWidget } from './src/widgets/GastadoHoyWidget';
import { calcularDatosWidget } from './src/utils/widgetData';
import { actualizarNotificacionPermanente } from './src/services/notificaciones';

export async function widgetTaskHandler(props) {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      const info = await calcularDatosWidget();
      props.renderWidget(
        <GastadoHoyWidget
          monto={info.total}
          diaLabel={info.diaLabel}
          progresoSemana={info.progresoSemana}
          colorAcento={info.colorAcento}
        />
      );
      // Aprovecha este mismo despertar periódico (cada ~30 min, ver
      // updatePeriodMillis en app.json) para refrescar también la
      // notificación permanente, sin necesitar una tarea en segundo
      // plano aparte. No hace nada si el usuario no la activó en Ajustes.
      await actualizarNotificacionPermanente(info);
      break;
    default:
      break;
  }
}