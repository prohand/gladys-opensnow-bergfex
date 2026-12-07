# OpenSnow / Bergfex

El estado de la nieve de las estaciones de esquí en Gladys: espesor de nieve en la cima y en el valle, nieve nueva de las últimas 24 horas, remontes y pistas abiertos, estado de la nieve y riesgo de aludes. Los partes vienen de [bergfex](https://www.bergfex.es) (Alpes y Europa central, sin cuenta) y de la [API de OpenSnow](https://opensnow.com/api/) (todo el mundo, clave de API reservada a los socios de OpenSnow).

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **OpenSnow / Bergfex** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** de la integración:

- **Estaciones de bergfex**: las estaciones a seguir en bergfex, separadas por comas. Abra la página de la estación en [bergfex](https://www.bergfex.es/schneebericht/) y copie su dirección (`https://www.bergfex.com/serfaus-fiss-ladis/schneebericht/`) o solo la ruta tras el dominio (`serfaus-fiss-ladis`).
- **Clave de API de OpenSnow** (opcional): la clave que OpenSnow entrega a sus socios comerciales. Sin ella, las estaciones de OpenSnow se ignoran.
- **Estaciones de OpenSnow**: identificadores de OpenSnow (`alta`) o números, separados por comas.
- **Intervalo de actualización**: minutos entre dos lecturas de los partes, de 15 a 1440 (30 por defecto). Las estaciones publican su parte una o dos veces al día.

Guarde y haga clic en **Comprobar las estaciones**: la integración lee todas las estaciones al momento e indica, para cada una, si se pudo leer su parte.

> bergfex no tiene API pública: como la integración de Home Assistant, esta lee las páginas públicas de las estaciones. bergfex protege su sitio contra los robots (Cloudflare) y puede rechazar algunas peticiones; la integración lo indica («rechazado por la fuente») y nunca intenta saltarse la protección.

## Dispositivos

Vaya a **Descubrimiento**: cada estación aparece como un dispositivo; añada las que quiera. Cada dispositivo tiene estas funciones:

| Función                   | Unidad | Fuente   |
| ------------------------- | ------ | -------- |
| Estado (open, closed)     | texto  | ambas    |
| Espesor de nieve (cima)   | cm     | ambas    |
| Espesor de nieve (valle)  | cm     | ambas    |
| Nieve nueva (24 h)        | cm     | ambas    |
| Remontes abiertos         | -      | ambas    |
| Estado de la nieve        | texto  | ambas    |
| Pistas abiertas           | km     | bergfex  |
| Nivel de riesgo de aludes | 1-5    | bergfex  |
| Pistas abiertas (número)  | -      | OpenSnow |

Un valor que la estación no publica queda vacío (nunca a cero). Con OpenSnow, la cima y el valle son el extremo superior e inferior del rango de espesor, o el espesor base si no hay rango.

## Escenas y paneles

**Disparadores de escena** (en el editor de escenas, bajo la integración):

- **Nieve nueva en una estación**: un parte anuncia nieve nueva. Variables: nombre de la estación, nieve nueva, espesores en la cima y el valle.
- **Estación abierta o cerrada**: filtro sobre el nuevo estado. Variables: nombre, remontes abiertos.
- **Nuevo parte de nieve**: una estación publicó un nuevo parte. Variables: nombre, estado, espesores, nieve nueva, remontes abiertos.
- **Parte de nieve no disponible**: el parte ya no se puede leer (rechazado, estación no encontrada, clave de API rechazada, fuente no disponible, ningún parte). Se dispara una vez, hasta que la fuente vuelva a responder.

Cada disparador puede limitarse a una estación. Los eventos los calculan las actualizaciones programadas: un reinicio de la integración no repite nada.

**Acciones de escena**:

- **Leer un parte de nieve**: lee una estación al momento y pasa sus valores a las siguientes acciones de la escena (parte leído, nombre, estado, espesores, nieve nueva, remontes abiertos, estado de la nieve).
- **Actualizar los partes de nieve**: lee todas las estaciones al momento (salidas: estaciones leídas, estaciones con error).

Estas acciones nunca disparan un disparador por sí mismas; lo hace la siguiente actualización programada.

**Widget de panel** **Parte de nieve**: elija una estación en sus ajustes (si no, la primera). Muestra los espesores en la cima y en el valle, la nieve nueva y los remontes abiertos, y después el estado, el estado de la nieve, las pistas abiertas, el riesgo de aludes y la hora del parte, con un botón **Actualizar** y un enlace a la página de la estación.

## Países

bergfex cubre Austria, Alemania, Suiza, Italia, Francia, Eslovenia, Chequia, Polonia y Eslovaquia; OpenSnow sobre todo Norteamérica, con estaciones en todo el mundo.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/prohand/gladys-opensnow-bergfex/issues).
