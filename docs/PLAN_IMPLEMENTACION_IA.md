# Plan de implementacion del asistente de IA

Autor: marcosyergagomez
Fecha: 2026-11-30
Revision: 2026-12-01. Implementado en codigo: columna `genre`, tabla `material_reviews`, seed de 1000 libros y 500 resenas (`seed-v2-library.sql`), API de resenas, ranking y `POST /assistant/chat`. Sin clave de modelo, un clasificador local traduce el estilo y el servidor redacta sede, estado y `due_at`. Con `LLM_API_KEY`, el modelo solo elige el estilo cuando el clasificador no lo reconoce.
Estado: Implementacion inicial en el repositorio. El contrato de esta pagina sigue siendo la referencia.
Alcance: chatbot de recomendacion de libros del catalogo real, con resenas y disponibilidad por sede.

Documentos que siguen mandando en su terreno:

- Vision de producto: `docs/BIBLIA_PROYECTO_v2.md`
- Reglas de negocio: `docs/REGLAS_NEGOCIO_API_FRONTEND.md`
- Permisos: `docs/MATRIZ_PERMISOS_MVP.md`
- Politicas numericas ya codificadas: `apps/api/src/loans/loan-policies.ts`

El asistente no sustituye esas reglas. Las consulta.

## Lectura rapida

Un socio pregunta por un estilo. El chatbot recomienda libros que estan en TekaBiblio, ordenados con las resenas de la propia red, y de cada uno dice donde esta el ejemplar.

- El estilo es un dato cerrado del catalogo: terror, romantico, y el resto de la lista de la seccion 4. El modelo traduce "de miedo" a `TERROR`. No hace falta la trama.
- Las resenas de los socios cambian el orden. Una nota media mas alta, con suficientes votos, sube el libro. El texto de la resena se puede citar, y solo si esa frase existe.
- La disponibilidad no se inventa. Sale de `copies` y del prestamo activo: sede, libre o prestado, y `due_at` como fecha prevista de devolucion.
- Las cifras y las fechas las escribe codigo a partir de ese JSON. Si el modelo se inventa una nota o un dia, esa frase no se publica.
- La demo que lo prueba: se publica una resena y la siguiente pregunta del mismo estilo cambia de orden.

## 1. Lo que el usuario puede preguntar

Ejemplos que el asistente tiene que resolver:

- Recomiendame un libro de terror.
- Quiero algo romantico que pueda llevarme hoy.
- El de terror que mas gusto, esta libre? En que biblioteca, y si esta prestado cuando vuelve?

La respuesta de un libro prestado se parece a esto:

```text
En terror, la mas valorada por los socios es "La casa del faro"
(4,6 sobre 5, 12 resenas). Una resena dice: "miedo lento, no gore".
Ejemplar en Norte: prestado. Devolucion prevista el 2026-12-12.
Ejemplar en Este: libre ahora.
```

Esos numeros, la sede y la fecha salen de la base. La frase entre comillas sale de una resena guardada. El modelo solo elige el estilo y presenta el resultado.

La fecha es la del prestamo vigente. Si el socio renueva o se retrasa, deja de cumplirse. El texto dice "devolucion prevista", no "estara libre seguro".

## 2. Reparto entre modelo y codigo

| Parte | Quien la resuelve |
| --- | --- |
| Entender "romantico", "de miedo", "que de risa" | El modelo, y lo convierte en un valor de `genre` |
| Elegir libros de ese estilo y ordenarlos | Codigo, con la formula de la seccion 6 |
| Nota media, numero de resenas, cita | Codigo, leyendo `material_reviews` |
| Libre, prestado, sede, fecha prevista | Codigo, leyendo `copies` y `loans` |
| Redactar la frase final sin anadir datos | El modelo, sobre el JSON ya calculado |

El modelo no calcula medias, no mira la trama y no decide si un ejemplar esta libre.

## 3. Decisiones cerradas

| Opcion | Decision | Motivo |
| --- | --- | --- |
| Indexar sinopsis o trama | No | El gusto se expresa con el estilo y con lo que escriben los socios |
| Recomendar libros que no estan en el catalogo | No | Solo `materials` de tipo `LIBRO` |
| Ocultar un libro porque esta prestado | No | Se recomienda igual y se dice prestado, sede y fecha prevista. Si hay otro ejemplar libre, se dice tambien |
| Usar la sede del material como si fuera la del ejemplar | No | Manda `copies.branch_id`. Un mismo titulo puede estar libre en Norte y prestado en Sur |
| Inventar la cita de una resena | No | La cita tiene que ser un trozo exacto del texto guardado |
| Fine-tuning | No | El fallo que hay que evitar es de hechos, no de estilo literario |
| Base vectorial en el primer entregable | No | El filtro es un estilo cerrado y el orden es una formula. Con cientos de resenas cortas basta una busqueda por palabras |

Peliculas y juegos siguen en el catalogo. Este asistente, en esta version, habla de libros.

## 4. Estilo del libro

Columna nueva en `materials`:

```sql
ALTER TABLE materials
  ADD COLUMN genre ENUM(
    'TERROR',
    'ROMANTICO',
    'FANTASIA',
    'CIENCIA_FICCION',
    'POLICIACO',
    'HISTORICO',
    'AVENTURA',
    'DRAMA',
    'HUMOR',
    'NO_FICCION'
  ) NULL AFTER title;
```

Un libro de la demo tiene un estilo principal. `NULL` solo se admite en filas viejas: el asistente no recomienda un libro sin estilo.

El modelo no inventa estilos fuera de esa lista. Si el usuario pide algo que no encaja ("libros de cocina molecular" y no hay un estilo asi), la respuesta dice que ese estilo no esta en el catalogo y nombra los que si existen.

Mapa minimo que el prompt fija y los tests cubren:

| Como lo dice el usuario | `genre` |
| --- | --- |
| terror, miedo, horror | `TERROR` |
| romantico, de amor | `ROMANTICO` |
| ciencia ficcion, espacial | `CIENCIA_FICCION` |
| policia, misterio, crimen | `POLICIACO` |
| risa, comedia | `HUMOR` |

## 5. Resenas

Tabla nueva:

```sql
CREATE TABLE material_reviews (
  id VARCHAR(36) PRIMARY KEY,
  material_id VARCHAR(36) NOT NULL,
  member_id VARCHAR(36) NOT NULL,
  rating TINYINT NOT NULL,
  body VARCHAR(500) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_reviews_material FOREIGN KEY (material_id) REFERENCES materials(id),
  CONSTRAINT fk_reviews_member FOREIGN KEY (member_id) REFERENCES members(id),
  CONSTRAINT uq_review_member_material UNIQUE (material_id, member_id),
  CONSTRAINT chk_review_rating CHECK (rating BETWEEN 1 AND 5)
);
```

Reglas:

- Solo un socio, y solo si tuvo un prestamo de esa obra, devuelto o activo. Asi la resena es de quien paso por la biblioteca.
- Una resena por socio y libro. Publicar otra vez actualiza nota y texto.
- Nota de 1 a 5 y un texto obligatorio, de 20 a 500 caracteres.
- El invitado y el staff no publican resenas en esta version. El staff si puede leerlas.
- Borrar una resena la quita del orden en la siguiente pregunta. No hace falta reentrenar nada.

Endpoints previstos, con el mismo JWT que el resto:

- `GET /materials/:materialId/reviews`
- `PUT /materials/:materialId/reviews`, cuerpo `{ "rating": 5, "body": "..." }`
- `DELETE /materials/:materialId/reviews` para la resena del socio autenticado

`PUT` responde 403 si ese socio no tiene ningun prestamo del material.

## 6. Como una resena cambia la recomendacion

Dentro del estilo pedido, cada libro recibe una nota bayesiana. Sirve para que un unico 5 no supere a un 4,4 respaldado por mucha gente.

```text
C = nota media de todos los libros con al menos una resena
m = 5
R = nota media del libro
v = numero de resenas del libro

bayesian = (v / (v + m)) * R + (m / (v + m)) * C
```

`m = 5` es el punto de partida. Se cambia solo si el set de la seccion 10 deja de ordenar como esta escrito, y el cambio va en el mismo PR.

Si la pregunta trae palabras de gusto ("miedo lento", "final feliz"), se suma un bonus pequeno y acotado cuando esas palabras aparecen en el texto de las resenas de ese libro. El bonus no puede ganar a una diferencia grande de `bayesian`. Las palabras vacias (de, que, un, una) no cuentan. Esta funcion es determinista y tiene tests propios.

Un libro del estilo correcto sin resenas sigue pudiendo salir, detras de los que si tienen, y la respuesta dice que todavia no tiene resenas.

La trama no entra en la formula.

## 7. Disponibilidad

Por cada libro recomendado se listan sus ejemplares. La fuente es `copies` unido al prestamo `ACTIVE` de esa copia, si existe.

| `copies.status` | Que se dice | Fecha |
| --- | --- | --- |
| `AVAILABLE` | Libre en la sede de `copies.branch_id` | Ninguna. Se puede llevar ahora |
| `ON_LOAN` | Prestado | `loans.due_at` del prestamo activo. Es la devolucion prevista |
| `IN_TRANSFER` | En traslado entre sedes | No se presenta como libre ni se inventa una fecha de estanteria |
| `LOST` o `DAMAGED` | No se ofrece como ejemplar usable | Ninguna |

Si hay varios ejemplares, se dicen todos: libre en una sede y prestado en otra caben en la misma respuesta. El orden de esa lista lo pone el codigo: primero `AVAILABLE`, despues `ON_LOAN` por `due_at` mas cercano, despues el resto.

`due_at` usa el mismo reloj UTC que el repositorio de prestamos. El render formatea la fecha en `Europe/Madrid`, que es la zona de las sedes del seed. No se recalcula el plazo con la tabla de dias de Bronce, Plata u Oro: el prestamo ya tiene su fecha.

## 8. Herramienta

Una sola herramienta de lectura, `recommend_books`. El modelo no recibe SQL.

Entrada:

- `genre`, obligatorio, uno de la lista de la seccion 4
- `query` opcional, el resto de la frase del usuario, para el bonus de palabras
- `branchId` opcional, si pidio una sede
- `availableOnly` opcional, si pidio un ejemplar libre ahora
- `limit` opcional, por defecto 3, maximo 5

Salida, ya ordenada:

- `materialId`, `title`, `genre`
- `ratingAvg`, `ratingCount`, `bayesian`
- `quote`: texto exacto de una resena, o null. Se elige la mas reciente entre las de nota mas alta
- `copies`: `copyId`, `branchId`, `branchName`, `status`, `dueAt`

Si `availableOnly` es verdadero, se quedan los libros con al menos un ejemplar `AVAILABLE` en la sede pedida, o en cualquiera si no pidio sede. En una pregunta general el libro prestado sigue saliendo, con su fecha. Solo se filtra cuando el usuario pide un ejemplar libre ahora.

Si el estilo no tiene libros, la salida va vacia y el render lo dice.

Cierre que devuelve el modelo:

```json
{
  "intent": "recommend",
  "intro": "Esto es lo que mas estan valorando los socios en ese estilo.",
  "refs": ["mat_lib_014"]
}
```

`intro` no lleva digitos, fechas ni titulos que no esten en `refs`. `refs` solo puede citar `materialId` de esta respuesta de herramienta.

## 9. Anclaje

`GroundingGuard` corre antes de publicar.

Tira la frase del modelo, y deja el render, si `intro` trae un numero, una fecha o un titulo que no este en `refs`. Tira una cita si no es subcadena de una resena de ese libro en el payload. Tira un `materialId` que no haya vuelto en la herramienta.

`AnswerRenderer` rellena nota, numero de resenas, sede, estado y `dueAt` desde el JSON. Dos llamadas con el mismo payload producen el mismo bloque de hechos. El idioma del bloque sigue el locale `es` o `en` de la peticion.

No hay streaming. La respuesta sale cuando el anclaje ha pasado, para no mostrar una fecha que luego se corrige.

`POST /assistant/chat` pide el JWT que ya usa la API. Sin `LLM_API_KEY` responde 503 y el catalogo, los prestamos y las resenas siguen funcionando. El cuerpo lleva `message`, `conversationId` opcional y `locale`.

La traza plegada del turno muestra `genre`, la herramienta, `grounding` y la version del prompt. El prompt vive en `apps/api/src/assistant/prompts/assistant.system.md` y cambia por PR.

## 10. Evaluacion

Entran en CI, sin proveedor real. El doble del modelo solo elige `genre` y `refs`.

| Caso | Resultado |
| --- | --- |
| "de miedo" | `genre = TERROR` y ningun libro de otro estilo |
| Un 5 con una resena y un 4,4 con veinte, misma C de prueba | El de veinte queda por encima |
| Pregunta con "miedo lento" y esa frase solo esta en un libro del estilo | Ese libro recibe el bonus y la cita es subcadena |
| Ejemplar `AVAILABLE` en Norte y otro `ON_LOAN` en Sur | La respuesta dice las dos sedes y el `due_at` del prestamo de Sur |
| Ejemplar `IN_TRANSFER` | No dice que este libre ni inventa fecha |
| El doble escribe "vuelve el dia 99" | Esa frase no sale. La fecha publicada es `due_at` |
| Libro que no existe | No aparece |
| Socio sin prestamo de esa obra | `PUT` de la resena responde 403 y el orden no cambia |
| Despues de una resena nueva de 5 | El `bayesian` de ese libro cambia respecto al calculo anterior |

El set de orden y el de citas viven en `apps/api/test/assistant/`. Fallar aqui es fallar el build.

## 11. Demo

1. Entrar como socio y preguntar por terror. Anotar el primer titulo, su nota y un ejemplar prestado con fecha.
2. Abrir la ficha y comprobar que la sede y la fecha coinciden con el prestamo.
3. Con otro socio que si tuvo ese libro, publicar una resena alta sobre un titulo que habia salido detras.
4. Repetir la misma pregunta. El orden cambia, y la cita nueva es el texto recien guardado.
5. Pedir "romantico para llevarme hoy". Solo salen libros con un ejemplar `AVAILABLE`.
6. Quitar la clave del modelo. El chat avisa. Crear una resena desde la ficha sigue funcionando.

## 12. Fases

| Fase | Entrega | Prueba |
| --- | --- | --- |
| 0 | Columna `genre`, tabla de resenas, seed de libros con estilo, copias libres y prestadas, y unas resenas ya escritas | Un libro de terror tiene ejemplar en dos sedes con estados distintos |
| 1 | `PUT`/`GET`/`DELETE` de resenas y la formula de la seccion 6, todavia sin chat | Casos de orden, de 403 y de cita exacta |
| 2 | `recommend_books` con ejemplares, `due_at` y sede | El caso de Norte libre y Sur prestado |
| 3 | `POST /assistant/chat`, prompt, anclaje y render | El doble no puede colar una fecha distinta |
| 4 | Ficha con formulario de resena, panel de chat y traza plegada | El recorrido de la seccion 11 |

Cada fase deja `main` usable. El chat no se abre antes de que la herramienta devuelva sede y fecha de verdad.

## 13. Fuera de este plan

- Sinopsis, trama o un indice semantico del argumento.
- Recomendar peliculas o juegos por este mismo chat.
- Mas de un estilo principal por libro.
- El modelo creando prestamos, reservas o resenas. La resena se publica en la ficha, con el boton a la vista.
- Entrenar un modelo con las resenas.

Mas adelante, si el texto de las resenas crece mucho, se puede embeber solo ese texto. Hasta entonces la formula y la coincidencia de palabras se pueden testear sin un proveedor de vectores.

## 14. Criterios de aceptacion

- Una pregunta por un estilo solo recomienda libros de ese estilo que existen en el catalogo.
- El orden cambia cuando entra, se edita o se borra una resena, y el cambio coincide con la formula.
- Ninguna cita publicada esta fuera del texto guardado.
- Cada ejemplar dice su sede y su estado. Si esta prestado, la fecha es el `due_at` del prestamo activo.
- Un ejemplar libre y otro prestado del mismo titulo se explican los dos.
- Quien no tuvo el libro no deja resena.
- Sin clave de modelo, el chat responde 503 y las resenas se siguen publicando.
- El README raiz y `docs/README.md` siguen enlazando este plan mientras sea la propuesta vigente.

## 15. Como se mantiene este documento

Un PR que implemente una fase actualiza la seccion 12. Si cambia el enum de estilos, la formula o el significado de la fecha prevista, lo documenta en el mismo PR. La trama no se reintroduce como atajo para "que el modelo entienda el libro": para eso estan el estilo y las resenas.
