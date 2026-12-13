import { PeopleManager } from "@/components/PeopleManager";

export const dynamic = "force-dynamic";

export default async function MembersPage({ searchParams }: Readonly<{ searchParams: { edit?: string; q?: string; status?: string; page?: string; error?: string; ok?: string } }>) {
  return PeopleManager({
    category: "SERVER",
    basePath: "/members",
    searchParams,
    labels: {
      section: "Equipo",
      title: "Servidores",
      subtitle: "Gestiona las personas que sirven y reciben recordatorios por WhatsApp.",
      singular: "Servidor",
      plural: "servidores",
      newLabel: "Nuevo servidor",
      newTitle: "Nuevo servidor",
      editTitle: "Editar servidor",
      empty: "No hay servidores registrados.",
      activeCountLabel: "activos",
    },
  });
}
