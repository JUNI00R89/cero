# Cero

App de finanzas personales para Android, hecha con React Native y Expo (SDK 58). Todo se guarda en el celular, sin cuentas ni servidores.

## Capturas

| Inicio | Calendario | Metas | Ajustes |
|:-:|:-:|:-:|:-:|
| <img src="docs/capturas/inicio.png" width="200" alt="Inicio"> | <img src="docs/capturas/calendario.png" width="200" alt="Calendario"> | <img src="docs/capturas/metas.png" width="200" alt="Metas"> | <img src="docs/capturas/ajustes.png" width="200" alt="Ajustes"> |

| Nuevo gasto | Movimientos | Conversor |
|:-:|:-:|:-:|
| <img src="docs/capturas/nuevo-gasto.png" width="200" alt="Nuevo gasto"> | <img src="docs/capturas/movimientos.png" width="200" alt="Movimientos"> | <img src="docs/capturas/conversor.png" width="200" alt="Conversor"> |

## Qué hace

- **Gastos e ingresos** por categoría y cuenta (efectivo, tarjeta, ahorros, transferencia), con foto del recibo opcional.
- **Entrada rápida**: escribe "2000 taxi" o "almuerzo 15000" y se registra solo.
- **Inicio**: balance total, gasto de la semana por día, con el promedio diario y la comparación con la anterior, gasto de hoy, gasto hormiga y gastos por categoría.
- **Calendario** con recordatorios de pago.
- **Metas de ahorro** y **retos**: 7 días sin gasto hormiga, días sin gastar, gastar menos que la semana pasada y el reto de las 52 semanas.
- **Gastos e ingresos fijos** (arriendo, sueldo…) que se pueden registrar solos cada mes, y **bolsillos** para apartar dinero.
- **Presupuestos** por categoría, con aviso al 80 % y al pasarse.
- **Préstamos**: lo que te deben y lo que debes, con recordatorio de cobro y código QR.
- **Conversor de monedas** y precios de referencia de BTC, ETH y SOL.
- **Avisos**: recordatorio diario para registrar gastos y resumen del domingo.
- **Widgets** de Android: gastado hoy, con el límite de la semana y botón + para agregar, y consejo de la semana.
- **Copia de seguridad** en un archivo para restaurar los datos en otro celular.
- Modo oscuro y claro, color de acento, moneda elegida (COP, USD, EUR…) y bloqueo con PIN.

## Cómo correrla

Necesitas Node.js y Android Studio (o un celular Android con depuración USB).

```bash
git clone https://github.com/JUNI00R89/cero.git
cd cero
npm install
npx expo run:android   # genera android/, compila e instala la app en el celular o emulador
npx expo start --dev-client
```

Los widgets y las notificaciones necesitan una compilación propia (no funcionan en Expo Go).

## Tecnología

- Expo SDK 58 y React Native 0.88
- expo-sqlite para los datos
- expo-notifications para los avisos
- react-native-android-widget para los widgets
- React Navigation 7
