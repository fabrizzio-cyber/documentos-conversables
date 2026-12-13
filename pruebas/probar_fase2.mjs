#!/usr/bin/env node
/**
 * Batería de aceptación de Fase 2 (PWA móvil sin internet, modo manual).
 *
 * Verifica:
 *  1. Todos los activos declarados en `pagina/sw.js` y `pagina/manifest.webmanifest` existen en disco.
 *  2. Cero CDN externos, cero scripts inline, cero cookies ni localStorage/sessionStorage en `pagina/`.
 *  3. Generación correcta de PDF en 5 casos distintos (incluye garante sí, garante no, garante no sé,
 *     sin número de operación, y validación de errores de entrada) sin pedir nunca la cédula.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parsearDocumento, validarRespuestas } from "../motor/parser.mjs";
import { generarPdfDocumento } from "../motor/pdf.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAG = path.join(RAIZ, "pagina");

// 1. Verificar que todos los activos cacheados en sw.js existen en disco
const sw = fs.readFileSync(path.join(PAG, "sw.js"), "utf-8");
const mActivos = sw.match(/const ACTIVOS = \[([\s\S]*?)\];/);
assert.ok(mActivos, "sw.js debe declarar ACTIVOS");
const rutasSw = [...mActivos[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
for (const r of rutasSw) {
  if (r === "./") continue;
  const abs = path.resolve(PAG, r);
  assert.ok(fs.existsSync(abs), `Activo faltante en sw.js: ${r} (${abs})`);
}
const manifest = JSON.parse(fs.readFileSync(path.join(PAG, "manifest.webmanifest"), "utf-8"));
for (const ic of manifest.icons || []) {
  assert.ok(fs.existsSync(path.resolve(PAG, ic.src)), `Icono faltante en manifest: ${ic.src}`);
}
console.log(`OK 1/3: PWA offline íntegra (${rutasSw.length} activos en sw.js y ${manifest.icons.length} iconos verificados).`);

// 2. Cero CDN externos, cero analítica, cero almacenamiento persistente de datos de usuario
for (const archivo of ["index.html", "app.css", "app.js", "sw.js"]) {
  const txt = fs.readFileSync(path.join(PAG, archivo), "utf-8");
  assert.ok(!/unpkg\.com|cdnjs\.cloudflare|jsdelivr|fonts\.googleapis|googletagmanager|analytics/i.test(txt), `CDN o analítica prohibida en ${archivo}`);
  assert.ok(!/document\.cookie|localStorage|sessionStorage/i.test(txt), `Almacenamiento prohibido en ${archivo}`);
}
const html = fs.readFileSync(path.join(PAG, "index.html"), "utf-8");
assert.ok(!/<script(?![^>]*\b(?:src=|type="application\/ld\+json"))/i.test(html), "index.html no puede tener scripts inline (solo datos JSON-LD)");
for (const [, bloque] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
  const ld = JSON.parse(bloque);
  assert.equal(ld.author?.["@id"], "https://fabriziozavala.com/abogado/#persona", "el JSON-LD debe apuntar al autor (#persona)");
}
assert.ok(html.includes("script-src 'self'"), "index.html debe declarar CSP estricta");
console.log("OK 2/3: Cero CDN externos, cero cookies/localStorage y CSP estricta verificados.");

// 3. Cinco escenarios reales distintos (garante sí / no / no sé / sin operación / validaciones)
const doc = parsearDocumento(fs.readFileSync(path.join(RAIZ, "plantillas/ec/carta-cese-cobranza-abusiva.md"), "utf-8"));
const escenarios = [
  {
    nombre: "Caso 1: Familiar NO firmó como garante (Quito, banco)",
    respuestas: {
      ciudad: "Quito",
      entidad: "Banco Andino Ejemplo S. A.",
      numero_operacion: "CR-2025-881",
      nombre_afectado: "Carlos Prueba Uno",
      fecha_inicio_hechos: "2026-11-01",
      llamadas_a_terceros: true,
      parentesco_tercero: "madre",
      fuera_de_horario: true,
      correo_notificacion: "carlos@example.com",
      telefono_notificacion: "0991112233",
    },
    previas: { llamadas_a_terceros: "no" },
    check: (res) => {
      assert.equal(res.validacion.valores.llamadas_a_terceros, true);
      assert.equal(res.validacion.valores.parentesco_tercero, "madre");
      assert.equal(res.validacion.advertencias.length, 0);
    },
  },
  {
    nombre: "Caso 2: Familiar SÍ firmó como garante (casilla 1 bloqueada)",
    respuestas: {
      ciudad: "Guayaquil",
      entidad: "Cooperativa Ejemplo Ltda.",
      numero_operacion: "COOP-44",
      nombre_afectado: "Lucía Prueba Dos",
      fecha_inicio_hechos: "2026-10-20",
      llamadas_a_terceros: true,
      parentesco_tercero: "padre",
      mas_de_una_al_dia: true,
      fines_de_semana_feriados: true,
      correo_notificacion: "lucia@example.com",
      telefono_notificacion: "0982223344",
    },
    previas: { llamadas_a_terceros: "si" },
    check: (res) => {
      assert.equal(res.validacion.valores.llamadas_a_terceros, false);
      assert.equal(res.validacion.valores.parentesco_tercero, "");
      assert.ok(res.validacion.advertencias.length >= 1);
    },
  },
  {
    nombre: "Caso 3: No sabe si firmó como garante (permite con advertencia)",
    respuestas: {
      ciudad: "Cuenca",
      entidad: "Comercial del Sur Ejemplo",
      numero_operacion: "",
      nombre_afectado: "Pedro Prueba Tres",
      fecha_inicio_hechos: "2026-11-15",
      llamadas_a_terceros: true,
      parentesco_tercero: "cónyuge",
      medios_no_autorizados: true,
      correo_notificacion: "pedro@example.com",
      telefono_notificacion: "0973334455",
    },
    previas: { llamadas_a_terceros: "no_se" },
    check: (res) => {
      assert.equal(res.validacion.valores.llamadas_a_terceros, true);
      assert.ok(res.validacion.advertencias.some((a) => a.mensaje.includes("verifique")));
      assert.ok(res.camposAcroForm.includes("numero_operacion"));
    },
  },
  {
    nombre: "Caso 4: Solo horarios, números ocultos y cargos indebidos (sin terceros)",
    respuestas: {
      ciudad: "Ambato",
      entidad: "Tarjeta Ejemplo S. A.",
      numero_operacion: "TJ-9901",
      nombre_afectado: "Sofía Prueba Cuatro",
      fecha_inicio_hechos: "noviembre de 2026",
      llamadas_a_terceros: false,
      fuera_de_horario: true,
      numeros_no_identificables: true,
      cargos_indebidos: true,
      correo_notificacion: "sofia@example.com",
      telefono_notificacion: "0964445566",
    },
    previas: {},
    check: (res) => {
      assert.equal(res.validacion.valores.llamadas_a_terceros, false);
      assert.equal(res.validacion.valores.cargos_indebidos, true);
    },
  },
  {
    nombre: "Caso 5: Validación de correo inválido y protección contra cédula inyectada",
    respuestas: {
      ciudad: "Loja",
      entidad: "Banco Sur Ejemplo",
      nombre_afectado: "Diego Prueba Cinco",
      cedula: "1799999999",
      fecha_inicio_hechos: "2026-11-28",
      correo_notificacion: "correo-invalido",
      telefono_notificacion: "0955556677",
    },
    previas: {},
    soloValidacion: true,
    check: (val) => {
      assert.equal(val.valido, false);
      assert.ok(val.errores.some((e) => e.campo === "correo_notificacion"));
      assert.equal(val.valores.cedula, "");
    },
  },
];

for (const esc of escenarios) {
  if (esc.soloValidacion) {
    const val = validarRespuestas(doc, esc.respuestas, esc.previas);
    esc.check(val);
  } else {
    const res = await generarPdfDocumento(doc, esc.respuestas, {
      respuestasPrevias: esc.previas,
      fechaReferencia: new Date(2026, 11, 1),
    });
    assert.ok(res.bytes.length > 20000);
    assert.ok(res.camposAcroForm.includes("cedula") && res.camposAcroForm.includes("cedula_2"));
    esc.check(res);
  }
}
console.log("OK 3/3: 5/5 escenarios reales de Fase 2 verificados (incl. garante si/no/no_se y cero cédula).");
console.log("FASE_2_TODAS_LAS_PRUEBAS_OK");
