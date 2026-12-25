// Acceso a «No en casa»: al principio está oculta, para aprender primero a usar los territorios.
// Se muestra con 3 toques seguidos en «Territorios». No es una clave: solo no se ve de entrada.
// Lógica pura: no depende del navegador.

export const TOQUES = 3;
export const PAUSA_MAXIMA = 1000; // milisegundos entre un toque y el siguiente

// Devuelve una función que recibe la hora de cada toque y dice true al completar la serie.
export function contadorDeToques(veces = TOQUES, pausa = PAUSA_MAXIMA) {
  let cuenta = 0;
  let ultimo = -Infinity;
  return (ahora) => {
    cuenta = ahora - ultimo <= pausa ? cuenta + 1 : 1;
    ultimo = ahora;
    if (cuenta < veces) return false;
    cuenta = 0;
    ultimo = -Infinity;
    return true;
  };
}

// Lo que se eligió en este celular ('1' o '0') manda. Si todavía no se eligió, la ven quienes ya
// la usaban: tienen un territorio, su nombre o casas guardadas.
export function noEnCasaVisible({ guardado = null, territorio = '', nombre = '', lugares = 0 } = {}) {
  if (guardado === '1') return true;
  if (guardado === '0') return false;
  return Boolean(territorio || nombre || lugares);
}
