# Neato Botvac (Vacuula)

Controla tus robots aspiradores Neato Botvac desde Gladys: inicio, pausa, vuelta a la base y nivel de batería.

## Antes de empezar: Vacuula

Neato (comprada por Vorwerk) cerró su nube a finales de 2025: la app de Neato y las integraciones anteriores ya no funcionan. Esta integración pasa ahora por [Vacuula](https://github.com/vacuula/vacuula), un servidor libre, mantenido por la comunidad, que sustituye a la nube de Neato **en tu casa, en tu red local**. Necesitas:

1. **El servidor Vacuula**, funcionando de forma permanente: con Docker Compose, como complemento de Home Assistant o en LXC (consulta su README). Usa los puertos 8050 (página web y API), 335 (robots D3 a D7) y 3443 (robots D8 a D10).
2. **Tus robots conectados a Vacuula**, de una vez por todas, con el [instalador de Vacuula](https://github.com/vacuula/installer) (Windows, Linux, macOS; el robot se conecta por USB). No hay que desmontar nada.
3. Comprobar que tus robots aparecen en la página web de Vacuula (`http://<dirección>:8050`).

Robots compatibles con Vacuula: Botvac D3, D4, D5, D6, D7 (generación 3) y D8, D9, D10, D800 (generación 4). El Botvac Connected original aún no es compatible con Vacuula.

## Instalación

En Gladys, abre **Integraciones**, luego la tienda de integraciones externas, busca **Neato Botvac (Vacuula)** y pulsa **Instalar**. Espera a que arranque el contenedor.

## Configuración

Abre la pestaña **Configuración**, introduce la **dirección del servidor Vacuula** con su puerto, por ejemplo `http://192.168.1.20:8050`, y guarda. Usa la dirección IP de la máquina: el nombre `vacuula.local` no se resuelve desde el contenedor de la integración. Los robots que conoce Vacuula se encuentran automáticamente; el botón **Probar la conexión** indica cuántos hay y cuántos están en línea. El intervalo de actualización (60 s como mínimo) fija la frecuencia de lectura de los robots.

Todo se queda en tu red local: sin cuenta ni contraseña. La API de Vacuula no tiene autenticación: no la expongas a Internet.

Si ya usabas esta integración con la nube de Neato, tus robots D3 a D7 deberían recuperar sus dispositivos de Gladys existentes (mismo número de serie).

## Uso

Cada robot aparece como un dispositivo con tres funciones: **Batería** (porcentaje), **Limpieza** (activada: inicia o reanuda una limpieza de toda la casa, desactivada: la pausa) y **Volver a la base** (pausa antes un robot que está limpiando). Añádelas a tus paneles desde la página del dispositivo.

Los mapas, zonas, horarios y el historial de limpiezas se gestionan en la página web de Vacuula.

## Escenas y paneles

**Disparadores**: _Limpieza terminada_ y _Error del robot_ (atascado, depósito lleno...), con un filtro por robot y las variables `robot` y `error`; _Mantenimiento pendiente_ (D3 a D7), cuando la estimación del depósito, el filtro o el cepillo alcanza su intervalo, con filtro por robot y por elemento y las variables `robot` y `part`. Se envía una vez, hasta que se indica el mantenimiento como hecho.

**Acciones**: _Iniciar la limpieza_ (potencia eco o normal, navegación normal, cuidadosa o profunda, toda la casa o una zona puntual de 1 a 4 m de lado, con la longitud y anchura que elijas; reanuda una limpieza en pausa), _Pausar la limpieza_, _Detener la limpieza_, _Volver a la base_ y _Localizar el robot_ (emite un sonido).

**Widgets**: cuatro a elegir, cada uno para el robot elegido en sus ajustes.

- _Robot Neato_: un mosaico de estado de color con el nombre del robot (verde en la base o cargando, azul limpiando, naranja en pausa, rojo con error o sin conexión) junto a la batería, mapa de la última limpieza (ajuste «Mapa»: última limpieza o sin mapa), ajustes actuales (zona, potencia, navegación, una fila cada uno), «Cargando» mientras el robot carga, resumen de la última limpieza (duración · superficie · batería), alerta y cuatro botones que siguen el estado: _Iniciar_, _Limpiar…_ (formulario zona, potencia, navegación; la zona ofrece toda la casa y zonas puntuales de 1 × 1 m a 4 × 4 m, más el tamaño ajustado en el widget; tus elecciones pasan a ser las de _Iniciar_), _Base_, _Localizar_ en reposo; _Pausa_ o _Reanudar_, _Detener_, _Base_, _Localizar_ durante la limpieza.
- _Mantenimiento Neato_ (D3 a D7): indicadores del depósito, el filtro y el cepillo, en tiempo restante **estimado**: el robot solo da sus intervalos de aviso, así que la integración cuenta los minutos de limpieza desde el último vaciado del depósito y el tiempo desde el último cambio de filtro y cepillo. La cuenta empieza en la instalación: indica cada mantenimiento con _Mantenimiento hecho…_. El widget muestra también el modelo, el firmware, los ciclos de batería y la fecha de fabricación, y permite silenciar el robot y cambiar los intervalos (_Intervalos…_).
- _Limpiezas Neato_ (D3 a D7): las 8 últimas limpiezas registradas por Vacuula, con su mapa, estado y detalle (batería, pausas, error...).
- _Limpieza rápida Neato_: cuatro botones cuya limpieza eliges en los ajustes (casa normal, eco, cuidadosa o profunda, puntual del tamaño ajustado en el widget), para una tableta de pared.

Los Botvac D8 a D10 tienen un soporte parcial: órdenes, estado, batería y los widgets _Robot_ y _Limpieza rápida_, sin mapa, historial ni mantenimiento.

## Solución de problemas

- **«No se pudo contactar con el servidor Vacuula»**: comprueba la dirección y el puerto, que el servidor esté en marcha y que la máquina de Gladys pueda alcanzarlo (`curl http://<dirección>:8050/api/robots`).
- **Sin botón «Base»**: un Botvac D3 a D7 solo vuelve a su base durante una limpieza o en pausa, no cuando se ha parado en otro sitio (límite del robot, la página de Vacuula hace lo mismo). El botón solo aparece cuando el robot lo acepta.
- **El depósito no cambia**: cuenta los minutos de limpieza desde la instalación (o desde el último «Mantenimiento hecho…»). Las limpiezas anteriores no cuentan; el indicador baja con la próxima limpieza.
- **Sin mapa**: el widget solo muestra los mapas que Vacuula puede servir. Si falta uno, el registro de la integración indica el motivo («Map of run ... unavailable»).
- **Robot «Sin conexión»**: está apagado, fuera del Wi-Fi o desconectado de Vacuula. Compruébalo en la página web de Vacuula; reiniciar el robot suele bastar.

## Ayuda

¿Una pregunta o un problema? Pregunta en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abre una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-neato-botvac/issues). Los problemas del propio servidor Vacuula se comunican en [su repositorio](https://github.com/vacuula/vacuula/issues).
