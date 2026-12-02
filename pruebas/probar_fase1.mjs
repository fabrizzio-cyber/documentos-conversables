#!/usr/bin/env node
/**
 * Batería de aceptación de Fase 1 (`documento-conversable/1`).
 *
 * Comprueba:
 *  1. Validación positiva de `plantillas/ec/carta-cese-cobranza-abusiva.md`.
 *  2. Rechazo de las 3 plantillas inválidas de prueba.
 *  3. Compuerta jurídica previa de garante (si / no / no_se).
 *  4. Blindaje de campo sensible (`cedula`): jamás se imprime aunque llegue en respuestas.
 *  5. Generación real de PDF offline (lleno y en blanco) con campos AcroForm verificados.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validarDocumento } from "../estandar/validar.mjs";
import { parsearDocumento, validarRespuestas, resolverCorreoSugerido } from "../motor/parser.mjs";
import { generarPdfDocumento } from "../motor/pdf.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dirSalida = process.argv[2] ? path.resolve(process.argv[2]) : path.join(RAIZ, ".tmp-pruebas-fase1");
fs.mkdirSync(dirSalida, { recursive: true });

// 1. Validación de la plantilla oficial
const rutaCarta = path.join(RAIZ, "plantillas/ec/carta-cese-cobranza-abusiva.md");
const mdCarta = fs.readFileSync(rutaCarta, "utf-8");
const vOk = validarDocumento(mdCarta, "carta-cese-cobranza-abusiva.md");
assert.equal(vOk.valido, true, `La plantilla oficial debe pasar: ${vOk.errores.join("; ")}`);
console.log("OK 1/5: Plantilla oficial aprobada por el validador.");

// 2. Rechazo de 3 plantillas inválidas
const invalidas = [
  ["invalida-sin-aviso.md", "aviso"],
  ["invalida-sensible-preguntado.md", "Privacidad violada"],
  ["invalida-marca-huerfana.md", "Marca huérfana"],
];
for (const [nombre, fragmentoEsperado] of invalidas) {
  const md = fs.readFileSync(path.join(RAIZ, "estandar/pruebas", nombre), "utf-8");
  const r = validarDocumento(md, nombre);
  assert.equal(r.valido, false, `${nombre} debería ser rechazada`);
  assert.ok(
    r.errores.some((e) => e.includes(fragmentoEsperado)),
    `${nombre} debería reportar «${fragmentoEsperado}», obtuvo: ${r.errores.join(" | ")}`
  );
}
console.log("OK 2/5: 3/3 plantillas mal formadas rechazadas con motivos exactos.");

// 3. Compuertas jurídicas previas + blindaje de datos sensibles
const doc = parsearDocumento(mdCarta);
const baseFicticia = {
  ciudad: "Quito",
  entidad: "Banco Ficticio de Prueba S. A.",
  numero_operacion: "OP-FICTICIA-001",
  nombre_afectado: "Ana María Ejemplo Prueba",
  cedula: "1799999999", // Intento deliberado de colar un dato sensible: DEBE ignorarse
  fecha_inicio_hechos: "2026-11-10",
  llamadas_a_terceros: true,
  parentesco_tercero: "madre y hermano",
  medios_no_autorizados: true,
  mas_de_una_al_dia: true,
  fuera_de_horario: true,
  fines_de_semana_feriados: false,
  numeros_no_identificables: true,
  cargos_indebidos: false,
  correo_notificacion: "ana.ejemplo@example.com",
  telefono_notificacion: "0990000001",
};

// Caso A: Garante = SÍ -> bloquea llamadas_a_terceros y vacía parentesco_tercero
const vSi = validarRespuestas(doc, baseFicticia, { llamadas_a_terceros: "si" }, { fechaReferencia: new Date(2026, 11, 1) });
assert.equal(vSi.valido, true);
assert.equal(vSi.valores.llamadas_a_terceros, false, "Con garante=si la casilla 1 DEBE quedar bloqueada");
assert.equal(vSi.valores.parentesco_tercero, "", "Sin casilla 1 marcada, parentesco debe quedar vacío");
assert.equal(vSi.valores.cedula, "", "Cédula sensible JAMAŚ puede pasar a valores");

// Caso B: Garante = NO -> permite casilla 1 + parentesco
const vNo = validarRespuestas(doc, baseFicticia, { llamadas_a_terceros: "no" }, { fechaReferencia: new Date(2026, 11, 1) });
assert.equal(vNo.valido, true);
assert.equal(vNo.valores.llamadas_a_terceros, true);
assert.equal(vNo.valores.parentesco_tercero, "madre y hermano");
assert.equal(vNo.valores.fecha_larga, "1 de diciembre de 2026");
assert.equal(vNo.valores.fecha_inicio_hechos, "el 10 de noviembre de 2026");
{
  // Tipo mes: «AAAA-MM» → «octubre de 2026»; mínimo de un hecho marcado
  const soloMes = validarRespuestas(doc, { ...baseFicticia, fecha_inicio_hechos: "2026-10" }, { llamadas_a_terceros: "no" });
  assert.equal(soloMes.valores.fecha_inicio_hechos, "octubre de 2026");
  const sinHechos = validarRespuestas(doc, { ciudad: "Quito", entidad: "Banco Ficticio de Prueba S. A.", nombre_afectado: "Ana Prueba", fecha_inicio_hechos: "2026-10", correo_notificacion: "ana@example.com", telefono_notificacion: "0990000000" }, {});
  assert.ok(sinHechos.errores.some((e) => e.campo === "_grupo:Hechos ocurridos"), "Debe exigir al menos un hecho marcado");
}

// Caso C: Garante = NO SÉ -> permite con advertencia de verificación previa
const vNoSe = validarRespuestas(doc, baseFicticia, { llamadas_a_terceros: "no_se" }, { fechaReferencia: new Date(2026, 11, 1) });
assert.equal(vNoSe.valido, true);
assert.equal(vNoSe.valores.llamadas_a_terceros, true);
assert.ok(vNoSe.advertencias.some((a) => a.campo === "llamadas_a_terceros"));

const correo = resolverCorreoSugerido(doc, vNo.valores);
assert.ok(correo.asunto.includes("Ana María Ejemplo Prueba"));
assert.ok(!correo.cuerpo.includes("1799999999"));
console.log("OK 3/5: Compuertas jurídicas (si/no/no_se) y blindaje de cédula verificados.");

// 4. Generación de PDF lleno (con AcroForm en cédula)
const pdfLleno = await generarPdfDocumento(doc, baseFicticia, {
  respuestasPrevias: { llamadas_a_terceros: "no" },
  fechaReferencia: new Date(2026, 11, 1),
});
assert.ok(pdfLleno.bytes.length > 20000);
assert.ok(pdfLleno.camposAcroForm.includes("cedula"), "PDF lleno debe incluir campo AcroForm cedula");
assert.ok(pdfLleno.camposAcroForm.includes("cedula_2"), "PDF lleno debe incluir campo AcroForm cedula_2 al pie");
assert.ok(!Buffer.from(pdfLleno.bytes).includes("1799999999"), "Cédula sensible jamás debe aparecer en el binario PDF");
const rutaLleno = path.join(dirSalida, "carta-llena-ejemplo.pdf");
fs.writeFileSync(rutaLleno, pdfLleno.bytes);
console.log(`OK 4/5: PDF lleno generado (${pdfLleno.bytes.length} bytes, ${pdfLleno.paginas} págs., AcroForm: ${pdfLleno.camposAcroForm.join(", ")}).`);

// 5. Generación de PDF en blanco (modelo rellenable)
const pdfBlanco = await generarPdfDocumento(doc, {}, { modoEnBlanco: true });
assert.ok(pdfBlanco.bytes.length > 20000);
assert.ok(pdfBlanco.camposAcroForm.length >= 6, "PDF en blanco debe exponer múltiples campos AcroForm rellenables");
const rutaBlanco = path.join(dirSalida, "carta-modelo-blanco.pdf");
fs.writeFileSync(rutaBlanco, pdfBlanco.bytes);
console.log(`OK 5/5: PDF en blanco generado (${pdfBlanco.bytes.length} bytes, ${pdfBlanco.paginas} págs., ${pdfBlanco.camposAcroForm.length} campos AcroForm).`);
console.log("FASE_1_TODAS_LAS_PRUEBAS_OK");
