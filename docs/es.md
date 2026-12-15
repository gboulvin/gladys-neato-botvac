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

**Disparadores**: _Limpieza terminada_ y _Error del robot_ (atascado, depósito lleno...), con un filtro por robot y las variables `robot` y `error`.

**Acciones**: _Iniciar la limpieza_ (modo eco o turbo, reanuda una limpieza en pausa), _Pausar la limpieza_ y _Volver a la base_.

**Widget** _Robot Neato_: batería, estado (incluido «Sin conexión» cuando el robot no está conectado a Vacuula) y botones de inicio, pausa y base del robot elegido en los ajustes del widget.

## Solución de problemas

- **«No se pudo contactar con el servidor Vacuula»**: comprueba la dirección y el puerto, que el servidor esté en marcha y que la máquina de Gladys pueda alcanzarlo (`curl http://<dirección>:8050/api/robots`).
- **Robot «Sin conexión»**: está apagado, fuera del Wi-Fi o desconectado de Vacuula. Compruébalo en la página web de Vacuula; reiniciar el robot suele bastar.

## Ayuda

¿Una pregunta o un problema? Pregunta en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abre una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-neato-botvac/issues). Los problemas del propio servidor Vacuula se comunican en [su repositorio](https://github.com/vacuula/vacuula/issues).
