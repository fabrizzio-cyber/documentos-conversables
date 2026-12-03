# Estándar `documento-conversable/1`

Un **documento conversable** es un único archivo Markdown (`.md`) con dos partes:

1. **Ficha de metadatos y campos** (YAML al inicio, entre líneas `---`).
2. **Cuerpo del documento** (Markdown sobrio con marcas `[[campo]]` y `[[casilla:id]]`).

De esa **única fuente** salen automáticamente:
- el PDF con diseño editorial listo para firmar (incluidos campos AcroForm en los espacios sensibles dejados en blanco),
- el cuestionario guiado paso a paso en el teléfono (100 % local, sin servidor), y
- la versión lista para que cualquier asistente de IA llene el escrito a partir de un relato en lenguaje natural.

## Reglas obligatorias del estándar

1. **Privacidad por diseño (`sensible: true`):**
   - Cédula, pasaporte, RUC personal, números de cuenta bancaria, tarjetas, contraseñas o datos de salud deben llevar `sensible: true`.
   - Un campo `sensible: true` **no puede** declarar `pregunta` ni `obligatorio: true` en la plantilla.
   - En asistentes de IA externos y servidores MCP (`permitirSensibles: false`, valor por defecto), los campos sensibles quedan bloqueados y se entregan como línea en blanco / campo AcroForm editable. Únicamente en un generador 100 % local sin servidor ni almacenamiento (como la PWA offline) puede ofrecerse su llenado opcional (`permitirSensibles: true`), dejando el espacio AcroForm si la persona prefiere no escribirlo.
   - **En cualquier IA externa (ChatGPT, Claude, servidor MCP):** nunca se solicita ni se acepta ese dato; el documento siempre deja el espacio en blanco para escribir a mano.
   - **En un generador 100 % local sin servidor (como la PWA del teléfono):** el usuario puede elegir escribirlo de forma **opcional** para descargar el PDF listo para firmar (los datos nunca salen de su dispositivo ni se guardan), o dejarlo en blanco para que el PDF genere un campo editable (AcroForm) y completarlo a mano.
2. **Compuertas jurídicas previas (`condicion_previa`):**
   - Cuando marcar una casilla o afirmar un hecho depende de una condición jurídica previa (por ejemplo, si el familiar al que llaman firmó o no como garante/codeudor), la ficha declara `condicion_previa` con `pregunta`, `bloquea_si` (`si` / `no` / `no_se`), `mensaje_bloqueo` y opcionalmente `advierte_si` / `mensaje_advertencia`.
   - Toda interfaz (web o IA) debe formular esa compuerta **antes** de permitir marcar la casilla.
3. **Campos derivados (`tipo: derivado`):**
   - Valores calculables (como `fecha_larga`) se declaran como `tipo: derivado` con su `formula` (`fecha_larga_hoy`, etc.) y nunca se preguntan al usuario.
4. **Trazabilidad y responsabilidad jurídica:**
   - Toda plantilla debe incluir `pais`, `version` (`AAAA-MM-DD`), `firma`, `aviso` y al menos una norma verificable en `base_legal`.
   - Queda prohibido incluir secciones internas de trabajo («Uso interno», notas privadas o datos reales de personas).
5. **Integridad de marcas en el cuerpo:**
   - Toda marca `[[id]]` o `[[casilla:id]]` en el cuerpo debe corresponder a un campo declarado en `campos`.
   - Todo campo no derivado y no sensible debe aparecer al menos una vez en el cuerpo (salvo que solo sirva para un campo derivado).

## Sintaxis de marcas en el cuerpo

| Marca | Uso |
|---|---|
| `[[id]]` | Inserta el valor del campo `id`. Si es `sensible: true`, deja línea en blanco / campo AcroForm. |
| `[[casilla:id]]` | Dibuja una casilla marcada (`☑` / vectorial) si `id` es verdadero, o vacía (`☐`) si es falso. |
| `[[solo_en_blanco]]...[[/solo_en_blanco]]` | Fragmento que solo aparece en el modelo en blanco (p. ej., «marque las que correspondan»). |
| `[[si:id]]...[[/si]]` | Opcional: muestra el fragmento interior solo si el campo `id` tiene valor (útil para detalles opcionales como el parentesco cuando la casilla está marcada). |
| `[[si_condicion:valor]]...[[/si_condicion]]` | Muestra el fragmento según la respuesta de `condicion_documento` (`no` o `no_se`), permitiendo evitar afirmaciones categóricas cuando la persona respondió «no estoy seguro». En el modelo en blanco se usa la variante `no`. |

## Documento llenado frente a modelo en blanco

- **Modelo en blanco:** muestra todas las casillas vacías y los fragmentos `[[solo_en_blanco]]`.
- **Documento llenado:** solo constan los hechos que ocurrieron. Las líneas de casillas no marcadas se omiten, de modo que el escrito no afirma nada que la persona no haya confirmado (por ejemplo, un anexo que no tiene).
- `minimo_casillas` (`grupo`, `cantidad`, `mensaje`) exige marcar al menos esa cantidad de casillas del grupo antes de generar el documento llenado.

## Tipos de campo de fecha

- `fecha`: día exacto (`AAAA-MM-DD` → «15 de octubre de 2026»).
- `mes`: mes y año (`AAAA-MM` → «octubre de 2026»; si se entrega `AAAA-MM-DD` → «el 15 de octubre de 2026»). Úselo cuando la persona normalmente no recuerda el día exacto.

## Validación oficial

El esquema formal está en [`esquema.json`](./esquema.json) y el validador sin dependencias en [`validar.mjs`](./validar.mjs):

```bash
node estandar/validar.mjs plantillas/ec/carta-cese-cobranza-abusiva.md
```
