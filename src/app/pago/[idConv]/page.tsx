import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PaymentForm from "@/components/PaymentForm";
import { buildConvenioFormSchema } from "@/lib/convenioForms";
import { formatConvenioName, getConvenioById } from "@/lib/convenios";

interface PagoPageProps {
  params: Promise<{ idConv: string }>;
}

export async function generateMetadata({
  params,
}: PagoPageProps): Promise<Metadata> {
  const { idConv } = await params;
  const convenio = await getConvenioById(decodeURIComponent(idConv));

  if (!convenio) {
    return { title: "Convenio no encontrado — TuMarca" };
  }

  const displayName = formatConvenioName(convenio.name);
  return {
    title: `${displayName} — Realiza tu pago | TuMarca`,
    description: `Realiza el pago en línea de ${displayName} de forma rápida y segura.`,
  };
}

export default async function PagoConvenioPage({ params }: PagoPageProps) {
  const { idConv } = await params;
  const convenio = await getConvenioById(decodeURIComponent(idConv));

  if (!convenio) {
    notFound();
  }

  const displayName = formatConvenioName(convenio.name);
  const schema = buildConvenioFormSchema(convenio);

  return (
    <main className="page-canvas">
      <div className="pay-page">
        <header className="pay-page-header">
          <h1 className="pay-page-title">Realiza tu pago</h1>
          <div className="color-dots color-dots--compact" aria-hidden="true">
            <span className="color-dots__dot color-dots__dot--navy" />
            <span className="color-dots__dot color-dots__dot--red" />
            <span className="color-dots__dot color-dots__dot--blue" />
            <span className="color-dots__dot color-dots__dot--green" />
          </div>
        </header>

        <PaymentForm
          convenio={convenio}
          displayName={displayName}
          schema={schema}
        />
      </div>
    </main>
  );
}
