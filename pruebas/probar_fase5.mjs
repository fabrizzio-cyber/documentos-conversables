#!/usr/bin/env node
/**
 * Batería de aceptación de Fase 5 (Conector MCP para IA externa).
 *
 * Lanza `conector-ia/servidor-mcp.mjs` por stdio y prueba el ciclo MCP completo:
 *  initialize -> tools/list -> listar_plantillas -> leer_plantilla
 *  -> validar_y_redactar (con garante sí/no y tentativa de cédula) -> generar_pdf.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srv = spawn(process.execPath, [path.join(RAIZ, "conector-ia/servidor-mcp.mjs")], {
  stdio: ["pipe", "pipe", "pipe"],
});

const rl = readline.createInterface({ input: srv.stdout });
const pendientes = new Map();
let seq = 0;

rl.on("line", (linea) => {
  const msg = JSON.parse(linea);
  const cb = pendientes.get(msg.id);
  if (cb) {
    pendientes.delete(msg.id);
    cb(msg);
  }
});

function llamar(method, params = {}) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timeout esperando ${method}`)), 8000);
    pendientes.set(id, (msg) => {
      clearTimeout(t);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    });
    srv.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
}

try {
  const init = await llamar("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "test", version: "1.0" } });
  assert.equal(init.serverInfo.name, "documentos-conversables");

  const listaTools = await llamar("tools/list");
  assert.equal(listaTools.tools.length, 4);

  const pl = JSON.parse((await llamar("tools/call", { name: "listar_plantillas", arguments: {} })).content[0].text);
  assert.ok(pl.plantillas.some((x) => x.id === "carta-cese-cobranza-abusiva"));

  const ficha = JSON.parse((await llamar("tools/call", { name: "leer_plantilla", arguments: { id: "carta-cese-cobranza-abusiva" } })).content[0].text);
  assert.ok(ficha.campos.some((c) => c.id === "cedula" && c.sensible === true));

  // Simular relato lleno por Claude/IA con garante=si (bloqueo) e intento de cédula (descartada)
  const red = JSON.parse((await llamar("tools/call", {
    name: "validar_y_redactar",
    arguments: {
      id: "carta-cese-cobranza-abusiva",
      respuestas: {
        ciudad: "Quito",
        entidad: "Banco Prueba S. A.",
        nombre_afectado: "Valeria Ejemplo",
        cedula: "1799999999",
        fecha_inicio_hechos: "2026-11-12",
        llamadas_a_terceros: true,
        parentesco_tercero: "madre",
        fuera_de_horario: true,
        correo_notificacion: "valeria@example.com",
        telefono_notificacion: "0998887766",
      },
      respuestas_previas: { llamadas_a_terceros: "si" },
    },
  })).content[0].text);

  assert.equal(red.valido, true);
  assert.ok(!red.documento_markdown.includes("1799999999"), "MCP jamás debe incluir cédula sensible");
  assert.ok(!red.documento_markdown.includes("Comunicaciones para cobrar a personas"), "Con garante=si el hecho 1 no debe constar en la carta llenada");
  assert.ok(!red.documento_markdown.includes("Adjunto el registro"), "Sin registro de llamadas la carta no debe afirmar el anexo");
  assert.ok(!red.documento_markdown.includes("marque las que correspondan"), "La carta llenada no lleva instrucciones del modelo en blanco");
  assert.ok(red.documento_markdown.includes("Desde el 12 de noviembre de 2026"), "Fecha exacta con artículo");
  assert.ok(red.documento_markdown.includes("[X] Llamadas o mensajes antes de las 7h00"), "Casilla fuera de horario debe quedar marcada");
  assert.ok(red.advertencias.length >= 1);

  const tmpPdf = path.join(RAIZ, ".tmp-pruebas-fase5.pdf");
  const pdfRes = JSON.parse((await llamar("tools/call", {
    name: "generar_pdf",
    arguments: {
      id: "carta-cese-cobranza-abusiva",
      ruta_salida: tmpPdf,
      respuestas: {
        ciudad: "Quito",
        entidad: "Banco Prueba S. A.",
        nombre_afectado: "Valeria Ejemplo",
        fecha_inicio_hechos: "2026-11-12",
        fuera_de_horario: true,
        correo_notificacion: "valeria@example.com",
        telefono_notificacion: "0998887766",
      },
    },
  })).content[0].text);
  assert.equal(pdfRes.ok, true);
  assert.ok(fs.existsSync(tmpPdf) && fs.statSync(tmpPdf).size > 20000);

  // No sobrescribe un archivo existente sin confirmación expresa
  let textoRepetido = "";
  try {
    textoRepetido = JSON.stringify(await llamar("tools/call", {
      name: "generar_pdf",
      arguments: { id: "carta-cese-cobranza-abusiva", ruta_salida: tmpPdf, modo_en_blanco: true },
    }));
  } catch (e) {
    textoRepetido = String(e.message);
  }
  assert.ok(/Ya existe un archivo/.test(textoRepetido), "Debe negarse a sobrescribir sin sobrescribir: true");
  fs.unlinkSync(tmpPdf);

  console.log("FASE_5_MCP_TODAS_LAS_PRUEBAS_OK");
} finally {
  srv.kill();
}
