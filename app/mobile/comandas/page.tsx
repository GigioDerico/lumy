export default function MobileComandasPage() {
  return (
    <main className="px-4 py-6 pb-24 min-h-dvh">
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-[#1F2937]">Comandas em Aberto</h1>
        <p className="text-sm text-[#667085] mt-1">Em breve — em construção (Bloco 4).</p>
      </header>

      <div className="rounded-xl border border-[#E7E1DC] bg-white p-6">
        <p className="text-sm text-[#1F2937]">
          Esta tela está sendo desenvolvida na spec{" "}
          <code className="text-[#6F2D5C]">050-mobile-pwa-funcionarias</code>.
        </p>
        <p className="text-sm text-[#667085] mt-3">
          A fundação do app mobile (layout, manifest, rotas) está pronta.
          Próximos blocos implementarão login, lista de comandas, agenda, ganhos e perfil.
        </p>
      </div>
    </main>
  );
}
