#!/usr/bin/env node
/**
 * Servidor MCP (Model Context Protocol, JSON-RPC 2.0 sobre stdio) sin dependencias externas
 * para el estándar `documento-conversable/1`.
 *
 * Permite a Claude, Antigravity, Cursor u otros clientes MCP:
 *  - Listar plantillas públicas disponibles en `/plantillas/`
 *  - Inspeccionar campos, compuertas jurídicas previas y campos sensibles (`sensible: true`)
 *  - Validar y redactar documentos respetando estrictamente privacidad y compuertas jurídicas
 *  - Generar el PDF editorial oficial en disco local (con AcroForm en datos sensibles)
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import {
  parsearDocumento,
  resolverCorreoSugerido,
  resolverCuerpo,
  validarRespuestas,
} from "../motor/parser.mjs";
import { generarPdfDocumento } from "../motor/pdf.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR_PLANTILLAS = path.join(RAIZ, "plantillas");

function descubrirPlantillas() {
  const resultado = [];
  if (!fs.existsSync(DIR_PLANTILLAS)) return resultado;
  const recorrer = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        recorrer(full);
      } else if (ent.isFile() && ent.name.endsWith(".md")) {
        try {
          const md = fs.readFileSync(full, "utf-8");
          const doc = parsearDocumento(md);
          resultado.push({
            id: doc.meta.id,
            pais: doc.meta.pais,
            idioma: doc.meta.idioma,
            version: doc.meta.version,
            titulo: doc.meta.titulo,
            subtitulo: doc.meta.subtitulo || "",
            base_legal: doc.meta.base_legal || [],
            ruta_relativa: path.relative(RAIZ, full),
            doc,
          });
        } catch {
          // Ignorar archivos que no sigan el estándar
        }
      }
    }
  };
  recorrer(DIR_PLANTILLAS);
  return resultado;
}

function buscarPorId(id) {
  return descubrirPlantillas().find((p) => p.id === id) || null;
}

const HERRAMIENTAS = [
  {
    name: "listar_plantillas",
    description: "Lista todas las plantillas jurídicas disponibles en estándar documento-conversable/1.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "leer_plantilla",
    description: "Devuelve la ficha completa de campos, compuertas jurídicas previas (condicion_previa), aviso y qué campos son sensibles (nunca pedirlos al usuario).",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "Identificador de la plantilla (ej. carta-cese-cobranza-abusiva)." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "validar_y_redactar",
    description: "Valida las respuestas recopiladas a partir del relato del usuario, aplica compuertas jurídicas previas, descarta cualquier campo sensible y devuelve la carta redactada + correo sugerido.",
    inputSchema: {
      type: "object",
      required: ["id", "respuestas"],
      properties: {
        id: { type: "string" },
        respuestas: { type: "object", description: "Mapa id_campo -> valor (nunca incluya cédula ni datos sensibles)." },
        respuestas_previas: {
          type: "object",
          description: "Mapa id_casilla -> 'si' | 'no' | 'no_se' para las compuertas condicion_previa.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "generar_pdf",
    description: "Genera el PDF editorial oficial en disco local con tipografías de la casa y campos AcroForm en los datos sensibles dejados en blanco.",
    inputSchema: {
      type: "object",
      required: ["id", "ruta_salida"],
      properties: {
        id: { type: "string" },
        ruta_salida: { type: "string", description: "Ruta absoluta donde guardar el archivo .pdf." },
        respuestas: { type: "object" },
        respuestas_previas: { type: "object" },
        modo_en_blanco: { type: "boolean" },
        sobrescribir: { type: "boolean", description: "Solo con true reemplaza un archivo que ya exista en ruta_salida." },
      },
      additionalProperties: false,
    },
  },
];

async function ejecutarHerramienta(nombre, args = {}) {
  if (nombre === "listar_plantillas") {
    const lista = descubrirPlantillas().map(({ doc: _doc, ...meta }) => meta);
    return { content: [{ type: "text", text: JSON.stringify({ plantillas: lista }, null, 2) }] };
  }

  if (nombre === "leer_plantilla") {
    const p = buscarPorId(args.id);
    if (!p) throw new Error(`Plantilla no encontrada: ${args.id}`);
    const resumen = {
      id: p.doc.meta.id,
      titulo: p.doc.meta.titulo,
      pais: p.doc.meta.pais,
      version: p.doc.meta.version,
      aviso: p.doc.meta.aviso,
      base_legal: p.doc.meta.base_legal,
      condicion_documento: p.doc.meta.condicion_documento || null,
      regla_privacidad: "JAMÁS solicite al usuario los campos marcados con sensible: true; se dejan en blanco para completar a mano.",
      campos: p.doc.meta.campos,
    };
    return { content: [{ type: "text", text: JSON.stringify(resumen, null, 2) }] };
  }

  if (nombre === "validar_y_redactar") {
    const p = buscarPorId(args.id);
    if (!p) throw new Error(`Plantilla no encontrada: ${args.id}`);
    const val = validarRespuestas(p.doc, args.respuestas || {}, args.respuestas_previas || {});
    const cuerpoLimpio = val.bloqueadoDocumento
      ? ""
      : resolverCuerpo(p.doc, val.valores, { modoEnBlanco: false, marcarAcroForm: false })
          .replace(/<<BOX:1>>/g, "[X]")
          .replace(/<<BOX:0>>/g, "[ ]")
          .replace(/&nbsp;/g, "");
    const correo = val.bloqueadoDocumento ? { asunto: "", cuerpo: "" } : resolverCorreoSugerido(p.doc, val.valores);
    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          valido: val.valido,
          bloqueado_documento: val.bloqueadoDocumento,
          errores: val.errores,
          advertencias: val.advertencias,
          documento_markdown: cuerpoLimpio,
          correo_sugerido: correo,
          nota_privacidad: "Los campos sensibles (como la cédula) quedaron en blanco por diseño para completarse a mano.",
        }, null, 2),
      }],
    };
  }

  if (nombre === "generar_pdf") {
    const p = buscarPorId(args.id);
    if (!p) throw new Error(`Plantilla no encontrada: ${args.id}`);
    const salida = path.resolve(String(args.ruta_salida || ""));
    if (!salida.endsWith(".pdf")) throw new Error("ruta_salida debe terminar en .pdf");
    if (fs.existsSync(salida) && args.sobrescribir !== true) {
      throw new Error(`Ya existe un archivo en ${salida}. Elija otra ruta o confirme con sobrescribir: true.`);
    }
    const res = await generarPdfDocumento(p.doc, args.respuestas || {}, {
      respuestasPrevias: args.respuestas_previas || {},
      modoEnBlanco: Boolean(args.modo_en_blanco),
    });
    if (!args.modo_en_blanco && res.validacion.bloqueadoDocumento) {
      throw new Error(res.validacion.errores[0]?.mensaje || "Este modelo no aplica según la verificación previa.");
    }
    fs.mkdirSync(path.dirname(salida), { recursive: true });
    fs.writeFileSync(salida, res.bytes);
    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          ok: true,
          ruta: salida,
          bytes: res.bytes.length,
          paginas: res.paginas,
          campos_acroform: res.camposAcroForm,
          advertencias: res.validacion.advertencias,
        }, null, 2),
      }],
    };
  }

  throw new Error(`Herramienta desconocida: ${nombre}`);
}

function responder(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", async (linea) => {
  const txt = linea.trim();
  if (!txt) return;
  let req;
  try {
    req = JSON.parse(txt);
  } catch {
    responder({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido" } });
    return;
  }
  const { id, method, params } = req;
  if (id === undefined || id === null) return; // Notificación sin respuesta esperada

  try {
    if (method === "initialize") {
      responder({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "documentos-conversables", version: "1.0.0" },
        },
      });
      return;
    }
    if (method === "tools/list") {
      responder({ jsonrpc: "2.0", id, result: { tools: HERRAMIENTAS } });
      return;
    }
    if (method === "tools/call") {
      const res = await ejecutarHerramienta(params?.name, params?.arguments || {});
      responder({ jsonrpc: "2.0", id, result: res });
      return;
    }
    responder({ jsonrpc: "2.0", id, error: { code: -32601, message: `Método no soportado: ${method}` } });
  } catch (e) {
    responder({ jsonrpc: "2.0", id, error: { code: -32000, message: e.message || String(e) } });
  }
});
