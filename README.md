# react-website1

# Comandos de inicialización
  cd dl-net-production
  npm install
  npm run dev -- --port 5174


# Librería de refuerzos

Toda la información de los tipos de refuerzo está en
[`dl-net-production/src/library/rebarLibrary.json`](dl-net-production/src/library/rebarLibrary.json)
y sigue el *Manual de Usuario DL-NET - Figuras y líneas de definición*.
Para cambiar una figura, una fórmula o el peso de una barra se edita ese archivo; no hace falta tocar el código.
Como Vite lo incluye en el build, **hay que volver a compilar** (`npm run build`) para que el cambio llegue a producción.

## `bars`: diámetros

| Campo | Descripción |
|---|---|
| `code` | Código de la barra (`#3`) |
| `inch` | Diámetro en pulgadas, solo para mostrar |
| `db` | Diámetro nominal en metros (para los ganchos por defecto) |
| `kgm` | Peso en kg por metro (para el peso de cada línea) |

`defaultBar` es el diámetro que aparece seleccionado al abrir el formulario.

## `hooks`: ganchos por defecto

Cuando el usuario deja vacío un gancho, el manual dice que "toma el dato de la librería".
La longitud es `max(dbFactor × db, min)`, redondeada hacia arriba al centímetro.
Claves: `G` (gancho de estribo), `L` (90°), `U` (180°).
**Los valores actuales son una propuesta y deben confirmarse con la librería de barras de DL-NET.**

## `figures`: tipos de refuerzo

| Campo | Descripción |
|---|---|
| `code`, `name` | Código del manual (`E`, `EU`...) y nombre |
| `syntax` | Sintaxis de la línea de definición, se muestra como ayuda |
| `noDiameter` | `true` si la figura no lleva diámetro (mallas) |
| `params` | Campos del formulario (ver abajo) |
| `description` | Piezas de la línea de definición, después de `n CÓDIGO #x` (ver abajo) |
| `length` | Fórmula de la longitud de **una** pieza, en metros. `null` si no aplica |
| `unitWeight` | Fórmula del peso de una pieza en kg, para figuras que se definen por peso (`CH`, `PQ`) |
| `lengthNote` | Aclaración que se muestra debajo del formulario |
| `dimensions` | Lo que se muestra en la columna Dimensiones: `label`, `value` (fórmula), `unit` (por defecto `m`) y `showIf` (se oculta si esa variable está vacía o es 0) |
| `icon` | Dibujo SVG en un lienzo de 100×100: `paths` (atributo `d` de cada trazo) y `labels` (letras de cotas) |

### `params`

| Campo | Descripción |
|---|---|
| `key` | Nombre de la variable en fórmulas y plantillas |
| `type` | `number`, `integer`, `text`, `select` o `checkbox` |
| `label`, `unit`, `placeholder` | Texto del campo |
| `help` | Explicación que aparece en el tooltip (ícono "i") junto a la etiqueta |
| `required` | Obligatorio |
| `allowZero` | Acepta 0 (por defecto los números deben ser mayores que 0) |
| `default` | Valor si se deja vacío: un número, `"hook:G"` (gancho por defecto de la librería) o `"hook:$param"` (gancho del tipo elegido en otro campo) |
| `options` | Para `select`: lista de `{ value, label }`. La primera es la opción por defecto |
| `pattern`, `patternMessage` | Para `text`: expresión regular y mensaje de error |
| `wide` | Ocupa todo el ancho del formulario |

### Fórmulas (`length`, `unitWeight`, `dimensions[].value`)

Aceptan números, las variables de `params`, `+ - * /`, paréntesis, `PI` y las funciones
`hypot`, `sqrt`, `min`, `max`, `abs`, `ceil`, `floor`. Ejemplo: `"2*(B+H) + 2*G + T"`.
Si la fórmula depende de una opción, se usa `{ "byParam": "form", "cases": { "0": "...", "1": "..." } }`.
Las polilíneas usan `{ "handler": "polyline", "param": "segments" }`.

Si una fórmula tiene un error, la figura sigue apareciendo en la paleta pero muestra el error en lugar de calcular.

### Plantillas de la línea de definición (`description`)

| Plantilla | Resultado |
|---|---|
| `"G{G}"` | `G0.15`; si `G` está vacío se omite la pieza completa |
| `"{lenI?}"` | El valor, o nada si está vacío (la pieza no se omite) |
| `"G{G!}"` | El valor o, si está vacío, su `default` |
| `"{outward?-}"` | `-` si el campo está marcado |

### Reglas que siguen en el código

Las validaciones que combinan varios campos (los lados de un triángulo, los pelos de una malla, los extremos de las barras...)
están en `RULES`, dentro de [`figures.js`](dl-net-production/src/components/rebarSheetEditor/figures.js).
Al agregar una figura nueva al JSON no es necesario tocarlas.
