import { PeopleManager } from "@/components/PeopleManager";

export const dynamic = "force-dynamic";

export default async function NewcomersPage({ searchParams }: Readonly<{ searchParams: { edit?: string; q?: string; status?: string; page?: string; error?: string; ok?: string } }>) {
  return PeopleManager({
    category: "NEWCOMER",
    basePath: "/newcomers",
    searchParams,
    labels: {
      section: "Bienvenida",
      title: "Personas nuevas",
      subtitle: "Registra personas nuevas que llegan a la iglesia para darles seguimiento y enviarles mensajes.",
      singular: "Persona",
      plural: "personas",
      newLabel: "Nueva persona",
      newTitle: "Registrar persona nueva",
      editTitle: "Editar persona nueva",
      empty: "No hay personas nuevas registradas.",
      activeCountLabel: "activas",
      registeredLabel: "Registrada",
    },
  });
}
