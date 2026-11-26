import Link from "next/link";
import { notFound } from "next/navigation";
import { BANK_ENTITY_MAPPINGS } from "@/lib/bankRedirectMap";

interface TestBankPageProps {
  params: Promise<{ hash: string }>;
}

export default async function TestBankPage({ params }: TestBankPageProps) {
  const { hash } = await params;
  const entity = BANK_ENTITY_MAPPINGS.find(
    (e) => e.hash.toLowerCase() === hash.toLowerCase()
  );

  return (
    <main
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "70vh",
        padding: "24px",
      }}
    >
      <div
        style={{
          background: "#ffffff",
          borderRadius: "20px",
          border: "1px solid #d7e3ef",
          boxShadow: "0 10px 30px rgba(0, 22, 53, 0.08)",
          padding: "40px",
          maxWidth: "480px",
          width: "100%",
          textAlign: "center",
        }}
      >
        <span
          style={{
            display: "inline-block",
            padding: "6px 16px",
            background: "#e0f2fe",
            color: "#0284c7",
            borderRadius: "9999px",
            fontWeight: 700,
            fontSize: "12px",
            letterSpacing: "0.5px",
            textTransform: "uppercase",
            marginBottom: "16px",
          }}
        >
          Redirección de Test Exitosa
        </span>

        <h1
          style={{
            fontSize: "24px",
            fontWeight: 800,
            color: "#001635",
            margin: "0 0 10px 0",
          }}
        >
          {entity ? entity.name : "Entidad Bancaria"}
        </h1>

        <p
          style={{
            color: "#62738d",
            fontSize: "14px",
            margin: "0 0 20px 0",
            lineHeight: 1.5,
          }}
        >
          El sistema identificó el BIN de la tarjeta y redirigió correctamente a
          la carpeta de prueba asignada:
        </p>

        <div
          style={{
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: "12px",
            padding: "12px 16px",
            marginBottom: "24px",
          }}
        >
          <div style={{ fontSize: "12px", color: "#94a3b8", marginBottom: "4px" }}>
            Ruta relativa en pasarela
          </div>
          <code
            style={{
              fontSize: "15px",
              fontWeight: 700,
              color: "#0f172a",
              fontFamily: "monospace",
            }}
          >
            /test/{hash}/
          </code>
        </div>

        <Link
          href="/"
          className="gw-btn-primary"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            textDecoration: "none",
            width: "100%",
          }}
        >
          Probar otra orden en la pasarela
        </Link>
      </div>
    </main>
  );
}
