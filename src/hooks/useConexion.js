import { useState, useEffect } from 'react';
import NetInfo from '@react-native-community/netinfo';

// true / false / null (null = todavía no se sabe, evita un parpadeo al
// abrir la pantalla). Se usa para ocultar por completo secciones que
// dependen de internet (como el mercado) cuando no hay conexión, y para
// ocultarlas de inmediato si el usuario la pierde mientras la pantalla
// sigue abierta.
export function useConexion() {
  const [conectado, setConectado] = useState(null);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((estado) => {
      setConectado(Boolean(estado.isConnected && estado.isInternetReachable !== false));
    });
    return () => unsubscribe();
  }, []);

  return conectado;
}