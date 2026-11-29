import { createHash } from 'node:crypto';

export const ACTIVITIES_VERSION = 'CBC-ACTIVIDADES-2026-11-29-v7';
export const TRANSPORT_EXCLUSION = 'Prestar transporte o conducir vehículos para trasladar a la persona o sus artículos.';
const activities = [
  {
    id: 'medical-appointments',
    title: 'Apoyo para la gestión de citas médicas, terapias o exámenes',
    description: 'Apoyo para el agendamiento, recoger al USUARIO en su domicilio, coordinar un medio de transporte, acompañarlo durante el desplazamiento y su permanencia en la institución, apoyarlo con orientación sobre ubicación, turnos y documentos que debe llevar y con trámites básicos, y acompañar su regreso a casa. No incluye procedimientos médicos ni interpretación de diagnósticos.',
    exclusions: ['Realizar valoraciones médicas, terapias o procedimientos de enfermería.', 'Interpretar resultados, formular tratamientos o administrar medicamentos.'],
  },
  {
    id: 'shopping-support',
    title: 'Apoyo para compras de artículos personales y para el hogar',
    description: 'Acompañamiento a supermercado o tienda, apoyo para ubicar artículos, transportar productos y regresar al domicilio. El USUARIO decide qué compra y realiza los pagos.',
    exclusions: ['Decidir las compras o manejar dinero, tarjetas o claves sin autorización del USUARIO.', 'Cargar objetos que superen las condiciones seguras acordadas para el acompañamiento.', TRANSPORT_EXCLUSION],
  },
  {
    id: 'personal-errands',
    title: 'Apoyo para realizar diligencias bancarias, notariales o administrativas',
    description: 'Acompañamiento durante desplazamientos, turnos, orientación y organización de documentos, respetando la privacidad, la autonomía y las decisiones financieras o jurídicas del USUARIO.',
    exclusions: ['Firmar, representar a la persona o tomar decisiones legales o financieras en su nombre.', 'Hacer transacciones, manejar claves o acceder a cuentas bancarias.', 'Retener documentos o dinero de la persona.'],
  },
  {
    id: 'pharmacy-pickup',
    title: 'Apoyo para recoger medicamentos o fórmulas en la farmacia',
    description: 'Acompañar a la persona en la diligencia o realizar, sin su presencia, la solicitud, recogida y entrega de medicamentos previamente autorizados. La gestión sin la persona requiere su autorización y la documentación correspondiente.',
    exclusions: ['Gestionar una recogida sin la autorización o documentación requerida.', 'Administrar medicamentos, modificar dosis o decidir sustituciones.', 'Brindar orientación clínica o asumir cuidados de enfermería.'],
  },
  {
    id: 'institutional-procedures',
    title: 'Apoyo para trámites en EPS, bancos, cajas de compensación o entidades públicas',
    description: 'Acompañamiento para desplazamientos, ubicación de oficinas, gestión de turnos, organización documental y comprensión de los procedimientos administrativos. Los actos que requieren la voluntad y el consentimiento del USUARIO los realiza personalmente el USUARIO.',
    exclusions: ['Ejercer representación legal, financiera o sanitaria.', 'Suplantar a la persona, firmar por ella o decidir sin su consentimiento.', 'Realizar transacciones bancarias o acceder a claves y datos financieros.'],
  },
  {
    id: 'digital-support',
    title: 'Apoyo en el uso de equipos eléctricos, electrónicos y herramientas digitales',
    description: 'Apoyo en el uso, configuración y ajustes básicos de celulares, televisores, computadores, tabletas y otros dispositivos, incluyendo conectividad, accesibilidad, aplicaciones y funciones generales.',
    exclusions: ['Hacer transacciones bancarias, manejar contraseñas o claves, ni acceder a información financiera o sensible.', 'Realizar reparaciones electrónicas o instalaciones eléctricas.', 'Eliminar archivos o modificar información sin autorización de la persona.'],
  },
  {
    id: 'wellbeing-home',
    title: 'Compañía dentro de casa para el bienestar y la estimulación',
    description: 'Acompañamiento en el domicilio mediante juegos de mesa, lectura, conversación, actividades creativas, ejercicios recreativos de memoria, pasatiempos y actividades sociales. Son actividades recreativas y de bienestar, no terapias clínicas.',
    exclusions: ['Realizar terapias clínicas o cuidados de enfermería.', 'Hacer higiene personal, suministrar medicamentos o prestar vigilancia permanente.', 'Lavar platos, cocinar, limpiar, lavar o planchar ropa, ni realizar otros quehaceres de la casa.'],
  },
  {
    id: 'wellbeing-outside',
    title: 'Compañía fuera de casa para bienestar, estimulación y juegos',
    description: 'Acompañamiento fuera del hogar mediante juegos de mesa, lectura, conversación, actividades creativas, ejercicios recreativos de memoria, pasatiempos y actividades sociales. Son actividades recreativas y de bienestar, no terapias clínicas.',
    exclusions: ['Realizar terapias clínicas o cuidados de enfermería.', 'Hacer higiene personal, suministrar medicamentos o prestar vigilancia permanente.', TRANSPORT_EXCLUSION],
  },
  {
    id: 'family-album',
    title: 'Apoyo en la construcción del Libro de la Vida',
    description: 'Actividad de acompañamiento en la que el usuario reconstruye y documenta su historia de vida a partir de fotografías, álbumes familiares, cartas, anécdotas, recuerdos y objetos significativos. A través de conversaciones y espacios de creatividad, se construye un álbum personalizado que reúne las diferentes etapas de su vida, sus experiencias, logros, viajes, vínculos afectivos, tradiciones y momentos memorables.',
    exclusions: ['Retirar fotos o documentos originales, o publicar o compartir el material familiar sin autorización.'],
  },
] as const;

export const ACTIVITY_IDS = activities.map((activity) => activity.id);

export function getActivityCatalog() {
  const catalog = {
    version: ACTIVITIES_VERSION,
    introduction: 'A continuación encontrarás las actividades que le interesaría contratar. Puedes seleccionar varias. Como la mayoría requiere desplazamientos, es importante saber que Con Buena Compañía no es una empresa de transporte, no presta ese servicio y sus acompañantes no pueden conducir vehículos. Cuando se necesite un taxi, registraremos los contactos de confianza de la persona; si no cuenta con uno, deberá autorizarnos expresamente a buscar y coordinar un taxi de confianza prestado por un tercero, marcando la casilla al final de esta sección.',
    scopeNotice: 'En ninguna de estas actividades se permite que el acompañante conduzca vehículos ni realice oficios domésticos, como lavar platos, cocinar, limpiar, lavar o planchar ropa. Estas tareas están excluidas y no se pueden acordar como parte del acompañamiento ni como tareas adicionales.',
    commonExclusion: 'En esta actividad tampoco se permite que el acompañante conduzca vehículos ni realice oficios domésticos.',
    taxiAuthorizationText: 'Autorizo a Con Buena Compañía a buscar y coordinar un taxi de confianza prestado por un tercero para los traslados que se acuerden. Entiendo que Con Buena Compañía no presta el servicio de transporte y que sus acompañantes no pueden conducir vehículos.',
    activities,
  };
  const hash = createHash('sha256').update(JSON.stringify(catalog)).digest('hex');
  return { ...catalog, hash };
}
