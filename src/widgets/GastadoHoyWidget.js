import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { formatearDinero } from '../utils/moneda';
import { enlacePropio } from '../utils/enlaces';

// En la moneda elegida en Ajustes. El task handler la carga antes de dibujar
// (cargarMonedaGuardada) porque el widget corre sin la app abierta.
const formatoMonto = (n) => formatearDinero(Math.abs(Number(n) || 0));
// AQUI EL WIDGET ESTA MELO
// Elige texto blanco o negro según qué tanto contraste dé mejor resultado
// contra el color de acento elegido por el usuario (para que el "+" y la
// barra de progreso sigan siendo legibles sin importar qué color escoja).
function colorContrastante(hex) {
  const limpio = (hex || '#e8b04b').replace('#', '');
  const r = parseInt(limpio.substring(0, 2), 16);
  const g = parseInt(limpio.substring(2, 4), 16);
  const b = parseInt(limpio.substring(4, 6), 16);
  const luminancia = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminancia > 0.6 ? '#000000' : '#ffffff';
}

const ESTILO_ETIQUETA = { fontSize: 8, color: '#888888', fontWeight: '600', letterSpacing: 0.6 };
const COLOR_PASADO = '#F09595';

// Textos y avance de la semana frente al límite que sale de los presupuestos.
export function resumirSemana(gasto, limite) {
  const g = Number(gasto) || 0;
  const l = Number(limite) || 0;
  if (l <= 0) return { porcentaje: null, progreso: 0, pasado: false, texto: formatoMonto(g) };
  const pasado = g > l;
  // Sin llegar al límite nunca dice 100 %, aunque el redondeo lo suba.
  const pct = pasado ? Math.max(101, Math.round((g / l) * 100)) : g === l ? 100 : Math.min(99, Math.round((g / l) * 100));
  return {
    porcentaje: `${pct} %`,
    progreso: Math.max(0, Math.min(g / l, 1)),
    pasado,
    texto: pasado ? `Te pasaste ${formatoMonto(g - l)}` : `Quedan ${formatoMonto(l - g)}`,
  };
}

export function GastadoHoyWidget({
  monto,
  diaLabel,
  gastoSemana = 0,
  limiteSemanal = 0,
  colorAcento = '#e8b04b',
}) {
  const textoSobreAcento = colorContrastante(colorAcento);
  // Flexbox: el ancho de cada tramo de la barra es proporcional al
  // flex que se le da, no un porcentaje fijo — así la barra sigue
  // viéndose bien sin importar el tamaño real que Android le dé al widget
  // (el usuario puede redimensionarlo).
  const semana = resumirSemana(gastoSemana, limiteSemanal);

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <FlexWidget
        style={{
          height: 56,
          width: 'match_parent',
          backgroundColor: '#181818',
          borderRadius: 999,
          borderColor: '#2a2a2a',
          borderWidth: 1,
          paddingVertical: 4,
          paddingHorizontal: 6,
          flexDirection: 'row',
          alignItems: 'center',
          // El centro (flex: 1) ocupa lo que sobra; 'space-between' metería
          // separadores que le quitan espacio.
          justifyContent: 'flex-start',
        }}
        clickAction="OPEN_APP"
        clickActionData={{ uri: 'cero://inicio' }}
      >
        {/* Izquierda: ícono + día + gasto de hoy (sin cambios de alcance) */}
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 6 }}>
          <FlexWidget
            style={{
              width: 34, height: 34, borderRadius: 17,
              backgroundColor: '#242424',
              alignItems: 'center', justifyContent: 'center',
              marginRight: 10,
            }}
          >
            <TextWidget text="💰" style={{ fontSize: 15 }} />
          </FlexWidget>
          <FlexWidget style={{ flexDirection: 'column' }}>
            <TextWidget
              text={diaLabel || 'HOY'}
              style={{ fontSize: 8, color: '#888888', fontWeight: '600', letterSpacing: 0.8 }}
            />
            <TextWidget
              text={formatoMonto(monto)}
              style={{ fontSize: 16, color: colorAcento, fontWeight: 'bold' }}
            />
          </FlexWidget>
        </FlexWidget>

        {/* Centro: cuánto va del límite de la semana y cuánto queda. Sin
            presupuestos no hay límite: se muestra solo el gasto. */}
        <FlexWidget
          style={{
            flex: 1,
            flexDirection: 'column',
            justifyContent: 'center',
            paddingHorizontal: 14,
          }}
        >
          <FlexWidget
            style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between' }}
          >
            <TextWidget text="SEMANA" style={ESTILO_ETIQUETA} />
            {semana.porcentaje ? (
              <TextWidget
                text={semana.porcentaje}
                style={{ ...ESTILO_ETIQUETA, color: semana.pasado ? COLOR_PASADO : '#888888' }}
              />
            ) : null}
          </FlexWidget>
          {semana.porcentaje ? (
            <FlexWidget
              style={{
                height: 6,
                width: 'match_parent',
                borderRadius: 3,
                backgroundColor: '#3a3a3a',
                flexDirection: 'row',
                marginVertical: 4,
              }}
            >
              <FlexWidget
                style={{
                  flex: Math.max(semana.progreso, 0.001),
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: semana.pasado ? COLOR_PASADO : colorAcento,
                }}
              />
              <FlexWidget style={{ flex: Math.max(1 - semana.progreso, 0.001), height: 6 }} />
            </FlexWidget>
          ) : null}
          <TextWidget
            text={semana.texto}
            maxLines={1}
            truncate="END"
            style={{
              fontSize: semana.porcentaje ? 9 : 13,
              color: semana.pasado ? COLOR_PASADO : semana.porcentaje ? '#aaaaaa' : '#ffffff',
              fontWeight: '600',
            }}
          />
        </FlexWidget>

        {/* Derecha: botón "+" en el color de acento elegido por el usuario */}
        <FlexWidget
          style={{
            width: 38, height: 38, borderRadius: 19,
            backgroundColor: colorAcento,
            alignItems: 'center', justifyContent: 'center',
            marginRight: 4,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: enlacePropio('agregar?rapido=1') }}
        >
          <TextWidget text="+" style={{ fontSize: 22, color: textoSobreAcento, fontWeight: 'bold' }} />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
