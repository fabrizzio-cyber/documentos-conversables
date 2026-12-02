---
estandar: documento-conversable/1
id: prueba-sensible-preguntado
titulo: Documento de prueba que viola privacidad pidiendo cédula
pais: EC
idioma: es
version: 2026-12-01
firma: persona_afectada
aviso: Modelo referencial de prueba para verificar el bloqueo de campos sensibles.
base_legal:
  - "Ley Orgánica de Protección de Datos Personales, art. 10"
campos:
  - id: cedula
    pregunta: "¿Cuál es su número de cédula?"
    tipo: texto
    sensible: true
    obligatorio: true
---

Yo, con cédula n.º [[cedula]], presento este escrito de prueba con violación de privacidad.
