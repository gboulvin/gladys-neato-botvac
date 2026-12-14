# Neato Botvac

Controla tus robots aspiradores Neato desde Gladys: inicio, pausa, vuelta a la base y nivel de batería.

## Instalación

En Gladys, abre **Integraciones**, luego la tienda de integraciones externas, busca **Neato Botvac** y haz clic en **Instalar**. Espera a que el contenedor arranque.

## Configuración

Abre la pestaña **Configuración**, introduce el correo y la contraseña de tu cuenta Neato (la de la app Neato) y guarda. Los robots de la cuenta se encuentran automáticamente; **Probar la conexión** permite comprobarlo. El intervalo de actualización (mínimo 60 s) fija la frecuencia de lectura de los robots.

La integración usa la **nube** de Neato (sin conexión local): los robots deben estar en línea en la app Neato. La contraseña solo se envía a Neato y nunca aparece en los logs.

## Uso

Cada robot aparece como un dispositivo con tres funciones: **Batería** (porcentaje), **Limpieza** (activada: inicia o reanuda, desactivada: pausa) y **Volver a la base**. Añádelas a tus paneles desde la página del dispositivo.

El mapa de limpieza de la app Neato aún no está disponible en Gladys.

## Escenas y paneles

**Disparadores**: _Limpieza terminada_ y _Error del robot_ (atascado, depósito lleno...), con filtro por robot y las variables `robot` y `error`.

**Acciones**: _Iniciar la limpieza_ (modo eco o turbo, reanuda una limpieza en pausa), _Pausar la limpieza_ y _Volver a la base_.

**Widget** _Robot Neato_: batería, estado y botones de inicio, pausa y base del robot elegido en los ajustes del widget.

## Ayuda

¿Una pregunta o un problema? Pregunta en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abre una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-neato-botvac/issues).
