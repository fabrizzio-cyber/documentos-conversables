# Documentos conversables + Skill de redacción jurídica

> Plantillas jurídicas en español escritas de forma que **cualquier persona** las llena paso a paso desde su teléfono —sin servidor, sin cookies y sin compartir datos sensibles— y **cualquier IA** (Claude, ChatGPT u otro asistente) las entiende y las llena a partir de un relato con sus palabras.

Proyecto abierto impulsado por el Estudio del abogado **Fabrizio Zavala** ([fabriziozavala.com](https://fabriziozavala.com), Quito, Ecuador).

---

## Qué incluye este repositorio

1. **Estándar `documento-conversable/1`** ([`estandar/ESPECIFICACION.md`](estandar/ESPECIFICACION.md) · [`estandar/esquema.json`](estandar/esquema.json) · [`estandar/validar.mjs`](estandar/validar.mjs)):
   - Cada modelo es **un solo archivo `.md`** (arriba su ficha YAML de campos, compuertas jurídicas y privacidad; abajo el texto con marcas `[[campo]]` y `[[casilla:id]]`).
   - **Privacidad por diseño:** en la PWA local todo ocurre dentro del dispositivo (la cédula es opcional y nunca se envía a ningún servidor); en asistentes de IA externos y en el servidor MCP, los campos `sensible: true` se bloquean por defecto para que nadie comparta su cédula con una IA externa y quedan como espacio editable (AcroForm) en el PDF.
   - **Compuertas jurídicas previas (`condicion_previa`):** antes de marcar una casilla delicada (por ejemplo, cobros a un familiar), el estándar obliga a verificar primero si esa persona firmó como garante o codeudor.
2. **Página web instalable en el teléfono (PWA, sin servidor)** ([`pagina/`](pagina/)):
   - HTML5 + CSS + JavaScript puro, **cero CDN externos**, **cero cookies**, **cero analítica** y funcionamiento **100 % sin internet** tras la primera carga.
   - Genera el PDF editorial directamente en el dispositivo (tipografías OFL *Charis SIL* y *Montserrat* empaquetadas localmente), listo para descargar o compartir, más el texto sugerido para enviarlo por correo.
   - Incluye el botón **«¿Usa ChatGPT o Claude? Versión para IA»** para llenar la plantilla conversando en cualquier asistente externo.
3. **Motor compartido y conector para IA externa (MCP)** ([`motor/`](motor/) · [`conector-ia/`](conector-ia/)):
   - `motor/parser.mjs` y `motor/pdf.mjs` corren sin cambios en Node 20+ y en el navegador.
   - `conector-ia/servidor-mcp.mjs`: servidor MCP (`stdio`) sin dependencias externas para que Claude Desktop, Claude Code, Antigravity o Cursor llenen plantillas respetando campos sensibles y compuertas jurídicas.
4. **Skill de redacción jurídica para abogados latinos** ([`skill-redaccion-juridica/SKILL.md`](skill-redaccion-juridica/SKILL.md)):
   - Técnica general de redacción forense y administrativa en español latinoamericano: escribir como abogado y no como IA, estructura de escritos, citas verificables (cero invención de artículos), técnica legislativa en reformas, revisión de comas y tildes, y cuatro ejemplos *antes / después*.

---

## Plantillas disponibles

| País | Plantilla | Base legal |
|---|---|---|
| EC | [`plantillas/ec/carta-cese-cobranza-abusiva.md`](plantillas/ec/carta-cese-cobranza-abusiva.md) | LODC arts. 47 y 49 (RO S-1, 11-II-2022), COMF art. 158.1, LOPDP arts. 7, 10, 15 y 16, Resolución SPDP-SPD-2026-0052-R (firmada el 25-XI-2026; pendiente de publicación en el RO) |
| EC | [`plantillas/ec/carta-tercero-cese-cobranza.md`](plantillas/ec/carta-tercero-cese-cobranza.md) | LOPDP arts. 7, 10, 13, 15 y 16 (RO 5S-459, 26-V-2021), LODC art. 49 (RO S-1, 11-II-2022), Resolución SPDP-SPD-2026-0052-R arts. 11 y 13 (firmada el 25-XI-2026; pendiente de publicación en el RO) |

---

## Cómo probarlo localmente

Requiere únicamente **Node.js 20+** (no hace falta `npm install`):

```bash
# Validar la plantilla oficial
node estandar/validar.mjs plantillas/ec/carta-cese-cobranza-abusiva.md

# Ejecutar las baterías de pruebas (estándar, PDF, PWA y servidor MCP)
node pruebas/probar_fase1.mjs
node pruebas/probar_fase2.mjs
node pruebas/probar_fase5.mjs

# Servir la PWA en local (ej. con Python 3) y abrir http://127.0.0.1:8080/pagina/
python3 -m http.server 8080 --bind 127.0.0.1
```

---

## Licencias y terceros empaquetados

Este trabajo se comparte de forma abierta y gratuita para que **nadie lucre con él y cualquier mejora siga siendo siempre libre**:

- **Código fuente propio** (`estandar/validar.mjs`, `motor/parser.mjs`, `motor/pdf.mjs`, `pagina/`, `conector-ia/`, `pruebas/`): licencia **GNU AGPL-3.0** ([`LICENSE`](LICENSE)).
- **Plantillas jurídicas, especificación y skill** (`plantillas/`, `estandar/ESPECIFICACION.md`, `skill-redaccion-juridica/`): **Creative Commons Atribución-NoComercial-CompartirIgual 4.0 Internacional (`CC BY-NC-SA 4.0`)** ([`LICENSE-CONTENIDO`](LICENSE-CONTENIDO)).
- **Librerías empaquetadas localmente (sin CDN)** en `motor/vendor/`: `pdf-lib` (**MIT**) y `@pdf-lib/fontkit` (**MIT**) — ver [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).
- **Tipografías empaquetadas localmente (sin CDN)** en `motor/fuentes/`: *Charis SIL* (SIL Open Font License 1.1) y *Montserrat* (SIL Open Font License 1.1).

---

## English summary

**Conversational Legal Templates (`documento-conversable/1`) + Latin American Legal Writing Skill**

An open, privacy-first specification for Spanish-language legal templates designed so that **any person** can complete them step by step on a phone —100 % client-side, offline-capable PWA, zero servers, zero cookies, zero external CDNs— and **any AI assistant** (Claude, ChatGPT, or an MCP client) can fill them safely from a plain-language story.

- **Single source of truth:** one `.md` file with a YAML field schema (`estandar/esquema.json`) drives the offline phone UI, the branded AcroForm PDF generator (`motor/pdf.mjs`), and the zero-dependency MCP server (`conector-ia/servidor-mcp.mjs`).
- **Privacy and legal guardrails by design:** sensitive fields (`sensible: true`, such as national ID numbers) are never requested in the UI or by AI—they remain blank AcroForm fields to complete by hand—and legal preconditions (`condicion_previa`, such as verifying guarantor status) gate checkboxes automatically.
- **Legal writing skill:** `skill-redaccion-juridica/SKILL.md` provides reusable Latin American legal drafting discipline (concise lawyer prose, verifiable statutory citations, legislative amendment syntax, punctuation, and before/after examples).
- **Licenses:** GNU AGPL-3.0 for code (`LICENSE`), CC BY-NC-SA 4.0 for templates and skill (`LICENSE-CONTENIDO`), and MIT for bundled PDF libraries (`THIRD-PARTY-NOTICES.md`).

---

*Aviso legal: los modelos de este repositorio son guías generales gratuitas y no constituyen asesoría legal ni relación abogado-cliente. Para un caso concreto, consulte a un abogado.*
