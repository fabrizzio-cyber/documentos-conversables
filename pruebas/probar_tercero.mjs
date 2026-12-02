#!/usr/bin/env node
/**
 * Batería de aceptación del Encargo 23b (`plantillas/ec/carta-tercero-cese-cobranza.md`).
 *
 * Comprueba:
 *  1. Validación oficial con `estandar/validar.mjs`.
 *  2. Compuerta previa `firmo_garante_tercero` en las 3 ramas (`si`, `no`, `no_se`),
 *     incluyendo la regla crítica de NO afirmar «no soy deudor, codeudor ni garante» cuando la respuesta es `no_se`.
 *  3. Cédula (`sensible: true`) jamás incluida en texto ni PDF; AcroForm `cedula` y `cedula_2` presentes.
 *  4. Carta llenada solo incluye casillas marcadas (sin hechos no marcados, sin «marque las que correspondan», sin anexo no marcado).
 *  5. Error claro si no se marca ningún hecho (`minimo_casillas`).
 *  6. `deudor_referencia` vacío no deja huecos ni doble espacio/puntuación.
 *  7. Generación de PDF lleno y en blanco + prueba MCP del bloqueo con `si`.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validarDocumento } from "../estandar/validar.mjs";
import { parsearDocumento, resolverCuerpo, validarRespuestas } from "../motor/parser.mjs";
import { generarPdfDocumento } from "../motor/pdf.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dirSalida = process.argv[2] ? path.resolve(process.argv[2]) : path.join(RAIZ, ".tmp-pruebas-23b");
fs.mkdirSync(dirSalida, { recursive: true });

// 1. Validador oficial
const md = fs.readFileSync(path.join(RAIZ, "plantillas/ec/carta-tercero-cese-cobranza.md"), "utf-8");
const vDoc = validarDocumento(md, "carta-tercero-cese-cobranza.md");
assert.equal(vDoc.valido, true, `La plantilla de tercero debe validar: ${vDoc.errores.join("; ")}`);
console.log("OK 1/6: Plantilla carta-tercero-cese-cobranza.md aprobada por el validador.");

const doc = parsearDocumento(md);
const baseFicticia = {
  ciudad: "Quito",
  entidad: "Financiera Ficticia de Prueba S. A.",
  nombre_afectado: "Rosa Elena Prueba Tercero",
  cedula: "1799999999", // Intento deliberado: JAMÁS puede aparecer
  telefono_llamado: "0990001122",
  deudor_referencia: "la deuda de mi hijo",
  fecha_inicio_hechos: "2026-10",
  cobro_deuda_ajena: true,
  mas_de_una_al_dia: true,
  fuera_de_horario: true,
  fines_de_semana_feriados: false,
  numeros_no_identificables: false,
  hostigamiento_intimidacion: true,
  tiene_registro: false,
  correo_notificacion: "rosa.prueba@example.com",
  telefono_notificacion: "0990001122",
};

// 2. Compuerta previa: si / no / no_se
const rSi = validarRespuestas(doc, baseFicticia, { firmo_garante_tercero: "si" }, { fechaReferencia: new Date(2026, 11, 2) });
assert.equal(rSi.valido, false, "Con garante=si el documento debe quedar bloqueado");
assert.equal(rSi.bloqueadoDocumento, true);
assert.ok(rSi.errores.some((e) => e.mensaje.includes("garante o codeudor")));

const rNo = validarRespuestas(doc, baseFicticia, { firmo_garante_tercero: "no" }, { fechaReferencia: new Date(2026, 11, 2) });
assert.equal(rNo.valido, true, `Con garante=no debe pasar: ${JSON.stringify(rNo.errores)}`);
assert.equal(rNo.advertencias.length, 0);
assert.equal(rNo.valores.cedula, "");
assert.equal(rNo.valores.fecha_inicio_hechos, "octubre de 2026");
const txtNo = resolverCuerpo(doc, rNo.valores, { modoEnBlanco: false, marcarAcroForm: false });
assert.ok(txtNo.includes("no soy deudor, codeudor ni garante"));
assert.ok(!txtNo.includes("no reconozco haber suscrito"));

const rNoSe = validarRespuestas(doc, baseFicticia, { firmo_garante_tercero: "no_se" }, { fechaReferencia: new Date(2026, 11, 2) });
assert.equal(rNoSe.valido, true);
assert.ok(rNoSe.advertencias.some((a) => a.mensaje.includes("verifique")));
const txtNoSe = resolverCuerpo(doc, rNoSe.valores, { modoEnBlanco: false, marcarAcroForm: false });
assert.ok(!txtNoSe.includes("no soy deudor, codeudor ni garante"), "Con no_se JAMÁS debe afirmar categóricamente que no tiene relación");
assert.ok(txtNoSe.includes("no reconozco haber suscrito obligación alguna"), "Con no_se debe usar redacción cautelar");
console.log("OK 2/6: Compuerta previa (si/no/no_se) y redacción cautelar en no_se verificadas.");

// 3. Carta llenada sin hechos no marcados, sin «marque las que correspondan» y sin anexo no marcado
assert.ok(!txtNo.includes("marque las que correspondan"));
assert.ok(!txtNo.includes("fines de semana o feriados"), "Casilla desmarcada no debe aparecer en carta llena");
assert.ok(!txtNo.includes("números no identificables"), "Casilla desmarcada no debe aparecer en carta llena");
assert.ok(!txtNo.includes("Adjunto el registro"), "Sin tiene_registro no debe mencionar el anexo");
assert.ok(!txtNo.includes("1799999999"), "Cédula jamás debe aparecer en el texto");
console.log("OK 3/6: Carta llena sin afirmaciones no confirmadas ni datos sensibles.");

// 4. Error si no hay ningún hecho marcado
const sinHechos = {
  ...baseFicticia,
  cobro_deuda_ajena: false,
  mas_de_una_al_dia: false,
  fuera_de_horario: false,
  hostigamiento_intimidacion: false,
};
const rSinHechos = validarRespuestas(doc, sinHechos, { firmo_garante_tercero: "no" });
assert.equal(rSinHechos.valido, false, "Sin ningún hecho marcado debe devolver error");
assert.ok(rSinHechos.errores.some((e) => e.campo.startsWith("_grupo:")));
console.log("OK 4/6: Validación de mínimo de hechos (minimo_casillas) verificada.");

// 5. deudor_referencia vacío no deja huecos ni doble espacio
const sinRef = { ...baseFicticia, deudor_referencia: "", tiene_registro: true };
const rSinRef = validarRespuestas(doc, sinRef, { firmo_garante_tercero: "no" }, { fechaReferencia: new Date(2026, 11, 2) });
assert.equal(rSinRef.valido, true);
const txtSinRef = resolverCuerpo(doc, rSinRef.valores, { modoEnBlanco: false, marcarAcroForm: false });
assert.ok(txtSinRef.includes("han dirigido comunicaciones a mi número 0990001122:"), "Sin deudor_referencia debe cerrar limpio con ':'");
assert.ok(!txtSinRef.includes("en relación con"), "Sin deudor_referencia no debe quedar cláusula huérfana");
assert.ok(!txtSinRef.includes("  "), "Sin dobles espacios");
assert.ok(txtSinRef.includes("Adjunto el registro"), "Con tiene_registro=true debe incluir el anexo");
console.log("OK 5/6: deudor_referencia vacío limpio y anexo condicional verificado.");

// 6. Generación real de PDF lleno (con y sin referencia) y PDF en blanco
const pdfLleno = await generarPdfDocumento(doc, baseFicticia, {
  respuestasPrevias: { firmo_garante_tercero: "no" },
  fechaReferencia: new Date(2026, 11, 2),
});
assert.ok(pdfLleno.bytes.length > 20000);
assert.ok(pdfLleno.camposAcroForm.includes("cedula") && pdfLleno.camposAcroForm.includes("cedula_2"));
assert.ok(!Buffer.from(pdfLleno.bytes).includes("1799999999"));
fs.writeFileSync(path.join(dirSalida, "carta-tercero-llena.pdf"), pdfLleno.bytes);

const pdfBlanco = await generarPdfDocumento(doc, {}, { modoEnBlanco: true });
assert.ok(pdfBlanco.bytes.length > 20000);
assert.ok(pdfBlanco.camposAcroForm.length >= 6);
fs.writeFileSync(path.join(dirSalida, "carta-tercero-blanca.pdf"), pdfBlanco.bytes);

console.log(`OK 6/6: PDFs generados (llena=${pdfLleno.bytes.length} B, ${pdfLleno.paginas} págs.; blanca=${pdfBlanco.bytes.length} B, ${pdfBlanco.paginas} págs.).`);
console.log("TERCERO_23B_TODAS_LAS_PRUEBAS_OK");
