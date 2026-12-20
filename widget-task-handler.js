import { calcularDatosWidget } from './src/utils/widgetData';
import { actualizarNotificacionPermanente } from './src/services/notificaciones';
import { renderizarWidget } from './src/widgets/renderizarWidgets';
import { cargarMonedaGuardada } from './src/utils/moneda';

export async function widgetTaskHandler(props) {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      // Corre sin la app abierta: carga la moneda elegida y las tasas para
      // mostrar los montos igual que en la app.
      await cargarMonedaGuardada();
      const info = await calcularDatosWidget();
      // widgetName dice cuál widget pidió dibujarse: "GastadoHoy" o
      // "ConsejoSemana" (ver app.json).
      props.renderWidget(await renderizarWidget(props.widgetInfo?.widgetName, info, props.widgetInfo));
      // Aprovecha este mismo despertar periódico (cada ~30 min, ver
      // updatePeriodMillis en app.json) para refrescar también la
      // notificación permanente, sin necesitar una tarea en segundo
      // plano aparte. No hace nada si el usuario no la activó en Ajustes.
      await actualizarNotificacionPermanente(info);
      break;
    }
    default:
      break;
  }
}
