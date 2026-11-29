import { createHash } from 'node:crypto';

export const PRIVACY_VERSION = 'CBC-ANEXO-3-2026-11-29-v1';
export const SENSITIVE_FIELDS = ['mobilityNeeds', 'mobilityNotes', 'visionHearingNeeds', 'visionHearingNotes', 'medicationSupport', 'personalCareSupport'] as const;

export function getPrivacyNotice() {
  const controllerIdentityProvided = Boolean(process.env.CRM_PRIVACY_CONTROLLER?.trim());
  const controller = process.env.CRM_PRIVACY_CONTROLLER?.trim() || 'Con Buena Compañía';
  const email = process.env.CRM_PRIVACY_EMAIL?.trim() || 'novedades@conbuenacompania.com';
  const phone = process.env.CRM_PRIVACY_PHONE?.trim() || '';
  const policyValue = process.env.CRM_PRIVACY_POLICY_URL?.trim() || 'https://conbuenacompania.com';
  let policyUrl = '';
  try {
    const url = new URL(policyValue);
    if (url.protocol === 'https:' && url.hostname && !url.username && !url.password) policyUrl = url.href;
  } catch { /* Only published HTTPS policies are linked. */ }
  const configured = Boolean(controllerIdentityProvided && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && phone && (!policyValue || policyUrl));
  const paragraphs = [
    { title: 'Autorización', text: `Autorizo de manera previa, expresa e informada a CON BUENA COMPAÑÍA SAS BIC, NIT 902114587-3, con domicilio en Colombia, para tratar mis datos personales en los términos de la Ley 1581 de 2012, sus decretos reglamentarios y la Política de Tratamiento de Datos Personales de la empresa, disponible en conbuenacompania.com.` },
    { title: '1. Datos que se tratarán', text: 'Datos de identificación y contacto; domicilio; fecha de nacimiento; datos de los contactos de emergencia que indique; preferencias, hábitos y gustos; información de facturación; y registros del servicio, incluidos reportes, novedades e incidentes. Los datos sensibles relativos a salud, movilidad, discapacidad o necesidades de apoyo y los medicamentos de uso personal solo se tratarán si la persona los autoriza en el numeral 3.' },
    { title: '2. Finalidades', text: 'a) Conocer mis necesidades y elaborar, ejecutar y actualizar mi Plan Individual de Acompañamiento. b) Programar, prestar y supervisar los servicios, y asignar prestadores. c) Garantizar mi seguridad, atender emergencias e incidentes y contactar a las personas que yo designe. d) Facturar, cobrar y atender reclamaciones, solicitudes de devolución y compensación. e) Elaborar reportes de cada servicio y conservar evidencia para atender reclamaciones. f) Reclamar o gestionar ante aseguradores cuando ocurra un siniestro. g) Cumplir obligaciones legales y requerimientos de autoridades competentes. h) Medir la calidad del servicio y mejorarlo, con datos anonimizados cuando sea posible.' },
    { title: '3. Datos sensibles (suministro facultativo)', text: 'Me informaron que los datos sensibles afectan mi intimidad, que no estoy obligado a autorizar su tratamiento ni a responder preguntas sobre ellos, y que el servicio no se condiciona a que los suministre. Entiendo que, si no los comparto, la empresa elaborará mi plan con la información disponible y podrá abstenerse de realizar una actividad cuyo riesgo no pueda valorar. Debo elegir expresamente si autorizo o no este tratamiento.' },
    { title: '4. Quiénes pueden conocer mis datos', text: 'Los prestadores y aliados que intervengan en mi servicio, solo en lo necesario y bajo deberes de reserva y seguridad; los servicios de emergencia y centros asistenciales cuando exista una urgencia; las aseguradoras de la empresa cuando ocurra un siniestro; los proveedores tecnológicos que alojen o procesen información por cuenta de la empresa; y las autoridades cuando lo exija la ley. La empresa no vende mis datos.' },
    { title: '5. Mis derechos', text: `Puedo conocer, actualizar y rectificar mis datos; solicitar prueba de esta autorización; ser informado sobre el uso que se les da; presentar quejas ante la Superintendencia de Industria y Comercio; revocar la autorización y solicitar la supresión de mis datos cuando no exista deber legal o contractual de conservarlos; y acceder gratuitamente a ellos. Puedo ejercer estos derechos escribiendo a ${email}. La empresa responderá dentro de los plazos legales.` },
    { title: '6. Vigencia', text: 'Esta autorización rige mientras dure la relación y durante el tiempo necesario para atender reclamaciones y cumplir deberes legales, conforme a la Política de la empresa. Como regla general, la empresa conservará mis datos hasta diez (10) años después de terminada la relación; los datos sensibles de mi Plan Individual solo mientras sean necesarios, sin exceder ese plazo. Puedo solicitar su supresión antes cuando no exista deber legal o contractual de conservarlos.' },
  ];
  const text = paragraphs.map((paragraph) => `${paragraph.title}\n${paragraph.text}`).join('\n\n');
  const hash = createHash('sha256').update(JSON.stringify({ version: PRIVACY_VERSION, controller, controllerIdentityProvided, configured, email, phone, policyUrl, text })).digest('hex');
  return { version: PRIVACY_VERSION, hash, configured, controller, email, phone, policyUrl, paragraphs, text, sensitiveFields: SENSITIVE_FIELDS };
}
