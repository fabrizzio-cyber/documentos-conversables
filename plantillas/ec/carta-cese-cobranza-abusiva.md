---
estandar: documento-conversable/1
id: carta-cese-cobranza-abusiva
titulo: Carta para frenar la cobranza abusiva
subtitulo: Solicitud formal de cese de hostigamiento y eliminación de datos de familiares o terceros (Ecuador)
pais: EC
idioma: es
version: 2026-12-01
firma: persona_afectada
aviso: >
  Modelo referencial gratuito del Estudio del abogado Fabrizio Zavala (fabriziozavala.com).
  Revise que todos los datos sean correctos antes de firmar. Sus datos se procesan únicamente
  en su dispositivo y no se envían a ningún servidor; incluir su cédula es opcional (si la deja
  en blanco, podrá completarla a mano o en su lector local antes de presentar la carta). Para
  un caso concreto, consulte a un abogado.
pie_pagina: "Modelo gratuito del Estudio del abogado Fabrizio Zavala · fabriziozavala.com. Guía general: para un caso concreto, solicite una cita."
base_legal:
  - "Ley Orgánica de Defensa del Consumidor, arts. 47 y 49 (agregados por la Disposición Reformatoria Primera, números 6 y 7, de la Ley Orgánica para Defender los Derechos de los Clientes del Sistema Financiero Nacional y Evitar Cobros Indebidos y Servicios No Solicitados, RO S-1, 11-II-2022)"
  - "Código Orgánico Monetario y Financiero, art. 158.1"
  - "Ley Orgánica de Protección de Datos Personales, arts. 7, 10, 15 y 16 (RO 5S-459, 26-V-2021)"
  - "Resolución SPDP-SPD-2026-0052-R de la Superintendencia de Protección de Datos Personales (firmada el 25-XI-2026; pendiente de publicación en el Registro Oficial)"
asunto_correo: "Solicitud formal de cese de gestiones de cobranza contrarias a la ley y eliminación de datos de terceros — [[nombre_afectado]]"
cuerpo_correo: >
  Señores [[entidad]], Atención al Cliente / Defensor del Cliente / Delegado de Protección de Datos:
  Adjunto mi solicitud formal firmada para que cesen de inmediato las gestiones de cobranza
  contrarias a la ley y se eliminen los datos personales de familiares o terceros ajenos a mi
  obligación. Solicito constancia de recepción y respuesta
  escrita dentro de los plazos legales a [[correo_notificacion]]. Atentamente, [[nombre_afectado]].
minimo_casillas:
  grupo: "Hechos ocurridos"
  cantidad: 1
  mensaje: "Marque al menos un hecho que haya ocurrido: la carta se basa en lo que le pasó."
campos:
  - id: ciudad
    etiqueta: Ciudad
    pregunta: "¿En qué ciudad firma la carta?"
    ejemplo: "Quito"
    grupo: "Datos de la carta"
    tipo: texto
    obligatorio: true
    valor_en_blanco: "[Ciudad]"
  - id: fecha_larga
    etiqueta: Fecha
    tipo: derivado
    formula: fecha_larga_hoy
    valor_en_blanco: "[día] de [mes] de [año]"
  - id: entidad
    etiqueta: Entidad destinataria
    pregunta: "¿A qué entidad dirige la carta?"
    ayuda: "Escriba el nombre del banco, cooperativa o casa comercial dueña de la deuda. Si le llama una empresa de cobranza, la carta se dirige a la entidad dueña de la deuda (puede mencionar a la cobradora si la conoce)."
    ejemplo: "Banco Ejemplo S. A."
    grupo: "Datos de la carta"
    tipo: texto
    obligatorio: true
    valor_en_blanco: "[NOMBRE DE LA ENTIDAD O DE LA EMPRESA DE COBRANZA]"
  - id: entidad_mayusculas
    etiqueta: Entidad en mayúsculas
    tipo: derivado
    formula: "mayusculas:entidad"
    valor_en_blanco: "[NOMBRE DE LA ENTIDAD O DE LA EMPRESA DE COBRANZA]"
  - id: numero_operacion
    etiqueta: Número de operación o crédito
    pregunta: "¿Tiene el número de operación, crédito o tarjeta?"
    ayuda: "Es opcional: si no lo tiene a mano ahora, puede dejarlo vacío y completarlo después."
    ejemplo: "OP-2024-00145"
    grupo: "Datos de la carta"
    tipo: texto
    obligatorio: false
    valor_en_blanco: "[número]"
  - id: nombre_afectado
    etiqueta: Nombres y apellidos
    pregunta: "Escriba sus nombres y apellidos completos"
    ayuda: "Quien firma la carta es la persona titular de la obligación."
    ejemplo: "María Elena Paredes Vera"
    grupo: "Sus datos"
    tipo: texto
    obligatorio: true
    valor_en_blanco: "[Nombres y apellidos]"
  - id: cedula
    etiqueta: Cédula de ciudadanía
    tipo: texto
    sensible: true
    valor_en_blanco: "[número]"
  - id: fecha_inicio_hechos
    etiqueta: Mes desde cuándo ocurren las gestiones
    pregunta: "¿Desde qué mes comenzaron las gestiones abusivas?"
    ayuda: "Basta con el mes y el año aproximados; no hace falta el día exacto."
    ejemplo: "2026-10"
    grupo: "Hechos ocurridos"
    tipo: mes
    obligatorio: true
    valor_en_blanco: "[mes y año]"
  - id: llamadas_a_terceros
    etiqueta: Comunicaciones a familiares o terceros
    pregunta: "¿Llaman o escriben a familiares, compañeros de trabajo u otras personas ajenas a la deuda?"
    grupo: "Hechos ocurridos"
    tipo: casilla
    condicion_previa:
      pregunta: "Antes de marcar esta casilla: ¿esa persona a la que llaman firmó como garante o codeudor de la deuda?"
      bloquea_si: [si]
      advierte_si: [no_se]
      mensaje_bloqueo: "Si firmó como garante o codeudor, la ley sí permite cobrarle (siempre dentro de los horarios y límites legales), por lo que esta casilla no aplica y queda desmarcada."
      mensaje_advertencia: "Antes de presentar la carta, verifique en su contrato que esa persona no haya firmado como garante ni codeudor."
  - id: parentesco_tercero
    etiqueta: Parentesco o relación
    pregunta: "¿A quién llaman o escriben? (ej. madre, padre, cónyuge, compañero de trabajo)"
    ayuda: "Solo el vínculo o parentesco; no hace falta escribir el nombre completo ni la cédula de su familiar."
    ejemplo: "madre y hermana"
    grupo: "Hechos ocurridos"
    tipo: texto
    obligatorio: false
    depende_de: llamadas_a_terceros
    valor_en_blanco: "[parentesco: madre, padre, cónyuge, hijo, compañero de trabajo]"
  - id: medios_no_autorizados
    etiqueta: Medios de contacto no autorizados
    pregunta: "¿Le escriben o llaman a teléfonos, correos o redes que usted nunca proporcionó para esta deuda?"
    grupo: "Hechos ocurridos"
    tipo: casilla
  - id: mas_de_una_al_dia
    etiqueta: Más de una comunicación al día
    pregunta: "¿Le llaman o escriben más de una vez al día por el mismo medio?"
    grupo: "Hechos ocurridos"
    tipo: casilla
  - id: fuera_de_horario
    etiqueta: Fuera de horario permitido
    pregunta: "¿Le llaman o escriben antes de las 7h00 o después de las 20h00?"
    grupo: "Hechos ocurridos"
    tipo: casilla
  - id: fines_de_semana_feriados
    etiqueta: Fines de semana o feriados
    pregunta: "¿Le llaman o escriben en fines de semana o feriados?"
    grupo: "Hechos ocurridos"
    tipo: casilla
  - id: numeros_no_identificables
    etiqueta: Números no identificables
    pregunta: "¿Recibe llamadas de cobro desde números privados o no identificables?"
    grupo: "Hechos ocurridos"
    tipo: casilla
  - id: cargos_indebidos
    etiqueta: Cargos de cobranza indebidos
    pregunta: "¿Le cobran gastos o recargos por gestión de cobranza que no constan en su contrato o se suman a la deuda?"
    grupo: "Hechos ocurridos"
    tipo: casilla
  - id: tiene_registro
    etiqueta: Registro de comunicaciones
    pregunta: "¿Tiene anotadas la fecha, la hora y el número de las llamadas o mensajes para adjuntarlos a la carta?"
    ayuda: "Si aún no lo tiene, conteste «No»: la carta no mencionará ese anexo. Le conviene empezar a anotarlo desde hoy."
    titulo_paso: "¿Qué documentos acompaña a la carta?"
    grupo: "Anexos"
    tipo: casilla
  - id: correo_notificacion
    etiqueta: Correo electrónico autorizado
    pregunta: "¿En qué correo electrónico autoriza recibir notificaciones formales?"
    ejemplo: "nombre@ejemplo.com"
    grupo: "Notificaciones"
    tipo: correo
    obligatorio: true
    valor_en_blanco: "[correo electrónico]"
  - id: telefono_notificacion
    etiqueta: Teléfono autorizado
    pregunta: "¿En qué número de teléfono autoriza recibir notificaciones?"
    ejemplo: "0990000000"
    grupo: "Notificaciones"
    tipo: telefono
    obligatorio: true
    valor_en_blanco: "[teléfono]"
---

[[ciudad]], [[fecha_larga]]

Señores
**[[entidad_mayusculas]]**
Atención al Cliente / Defensor del Cliente / Delegado de Protección de Datos
Presente.

**Referencia:** cese de gestiones de cobranza contrarias a la ley y eliminación de datos de terceros · Operación n.º [[numero_operacion]]

De mi consideración:

Yo, [[nombre_afectado]], con cédula de ciudadanía n.º [[cedula]], titular de la operación indicada en la referencia, me dirijo a ustedes para dejar constancia de lo siguiente y solicitar que se corrija de inmediato.

**1. Hechos.** Desde [[fecha_inicio_hechos]], ustedes, o la empresa que cobra en su nombre, han realizado gestiones de cobro que no respetan la ley[[solo_en_blanco]] (marque las que correspondan)[[/solo_en_blanco]]:

- [[casilla:llamadas_a_terceros]] Comunicaciones para cobrar a personas que no son deudoras, codeudoras ni garantes[[si:parentesco_tercero]], en particular a mi [[parentesco_tercero]][[/si]].
- [[casilla:medios_no_autorizados]] Comunicaciones a teléfonos, correos o medios de contacto que no he proporcionado para notificaciones de esta obligación.
- [[casilla:mas_de_una_al_dia]] Más de una comunicación al día por el mismo medio.
- [[casilla:fuera_de_horario]] Llamadas o mensajes antes de las 7h00 o después de las 20h00.
- [[casilla:fines_de_semana_feriados]] Llamadas o mensajes en fines de semana o feriados.
- [[casilla:numeros_no_identificables]] Llamadas desde números no identificables.
- [[casilla:cargos_indebidos]] Cobro de cargos por gestión de cobranza que no constan en mi contrato o que se suman a la deuda.

- [[casilla:tiene_registro]] Adjunto el registro de fecha, hora y número de cada comunicación.

**2. Fundamento.** El artículo 49 de la Ley Orgánica de Defensa del Consumidor dispone que las empresas de cobranza no pueden comunicarse con fines de cobro más de una vez al día por el mismo medio, ni antes de las 7h00 o después de las 20h00, ni en fines de semana o feriados, ni desde un número no identificable. Además, prohíbe hostigar, intimidar o molestar al consumidor de manera insistente y repetitiva y considera hostigamiento la comunicación con objeto de cobro a personas distintas del deudor, codeudor o garantes.

Asimismo, conforme a los artículos 7, 10, 15 y 16 de la Ley Orgánica de Protección de Datos Personales —criterio desarrollado por la Superintendencia de Protección de Datos Personales en la Resolución SPDP-SPD-2026-0052-R, firmada el 25 de noviembre de 2026—, las notificaciones de vencimiento o mora deben dirigirse exclusivamente a los medios de contacto proporcionados por el titular y constituye un tratamiento ilícito utilizar datos personales de familiares o terceros ajenos a la relación crediticia para gestiones de cobranza.

El artículo 47 de la Ley Orgánica de Defensa del Consumidor establece que los cargos por cobranza extrajudicial deben constar en el contrato, se aplican solo cuando hay gestiones documentadas y únicamente sobre la cuota vencida más antigua y no se suman a la deuda ni generan costos financieros.

**3. Petición.** Por lo expuesto, solicito:

1. Que cesen de inmediato las comunicaciones de cobro a cualquier persona distinta de mí y a medios de contacto que no haya proporcionado para esta obligación y que eliminen de sus bases de cobranza los números y datos personales de mis familiares o terceros ajenos a la deuda.
2. Que toda gestión de cobro se ajuste a los días, los horarios y la frecuencia que fija la ley.
3. Que me entreguen por escrito el detalle de mi deuda y de cada cargo por cobranza aplicado, con el respaldo de la gestión que lo justifica.
4. Que atiendan esta solicitud dentro de los plazos de ley —quince días en el reclamo financiero, conforme al artículo 158.1 del Código Orgánico Monetario y Financiero, y quince días para la eliminación de los datos tratados sin base legítima, conforme al artículo 15 de la Ley Orgánica de Protección de Datos Personales—.

Mi intención es cumplir con mi obligación, pero no aceptaré que se presione a mi familia ni que se incumpla la ley. De no atenderse esta petición, acudiré a la Superintendencia de Bancos o a la de Economía Popular y Solidaria, según corresponda, a la Superintendencia de Protección de Datos Personales, a la Defensoría del Pueblo y a las demás autoridades competentes.

Para notificaciones autorizo únicamente: [[correo_notificacion]] · [[telefono_notificacion]].

Atentamente,

&nbsp;

______________________________
[[nombre_afectado]]
C. C. [[cedula]]
