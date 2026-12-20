import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

// Widget de pantalla de inicio con el consejo más importante de la semana
// (el primero que arma generarConsejos en recomendaciones.js). Mismo estilo
// oscuro que GastadoHoyWidget. Tocarlo abre la app en Inicio, donde está la
// tarjeta completa con "Otro consejo".
//
// Todo va centrado: encabezado, título y mensaje. Se puede redimensionar
// (ver app.json) y el contenido se ajusta a la tarjeta: `ancho` y `alto`
// son el tamaño real en dp que Android le dio, y con ellos se elige la letra
// más grande con la que todo el consejo cabe (calcularDisenoConsejo).
const COLOR_TONO = { alerta: '#FF9500', bien: '#34C759' };

const limitar = (valor, min, max) => Math.max(min, Math.min(max, valor));

// Cuando Android no informa el tamaño se asume una tarjeta de 4x2 celdas.
const ANCHO_POR_DEFECTO = 250;
const ALTO_POR_DEFECTO = 110;
const PADDING_HORIZONTAL = 16;

// Medidas aproximadas de la letra, como fracción del tamaño de fuente:
// ancho promedio de un carácter y alto de cada línea (el mensaje lleva un
// poco más de interlineado para que no se vean las líneas pegadas). Son un
// poco holgadas para que en ningún celular se corte el texto.
const ANCHO_CARACTER = 0.53;
const ALTO_LINEA = 1.0;
const INTERLINEADO_TEXTO = 1.3;

// Tope de la letra: aunque la tarjeta sea grande el texto no crece más de
// esto, para que se lea como un widget y no como un cartel. Lo que sobre de
// espacio queda como margen alrededor del contenido centrado.
const FUENTE_TEXTO_MAX = 13;
const FUENTE_TITULO_MAX = 16;

const lineasNecesarias = (texto, fuente, anchoDisponible) =>
  Math.max(1, Math.ceil((texto.length * fuente * ANCHO_CARACTER) / anchoDisponible));

// Busca el tamaño de letra más grande (hasta los topes de arriba) con el
// que el título (hasta 2 líneas) y el mensaje completo caben en la tarjeta.
// Si ni con la letra mínima cabe, recorta el mensaje con "…".
export function calcularDisenoConsejo(titulo, texto, ancho, alto) {
  const w = ancho > 0 ? ancho : ANCHO_POR_DEFECTO;
  const h = alto > 0 ? alto : ALTO_POR_DEFECTO;
  const padding = limitar(Math.round(h * 0.07), 6, 14);
  const anchoUtil = Math.max(60, w - PADDING_HORIZONTAL * 2);
  const altoUtil = h - padding * 2;

  const conEncabezado = h >= 70;
  const fuenteEncabezado = limitar(Math.round(h * 0.05), 8, 10);
  const altoEncabezado = conEncabezado ? fuenteEncabezado * ALTO_LINEA + 6 : 0;

  for (let fuenteTexto = FUENTE_TEXTO_MAX; fuenteTexto >= 10; fuenteTexto--) {
    const fuenteTitulo = Math.min(FUENTE_TITULO_MAX, Math.round(fuenteTexto * 1.25));
    const lineasTitulo = Math.min(2, lineasNecesarias(titulo, fuenteTitulo, anchoUtil));
    const lineasTexto = lineasNecesarias(texto, fuenteTexto, anchoUtil);
    const total =
      altoEncabezado +
      lineasTitulo * fuenteTitulo * ALTO_LINEA + 4 +
      lineasTexto * fuenteTexto * INTERLINEADO_TEXTO;
    if (total <= altoUtil) {
      return { padding, conEncabezado, fuenteEncabezado, fuenteTitulo, lineasTitulo, fuenteTexto, lineasTexto };
    }
  }

  // No cabe completo: letra mínima y tantas líneas del mensaje como quepan.
  const fuenteTexto = 10;
  const fuenteTitulo = 12;
  const lineasTitulo = 1;
  const libre = altoUtil - altoEncabezado - fuenteTitulo * ALTO_LINEA - 4;
  const lineasTexto = limitar(Math.floor(libre / (fuenteTexto * INTERLINEADO_TEXTO)), 1, 20);
  return { padding, conEncabezado, fuenteEncabezado, fuenteTitulo, lineasTitulo, fuenteTexto, lineasTexto };
}

export function ConsejoSemanaWidget({ consejo, colorAcento = '#e8b04b', ancho = 0, alto = 0 }) {
  const titulo = consejo?.titulo || 'Consejo de la semana';
  const texto = consejo?.texto || 'Abre Cero para ver tu consejo de la semana.';
  const colorTono = COLOR_TONO[consejo?.tono] || colorAcento;
  const d = calcularDisenoConsejo(titulo, texto, ancho, alto);

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#181818',
        borderRadius: 22,
        borderColor: '#2a2a2a',
        borderWidth: 1,
        paddingVertical: d.padding,
        paddingHorizontal: PADDING_HORIZONTAL,
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
      }}
      clickAction="OPEN_APP"
      clickActionData={{ uri: 'wallet://inicio' }}
    >
      {d.conEncabezado ? (
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
          <FlexWidget
            style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colorTono, marginRight: 6 }}
          />
          <TextWidget
            text="CONSEJO DE LA SEMANA"
            style={{ fontSize: d.fuenteEncabezado, color: '#888888', fontWeight: '600', letterSpacing: 0.8 }}
          />
        </FlexWidget>
      ) : null}
      <TextWidget
        text={titulo}
        maxLines={d.lineasTitulo}
        truncate="END"
        style={{
          fontSize: d.fuenteTitulo,
          color: d.conEncabezado ? '#ffffff' : colorTono,
          fontWeight: 'bold',
          textAlign: 'center',
          marginBottom: 4,
        }}
      />
      <TextWidget
        text={texto}
        maxLines={d.lineasTexto}
        truncate="END"
        style={{
          fontSize: d.fuenteTexto,
          lineHeight: Math.round(d.fuenteTexto * INTERLINEADO_TEXTO),
          color: '#bbbbbb',
          textAlign: 'center',
        }}
      />
    </FlexWidget>
  );
}
