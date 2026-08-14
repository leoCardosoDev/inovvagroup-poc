/*
 * Registro de prova institucional.
 *
 * Mantenha `evidence` vazio até existir material explicitamente aprovado.
 * Cada item publicado precisa de status `approved`, fonte com referência de
 * autorização e contexto. Imagens devem ser WebP locais em `assets/`.
 *
 * Formatos aceitos: `case`, `testimonial` e `result`.
 * Itens `result` também exigem `facts` com label, value e description.
 */
window.INOVVA_PROOF_DATA = {
  evidence: [
    {
      id: "indicadores-institucionais-2026",
      status: "approved",
      type: "result",
      title: "Indicadores institucionais validados.",
      context: "Leitura de escala, experiência e faixa de atendimento declaradas como validadas para a comunicação institucional.",
      source: {
        status: "approved",
        label: "Validação fornecida pelo solicitante",
        date: "2026-08-13",
        reference: "Registro de validação institucional — 2026-08-13",
        context: "Informações fornecidas para publicação nesta entrega institucional.",
      },
      facts: [
        {
          label: "Experiência",
          value: "+16 anos",
          description: "Experiência declarada como validada.",
        },
        {
          label: "Projetos viáveis",
          value: "Mais de R$ 100 milhões",
          description: "Volume declarado em projetos viáveis.",
        },
        {
          label: "Faixa de atendimento",
          value: "R$ 2 milhões a R$ 300 milhões",
          description: "Empresas com receita anual nessa faixa.",
        },
      ],
    },
  ],
};
