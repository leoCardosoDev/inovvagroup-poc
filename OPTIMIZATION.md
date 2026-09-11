# Auditoria e otimização — Inovva Group

## Problemas encontrados e correções

- O preloader aguardava todas as imagens da página (inclusive lazy) e fontes, podendo bloquear leitura e rolagem por até dez segundos. Foi removido; o conteúdo e o pôster aparecem diretamente no HTML.
- Havia pré-carregamento de quadros distribuídos pela sequência, antes da interação, e retenção crescente de imagens decodificadas. Agora o primeiro quadro aparece imediatamente e oito quadros próximos são preparados após o carregamento inicial; a fila acompanha a posição de rolagem, descarta pedidos pendentes distantes e limita o cache a 10 quadros em mobile ou 16 em desktop, além do primeiro quadro.
- Fontes e bibliotecas dependiam de Google Fonts/CDN. Mantidas as famílias e versões, agora locais, com WOFF2, `font-display: swap`, preload da fonte do título e scripts independentes da navegação. O conjunto latino inclui os caracteres portugueses.
- O canvas não fornecia imagem quando JavaScript ou GSAP falhava. Um pôster HTML decorativo permanece disponível nesses casos e com movimento reduzido/economia de dados.
- Metadados resumiam a marca a um slogan. Título e descrição agora explicam a consultoria executiva e os serviços. Foram adicionados canonical, robots, sitemap, Open Graph, Twitter Cards, favicon, manifest e imagem de compartilhamento.
- A lista de indicadores tinha `dt` dentro de wrappers inadequados e parágrafos fora de `dd`. A semântica foi corrigida sem retirar indicadores.
- O menu não isolava o fundo nem transferia o foco para o destino. Agora usa `inert`, Escape, restauração de foco, foco no destino e fechamento ao trocar para desktop. Foi adicionado link para pular ao conteúdo e mantida navegação sem JavaScript.
- Havia textos secundários abaixo do contraste mínimo sobre fundos claros e etapas do método com opacidade reduzida. Os tons e a opacidade foram ajustados; contatos no rodapé receberam alvos de 44 px.
- O design system podia ser indexado como página institucional. Recebeu `noindex` e é excluído da publicação, assim como referências e fontes não utilizadas.

## SEO, GEO, AEO e entidades

A página mantém um H1 e a hierarquia das seções. Serviços, profissional responsável, endereço, telefone e e-mail são identificáveis no HTML, independentemente de execução de scripts. O conteúdo institucional relevante e as URLs de seção foram preservados.

O JSON-LD conecta `ProfessionalService` (subtipo de empresa local/Organization), `Person`, `WebSite`, `WebPage`, cinco `Service` e `FAQPage`. Nome, cargo, endereço e contatos derivam do conteúdo já existente. Não foram inventados horários, coordenadas, certificações, avaliações, preços, prazos nem locais atendidos. O endereço indica a sede, sem presumir cobertura geográfica.

Foram incluídas três perguntas com respostas autossuficientes sobre perfil das empresas atendidas, funcionamento do método e localização/contato. As mesmas respostas aparecem em `FAQPage`. Links contextuais levam às etapas e ao contato. Não foram criadas páginas redundantes, breadcrumbs artificiais, hreflang sem tradução nem schemas de produtos ou artigos inexistentes.

A abordagem GEO prioriza conteúdo rastreável, informações explícitas e relações coerentes entre entidades, seguindo os fundamentos de [dados estruturados do Google](https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data). Não existe promessa de citação em IA ou de rich results. A prioridade da imagem inicial e o lazy loading fora da dobra seguem as orientações de [otimização de LCP](https://web.dev/articles/optimize-lcp).

## Performance e validação

- Sequência: cerca de **126 MiB → 44 MiB** de arquivos (604 quadros preservados). Os originais não entram em `dist/`; o navegador carrega quadros conforme a rolagem.
- Retrato: aproximadamente **1,4 MiB → 130 KiB**, ou **60 KiB** na variante menor, com `srcset`, `sizes`, dimensões explícitas, lazy loading e decoding assíncrono.
- Logos: aproximadamente **254 KiB → 79 KiB** para o par, mantendo transparência e proporções.
- Bibliotecas/fontes locais; nenhum pedido externo na navegação testada. Preparação inicial limitada a nove quadros, incluindo o pôster; sem espera global.
- Removidos CSS do preloader, seu JavaScript, a entrada animada que ocultava o título e a transferência de `proof-data.js`, que não era consumido pela interface.
- Sete cenários funcionais exercitados no Chromium: desktop, celular, tela de 320 px, tablet, movimento reduzido, JavaScript desligado e biblioteca de animação indisponível.
- Verificados foco/menu, perguntas nativas, ausência de overflow horizontal, estabilidade da altura durante a rolagem, âncoras e leitura do conteúdo.
- Após as correções de contraste, axe-core 4.10.3 não encontrou violações nos cinco cenários com auditoria automática (WCAG A/AA 2.0/2.1 e boas práticas).
- Verificação estática cobre metadados, arquivos referenciados, hierarquia de títulos, IDs, correspondência FAQ/schema, XML, quantidade de quadros e integridade gzip.

As medições locais não substituem dados de usuários reais. Não foi atribuído um score Lighthouse nem declarado atendimento a Core Web Vitals em produção. A acessibilidade automática também não substitui avaliação humana com leitores de tela.

## Ajuste da primeira rolagem

Quando faltava um quadro próximo, o fallback podia retornar ao primeiro quadro mesmo após a animação avançar. Agora mantém a última imagem exibida enquanto o próximo quadro fica disponível. Um buffer inicial de oito quadros distribuídos pelos primeiros 32 prepara o primeiro gesto sem bloquear leitura ou navegação. Imagens são decodificadas antes de entrar na fila de desenho; atualizações são agrupadas em um único desenho por frame, com dimensões do canvas reutilizadas até um resize.

## Dependências de hospedagem e negócio

1. Publicar `dist/` e ativar HTTPS, redirecionamentos HTTP/sem-www, resposta 404 real, cache e compressão no provedor. O trecho Nginx e `_headers` estão preparados; não foram aplicados a um servidor externo.
2. Enviar o sitemap ao Google Search Console e Bing Webmaster Tools, verificar propriedade e acompanhar indexação, URLs canônicas e Core Web Vitals reais (LCP, INP e CLS).
3. Confirmar/manter o perfil da empresa nos serviços de mapas com os mesmos dados públicos. Horários e área de atendimento só devem ser publicados após validação.
4. Expandir serviços com páginas próprias quando houver conteúdo específico suficiente, casos documentados e autorização para publicar fontes. Evitar páginas quase idênticas para cidades ou palavras-chave.
5. A comprovação dos indicadores continua sendo a validação institucional já registrada; fontes públicas e casos autorizados podem fortalecer a verificabilidade futura.
6. Reavaliar a qualidade da sequência em telas muito grandes e dispositivos de pouca memória, usando dados reais para decidir se vale criar outras resoluções ou uma alternativa de vídeo.

## Correção da imagem de compartilhamento

A composição PNG conservava transparência na área do logo, que podia receber fundo branco na prévia e ocultar as letras brancas. A imagem foi renderizada com fundo institucional sólido e exportada como JPEG de 1200 × 630, sem canal alpha. Open Graph, Twitter Cards e JSON-LD usam a nova URL `inovva-group-share-v2.jpg`.
