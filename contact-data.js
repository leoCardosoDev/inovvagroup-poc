/*
 * Canal de relacionamento institucional.
 *
 * Mantenha este estado enquanto não houver um canal validado. Quando existir,
 * use `status: "validated"`, informe uma URL segura em `destination` e
 * descreva o destino em `destinationLabel`. Não crie destinos fictícios.
 */
window.INOVVA_CONTACT_DATA = {
  status: "validated",
  destination: "https://www.instagram.com/inovva.consulting/",
  destinationLabel: "Abrir Instagram @inovva.consulting",
  newContext: true,
  channels: [
    {
      id: "inovva-consulting",
      label: "@inovva.consulting",
      url: "https://www.instagram.com/inovva.consulting/",
      description: "Inovva Consulting",
      status: "validated",
    },
    {
      id: "inovva-capital-group",
      label: "@inovvacapital_group",
      url: "https://www.instagram.com/inovvacapital_group/",
      description: "Inovva Capital Group",
      status: "validated",
    },
    {
      id: "doutor-das-financas",
      label: "@doutordasfinancas",
      url: "https://www.instagram.com/doutordasfinancas/",
      description: "Doutor das Finanças",
      status: "validated",
    },
  ],
};
