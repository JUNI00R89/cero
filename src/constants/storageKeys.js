// Única fuente de verdad para los nombres de las keys de AsyncStorage.
//
// NUNCA escribas el string de una key a mano en otro archivo — impórtalo
// de aquí. Esto es lo que garantiza que la app principal, el widget
// (que corre en un proceso/contexto separado) y cualquier pantalla de
// diagnóstico siempre estén leyendo y escribiendo exactamente la misma
// key, sin riesgo de que se desincronicen en silencio.
//
// Si agregas un dato nuevo que se guarda en AsyncStorage, agrega su key
// aquí primero, y usa STORAGE_KEYS.TU_KEY en todos lados.

export const STORAGE_KEYS = {
  TX_CACHE:              'TX_CACHE_V1',
  TX_PENDIENTES:         'TX_PENDIENTES_V1',
  RECORDATORIOS:         'RECORDATORIOS_V1',
  DEUDAS:                'DEUDAS_V1',
  DATOS_PAGO:            'DATOS_PAGO_V1',
  META_AHORRO:           'META_AHORRO_V1',
  PRESUPUESTOS:          'PRESUPUESTOS_V1',
  APP_PIN:               'APP_PIN_V1',
  APP_BLOQUEO_ACTIVO:    'APP_BLOQUEO_ACTIVO_V1',
  TASAS_CAMBIO:          'TASAS_CAMBIO_V1',
  TASAS_FECHA:           'TASAS_FECHA_V1',
  THEME_MODO:            'THEME_MODO_V1',
  THEME_COLOR:           'THEME_COLOR_V1',
  THEME_MONEDA:          'THEME_MONEDA_V1',
  CATEGORIAS_PERSONALIZADAS: 'CATEGORIAS_PERSONALIZADAS_V1',
  // Flag de una sola vez: '1' cuando las transacciones ya se migraron de
  // AsyncStorage (TX_CACHE_V1) a la tabla SQLite. Ver src/services/db.js.
  SQLITE_MIGRADO:            'SQLITE_MIGRADO_V1',
  // 'true' una vez que el usuario terminó o saltó el tutorial de bienvenida.
  TUTORIAL_VISTO:            'TUTORIAL_VISTO_V1',
  // Nombre que el usuario escribe justo después del tutorial (puede quedar
  // vacío si lo omite). Se muestra en el saludo de HomeScreen.
  USUARIO_NOMBRE:            'USUARIO_NOMBRE_V1',
  // 'true' si el usuario activó "Detectar pagos automáticamente" en Ajustes.
  // No guarda ninguna transacción sola: cuando detecta un pago de un banco
  // conocido, guarda PAGO_PENDIENTE_CONFIRMAR y la app lo muestra para que
  // el usuario confirme o edite antes de guardar.
  DETECTOR_PAGOS_ACTIVO:     'DETECTOR_PAGOS_ACTIVO_V1',
  // El último pago detectado por notificación, esperando que el usuario lo
  // confirme en el formulario de agregar transacción. Se borra apenas se
  // muestra (o se descarta), nunca queda más de uno acumulado.
  PAGO_PENDIENTE_CONFIRMAR:  'PAGO_PENDIENTE_CONFIRMAR_V1',
  // Lista de gastos fijos definidos por el usuario (arriendo, streaming...)
  // con su historial de qué meses ya se marcaron como pagados.
  GASTOS_FIJOS:              'GASTOS_FIJOS_V1',
  // 'true' si el usuario activó la notificación fija de "Gastado hoy" en
  // la barra de notificaciones (no confundir con el widget de pantalla
  // de inicio, que es independiente).
  NOTIFICACION_PERMANENTE_ACTIVA: 'NOTIFICACION_PERMANENTE_ACTIVA_V1',
  // Recordatorio diario "¿Registraste tus gastos de hoy?". Sin valor guardado
  // cuenta como activo. La hora se guarda como número (0-23).
  RECORDATORIO_GASTO_ACTIVO: 'RECORDATORIO_GASTO_ACTIVO_V1',
  RECORDATORIO_GASTO_HORA:   'RECORDATORIO_GASTO_HORA_V1',
  // Resumen de la semana que llega el domingo en la tarde. Sin valor = activo.
  RESUMEN_SEMANAL_ACTIVO:    'RESUMEN_SEMANAL_ACTIVO_V1',
  AVISOS_PRESUPUESTO_ACTIVO: 'AVISOS_PRESUPUESTO_ACTIVO_V1',
  AVISOS_PRESUPUESTO_ESTADO: 'AVISOS_PRESUPUESTO_ESTADO_V1',
  CONSEJOS_HOJA:             'CONSEJOS_HOJA_V1',
  CONSEJOS_VISTOS:           'CONSEJOS_VISTOS_V1',
  // Retos de ahorro iniciados (ver services/retos.js).
  RETOS:                     'RETOS_V1',
  // Lista de bolsillos (sub-cuentas) dentro de la categoría "Cuenta":
  // { id, nombre, banco, saldoInicial }. El saldo que ve el usuario se
  // calcula sumando saldoInicial y las transacciones del bolsillo (ver
  // bolsillos.js); no se guarda.
  BOLSILLOS: 'BOLSILLOS_V1',
  // 'true' si el usuario tocó "Ahora no" en la sugerencia de crear un fondo
  // de emergencia (ver recomendaciones.js). Oculta esa sugerencia en Metas
  // y en el consejo de la semana.
  FONDO_EMERGENCIA_DESCARTADO: 'FONDO_EMERGENCIA_DESCARTADO_V1',
};

// Etiquetas legibles para pantallas de diagnóstico (ej. AlmacenamientoScreen).
// Vive aquí también para que nunca se desalinee de las keys de arriba.
export const ETIQUETAS_STORAGE = {
  [STORAGE_KEYS.TX_CACHE]:              'Transacciones',
  [STORAGE_KEYS.TX_PENDIENTES]:         'Transacciones pendientes',
  [STORAGE_KEYS.RECORDATORIOS]:         'Recordatorios de pago',
  [STORAGE_KEYS.DEUDAS]:                'Deudas',
  [STORAGE_KEYS.DATOS_PAGO]:            'Datos para cobrar',
  [STORAGE_KEYS.META_AHORRO]:           'Metas de ahorro',
  [STORAGE_KEYS.PRESUPUESTOS]:          'Presupuestos',
  [STORAGE_KEYS.APP_PIN]:               'PIN de bloqueo',
  [STORAGE_KEYS.APP_BLOQUEO_ACTIVO]:    'Estado de bloqueo',
  [STORAGE_KEYS.TASAS_CAMBIO]:          'Tasas de cambio (caché)',
  [STORAGE_KEYS.TASAS_FECHA]:           'Fecha de tasas',
  [STORAGE_KEYS.THEME_MODO]:            'Preferencia: modo oscuro',
  [STORAGE_KEYS.THEME_COLOR]:           'Preferencia: color',
  [STORAGE_KEYS.THEME_MONEDA]:          'Preferencia: moneda',
  [STORAGE_KEYS.CATEGORIAS_PERSONALIZADAS]: 'Categorías personalizadas',
  [STORAGE_KEYS.SQLITE_MIGRADO]:        'Estado de migración a SQLite (interno)',
  [STORAGE_KEYS.TUTORIAL_VISTO]:        'Tutorial de bienvenida visto',
  [STORAGE_KEYS.USUARIO_NOMBRE]:        'Nombre del usuario',
  [STORAGE_KEYS.DETECTOR_PAGOS_ACTIVO]: 'Detector de pagos por notificación activo',
  [STORAGE_KEYS.GASTOS_FIJOS]:          'Gastos fijos',
  [STORAGE_KEYS.NOTIFICACION_PERMANENTE_ACTIVA]: 'Notificación fija de gastado hoy',
  [STORAGE_KEYS.RECORDATORIO_GASTO_ACTIVO]: 'Recordatorio diario de gastos activo',
  [STORAGE_KEYS.RECORDATORIO_GASTO_HORA]: 'Hora del recordatorio diario de gastos',
  [STORAGE_KEYS.RESUMEN_SEMANAL_ACTIVO]: 'Resumen semanal del domingo activo',
  [STORAGE_KEYS.AVISOS_PRESUPUESTO_ACTIVO]: 'Avisos de presupuesto activos',
  [STORAGE_KEYS.AVISOS_PRESUPUESTO_ESTADO]: 'Avisos de presupuesto enviados este mes',
  [STORAGE_KEYS.CONSEJOS_HOJA]: 'Consejos de la semana (copia de la hoja)',
  [STORAGE_KEYS.CONSEJOS_VISTOS]: 'Consejos de la semana ya vistos',
  [STORAGE_KEYS.RETOS]: 'Retos de ahorro',
  [STORAGE_KEYS.BOLSILLOS]: 'Bolsillos',
  [STORAGE_KEYS.FONDO_EMERGENCIA_DESCARTADO]: 'Sugerencia de fondo de emergencia descartada',
};