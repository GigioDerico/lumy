import ExcelJS from "exceljs";

const sheets = [
  {
    name: "Clientes",
    columns: ["nome", "email", "telefone", "aniversario", "observacoes"],
    example: ["Ana Silva", "ana@email.com", "11999991111", "10/05/1990", "Cliente VIP"],
  },
  {
    name: "Categorias",
    columns: ["nome", "descricao", "cor", "icone", "ativo"],
    example: ["Cabelo", "Servicos de cabelo", "#6F2D5C", "scissors", "sim"],
  },
  {
    name: "Servicos",
    columns: ["nome", "descricao", "preco", "duracao_minutos", "comissao_percentual", "categoria_nome", "ativo"],
    example: ["Corte feminino", "Corte e finalizacao", "120,00", "60", "30", "Cabelo", "sim"],
  },
  {
    name: "Pacotes",
    columns: ["nome", "descricao", "servicos_nomes", "desconto_percentual", "preco", "duracao_minutos", "ativo"],
    example: ["Dia da noiva", "Preparacao completa", "Corte feminino; Escova", "10", "300,00", "180", "sim"],
  },
];

export async function buildImportTemplateBuffer(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Lumy";
  workbook.created = new Date();

  const instructions = workbook.addWorksheet("Instrucoes");
  instructions.addRows([
    ["Modelo de importacao Lumy"],
    ["Preencha as abas Clientes, Categorias, Servicos e Pacotes."],
    ["Nao inclua salon_id, salao ou unidade. O Lumy usa o salao do usuario autenticado."],
    ["Pacotes usam nomes de servicos separados por ponto e virgula (;)."],
    ["Servicos podem referenciar categoria pelo campo categoria_nome."],
  ]);
  instructions.getColumn(1).width = 110;

  for (const sheet of sheets) {
    const worksheet = workbook.addWorksheet(sheet.name);
    worksheet.addRow(sheet.columns);
    worksheet.addRow(sheet.example);
    worksheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    worksheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF6F2D5C" } };
    sheet.columns.forEach((_, index) => {
      worksheet.getColumn(index + 1).width = 24;
    });
  }

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
