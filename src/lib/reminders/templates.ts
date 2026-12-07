export type ReminderTemplateVars = {
  nombre: string;
  rol: string;
  fecha: string;
  hora: string;
  servicio: string;
};

export const DEFAULT_REMINDER_TEMPLATE =
  "Hola {nombre}, te recordamos que te corresponde servir en *{rol}* el {fecha} a las {hora} ({servicio}). Gracias por tu servicio.";

export function renderTemplate(template: string, vars: ReminderTemplateVars): string {
  return template
    .replaceAll("{nombre}", vars.nombre)
    .replaceAll("{rol}", vars.rol)
    .replaceAll("{fecha}", vars.fecha)
    .replaceAll("{hora}", vars.hora)
    .replaceAll("{servicio}", vars.servicio);
}