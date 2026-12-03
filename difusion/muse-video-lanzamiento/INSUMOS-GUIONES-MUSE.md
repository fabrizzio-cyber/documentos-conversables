# Insumos oficiales para Muse — Guiones de SARA sobre «Documentos Conversables»

> **Regla editorial invariable:** SARA habla **siempre de usted** (español ecuatoriano profesional, claro y sereno). Cero datos reales de clientes, cero promesas exageradas.

Este documento entrega a **Muse** los **3 bloques de insumo** exactos para elaborar los guiones de SARA (tanto la pieza corta de lanzamiento ≤ 40 s como el tutorial paso a paso):

---

## Bloque 1 — Qué es «Documentos Conversables» (definición clara para SARA)

- **Definición en una frase:** es una herramienta gratuita, privada y de código abierto del **Estudio del abogado Fabrizio Zavala** (`fabriziozavala.com`) que permite a cualquier persona en Ecuador generar cartas jurídicas formales y actualizadas en **menos de 2 minutos**, desde su propio teléfono o con su inteligencia artificial favorita.
- **Por qué se llama «conversable»:** porque un mismo archivo inteligente sirve para **dos mundos a la vez**:
  1. **En el teléfono o computadora (sin saber leyes):** se abre como una conversación guiada de preguntas simples, una por una.
  2. **En ChatGPT, Claude u otro asistente de IA:** la persona puede subir o pegar la plantilla y contar su caso con sus propias palabras; la IA entiende las reglas legales del archivo y llena la carta sin inventar artículos ni pedir datos prohibidos.
- **Qué documentos incluye hoy (Ecuador):**
  1. **Carta para frenar la cobranza abusiva (para el titular de la deuda):** cuando llaman fuera de horario (antes de 7h00 o después de 20h00), en fines de semana o feriados, más de una vez al día, desde números ocultos, cobran recargos no pactados o molestan a familiares.
  2. **Carta por deuda de un tercero o familiar:** cuando llaman o escriben a una persona por una deuda que **no es suya**; exige cese inmediato, eliminación de su número y que le informen de dónde obtuvieron sus datos personales.
- **Base legal real (para contexto de Muse — en cámara basta decir «respaldado en la ley ecuatoriana vigente»):** Ley Orgánica de Defensa del Consumidor (arts. 47 y 49), Ley Orgánica de Protección de Datos Personales (arts. 7, 10, 13, 15 y 16), Código Orgánico Monetario y Financiero (art. 158.1) y Resolución SPDP-SPD-2026-0052-R.

---

## Bloque 2 — Seguridad, privacidad y sellos de licencias abiertas

*(Nota de rigor para Muse: presentar las garantías técnicas como **arquitectura verificable de privacidad** y los sellos **GNU / CC / MIT** como **licencias internacionales abiertas**, nunca como certificaciones gubernamentales.)*

### A. Garantías técnicas de seguridad y privacidad (verificables en el código abierto)
1. **100 % en su dispositivo, cero servidores:** nada de lo que usted escribe se envía por internet ni pasa por servidores del Estudio ni de terceros. El PDF se arma dentro de su propio teléfono.
2. **Sin registro, sin cuentas, sin cookies y sin rastreo:** no pide correo para entrar, no guarda historial en el navegador (`localStorage`/`cookies` = cero) y no usa rastreadores publicitarios ni CDNs externos.
3. **Funciona incluso sin internet (PWA):** después de abrirla la primera vez, puede usarla en modo avión.
4. **Protección inteligente de su cédula:**
   - En el generador local de su teléfono, incluir su cédula es **opcional** (porque nunca sale del dispositivo; si la deja vacía, el PDF deja un espacio editable para llenarla a mano).
   - Cuando usa **ChatGPT, Claude o un conector MCP**, el sistema **bloquea pedir la cédula por defecto** para que usted nunca comparta ese dato con una IA externa.
5. **Filtros jurídicos automáticos (compuertas legales):** antes de afirmar algo delicado —por ejemplo, que un familiar no tiene relación con la deuda— el sistema pregunta obligatoriamente si firmó como garante o codeudor, evitando errores legales.

### B. Logotipos oficiales de licencias abiertas y marca (archivos en `logos/`)
- **Estudio del abogado Fabrizio Zavala** (`logos/logo-fabrizio-zavala-negativo.svg` y `logos/logo-fabrizio-zavala.svg`): autoría jurídica y diseño de las plantillas.
- **GNU AGPL-3.0 — logo oficial original** (`logos/gnu-agplv3-oficial.png`, de `gnu.org`): licencia libre del código fuente propio — cualquiera puede auditar que no rastrea ni envía datos, y nadie puede apropiarse del motor para cerrarlo.
- **Creative Commons `BY-NC-SA 4.0` — logo oficial original** (`logos/cc-by-nc-sa-oficial.svg`, de `creativecommons.org`): licencia de las cartas y guías — gratuitas para todos, con atribución al Estudio, **prohibido lucrar con ellas (No Comercial)** y cualquier mejora sigue siendo libre.
- **Open Source Initiative / Licencia `MIT` — logos oficiales originales** (`logos/osi-oficial.png` y `logos/mit-badge-oficial.svg`): licencia abierta de los componentes locales de generación de PDF sin servidor (`pdf-lib`).

---

## Bloque 3 — Tutorial de uso paso a paso (insumo para la demostración de SARA)

### Ruta A — Desde su teléfono o computadora (la más rápida, < 2 minutos)
1. **Paso 1 · Ingrese y elija su caso:** abra `modelos.fabriziozavala.com` (o desde `fabriziozavala.com/codigo-abierto/`). Escoja si la deuda es suya (*Carta de cese de cobranza*) o si le llaman por la deuda de otra persona (*Carta por deuda de un tercero*).
2. **Paso 2 · Verificación previa (si aplica):** si eligió la carta de tercero, responda si firmó o no como garante/codeudor. Si sí firmó, el sistema le avisa y le cambia a la carta correcta; si no está seguro, usa una redacción cautelar pidiendo que le exhiban el documento.
3. **Paso 3 · Responda preguntas simples paso a paso:** ciudad, nombre de la entidad (banco, cooperativa o casa comercial), sus nombres, desde qué mes ocurren las llamadas, marque solo los hechos que sí ocurrieron y su correo/teléfono para recibir respuesta.
4. **Paso 4 · Cédula opcional:** decida si quiere escribir su cédula para que salga impresa (no sale de su teléfono) o dejarla en blanco para escribirla a mano antes de firmar.
5. **Paso 5 · Descargue su PDF y envíelo:** toque **«Descargar carta en PDF»**. Además, la página le deja listo el **asunto y texto del correo** para copiar y pegar, o puede imprimirla, firmarla y entregarla en ventanilla pidiendo sello de recibido.
6. **Paso 6 · Guarde su respaldo:** la entidad tiene **15 días** de plazo legal para responder y eliminar los datos indebidos. Si incumple, puede escribir **COBRANZA** a SARA para evaluar acciones ante las autoridades de control.

### Ruta B — Si prefiere llenarla conversando con ChatGPT o Claude
1. Toque el botón **«Usar con ChatGPT / Claude»** en la barra superior de la página.
2. Elija **«Copiar instrucciones + plantilla»** (o descargue el archivo `.md`).
3. Péguelo en su chat de ChatGPT o Claude y cuéntele su situación con sus palabras. La IA le hará solo las preguntas que falten, nunca le pedirá su cédula y le entregará el texto formal listo.

### Ruta C — Para desarrolladores, estudios jurídicos y agentes de IA
- Todo el repositorio (estándar `documento-conversable/1`, servidor MCP `conector-ia/servidor-mcp.mjs` y `skill-redaccion-juridica/SKILL.md`) está documentado en `fabriziozavala.com/codigo-abierto/` y en GitHub.

---

## Estructura sugerida de 3 actos para los guiones de Muse

1. **Acto 1 · Qué es (25 % del video):** SARA presenta *Documentos Conversables* de forma directa (qué problema resuelve y qué es).
2. **Acto 2 · Seguridad y licencias abiertas (25 % del video):** SARA explica que nada sale del teléfono (cero servidores, cero registro, cédula opcional) y muestra en pantalla los sellos del **Estudio + GNU AGPL-3.0 + CC BY-NC-SA 4.0 + MIT**.
3. **Acto 3 · Tutorial práctico + cierre (50 % del video):** SARA guía en 4 pasos visuales cómo elegir la carta, responder, descargar el PDF (o usar ChatGPT/Claude) y enviar el reclamo; cierra invitando a probarlo gratis en `modelos.fabriziozavala.com` o escribiendo **COBRANZA**.

---

## Activos visuales disponibles en esta carpeta
- `soporte-01-portada.jpg` — Portada «Documentos Conversables» + 2 cartas (9:16).
- `soporte-02-preguntas.jpg` — Paso a paso + sello *«Compatible con ChatGPT y Claude»* (9:16).
- `soporte-03-privacidad-pdf.jpg` — Privacidad local en el dispositivo + PDF formal (9:16).
- `soporte-04-cierre.jpg` — Tres canales (App local / IA / Código abierto) + cierre (9:16).
- `logos/logo-fabrizio-zavala-negativo.svg` y `logos/logo-fabrizio-zavala.svg`.
- `logos/sello-gnu-agpl-v3.svg`, `logos/sello-cc-by-nc-sa-4.0.svg`, `logos/sello-mit-pdf.svg`.
