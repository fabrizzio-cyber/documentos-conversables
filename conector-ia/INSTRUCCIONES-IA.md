# Cómo usar las plantillas con ChatGPT, Claude, Gemini u otra IA

Existen dos formas de llenar cualquier documento conversable con inteligencia artificial:

---

## Opción 1 — Cero instalación (ChatGPT web, Claude web, Gemini web)

1. Abra la plantilla `.md` (por ejemplo `plantillas/ec/carta-cese-cobranza-abusiva.md`) o use el botón **«¿Usa ChatGPT o Claude? Versión para IA»** de la página web.
2. Copie el bloque de instrucciones + plantilla y péguelo en una conversación nueva de su asistente de IA.
3. Cuéntele su caso con sus propias palabras (por ejemplo: *«Soy de Quito, me llaman de una cobranza del Banco Ejemplo a mi mamá a las 9 de la noche desde hace dos semanas, ella no firmó como garante»*).
4. La IA le hará solo las preguntas que falten, respetará las compuertas legales (como verificar si su familiar firmó o no como garante) y **nunca le pedirá su número de cédula** (`sensible: true`).
5. Copie la carta resultante, escriba su cédula a mano antes de firmar y adjunte su registro de comunicaciones.

---

## Opción 2 — Servidor MCP local (Claude Desktop, Claude Code, Antigravity, Cursor)

Este repositorio incluye un **servidor MCP sin dependencias externas** (`conector-ia/servidor-mcp.mjs`) que corre en Node 20+ directamente sobre las plantillas locales y el motor PDF.

### Configuración en Claude Desktop / Claude Code / Antigravity

Agregue esta entrada en su archivo de configuración MCP:

```json
{
  "mcpServers": {
    "documentos-conversables": {
      "command": "node",
      "args": ["/RUTA/ABSOLUTA/A/documentos-conversables/conector-ia/servidor-mcp.mjs"]
    }
  }
}
```

### Herramientas que expone el servidor MCP

| Herramienta | Qué hace |
|---|---|
| `listar_plantillas` | Lista las plantillas disponibles por país con título, versión y base legal. |
| `leer_plantilla` | Devuelve los campos, preguntas, compuertas `condicion_previa` y qué campos son `sensible: true` (prohibidos de pedir). |
| `validar_y_redactar` | Valida respuestas contra el estándar, aplica compuertas jurídicas (`si` / `no` / `no_se`), descarta cualquier dato sensible y devuelve la carta lista + el texto de correo sugerido. |
| `generar_pdf` | Genera en su equipo el PDF editorial oficial con tipografías OFL de la casa y campos AcroForm rellenables en los espacios sensibles. |
