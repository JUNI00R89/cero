import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

// Widget de pantalla de inicio con el consejo más importante de la semana
// (el primero que arma generarConsejos en recomendaciones.js). Mismo estilo
// oscuro que GastadoHoyWidget. Tocarlo abre la app en Inicio, donde está la
// tarjeta completa con "Otro consejo".
const COLOR_TONO = { alerta: '#FF9500', bien: '#34C759' };

export function ConsejoSemanaWidget({ consejo, colorAcento = '#e8b04b' }) {
  const titulo = consejo?.titulo || 'Consejo de la semana';
  const texto = consejo?.texto || 'Abre Cero para ver tu consejo de la semana.';
  const colorTono = COLOR_TONO[consejo?.tono] || colorAcento;

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#181818',
        borderRadius: 22,
        borderColor: '#2a2a2a',
        borderWidth: 1,
        paddingVertical: 12,
        paddingHorizontal: 14,
        flexDirection: 'column',
        justifyContent: 'center',
      }}
      clickAction="OPEN_APP"
      clickActionData={{ uri: 'wallet://inicio' }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
        <FlexWidget
          style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colorTono, marginRight: 6 }}
        />
        <TextWidget
          text="CONSEJO DE LA SEMANA"
          style={{ fontSize: 9, color: '#888888', fontWeight: '600', letterSpacing: 0.8 }}
        />
      </FlexWidget>
      <TextWidget
        text={titulo}
        maxLines={1}
        truncate="END"
        style={{ fontSize: 14, color: '#ffffff', fontWeight: 'bold', marginBottom: 3 }}
      />
      <TextWidget
        text={texto}
        maxLines={3}
        truncate="END"
        style={{ fontSize: 11, color: '#bbbbbb' }}
      />
    </FlexWidget>
  );
}
