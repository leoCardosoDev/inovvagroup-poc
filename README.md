# Inovva Group

Site institucional estático em português, com apresentação do grupo, áreas de atuação, método, indicadores, dúvidas e contato. Domínio oficial confirmado: **https://www.inovvacapitalgroup.com.br/**.

## Desenvolvimento e publicação

Não há dependências de runtime ou gerenciador de pacotes. Fontes WOFF2 e GSAP 3.12.5 são locais; suas licenças acompanham os arquivos.

```bash
python3 -m http.server 8080
python3 scripts/build.py --url https://www.inovvacapitalgroup.com.br/
python3 scripts/check-static.py
```

Publique **somente o conteúdo de `dist/`**. O build recria essa pasta; não armazene arquivos manuais nela. Ele gera canonical, Open Graph, Twitter Cards, IDs absolutos em JSON-LD, robots, sitemap, página de erro e versões gzip de recursos textuais. Referências, documentação, design system e mídias originais não utilizadas ficam fora da publicação. A página principal também possui metadata completa no código-fonte.

O domínio confirmado é a origem de produção. Se ele mudar, atualize também os metadados do `index.html` fonte e execute o build com o novo endereço. `sitemap.xml` contém apenas a página institucional: fragmentos são seções, não páginas independentes.

`_headers` configura cache e cabeçalhos nos hosts que reconhecem esse formato. Para Nginx, [deploy/nginx-site.inc](deploy/nginx-site.inc) fornece um trecho para o servidor HTTPS existente. Ative HTTPS com o certificado real; redirecione HTTP e o domínio sem `www` para a versão oficial. No Nginx, `/index.html` redireciona para `/` e URLs ausentes retornam 404. Em outros hosts, configure o equivalente. Evite fallback universal para `index.html`, que produziria soft 404.

Gzip é configurável no Nginx; os `.gz` gerados somente são utilizados por servidores que suportam arquivos pré-comprimidos. O `http.server` de desenvolvimento não aplica `_headers`, compressão nem a página 404 personalizada. Verifique esses comportamentos no servidor final. O build não altera a hospedagem e não publica automaticamente.

## Validação

A verificação estática usa apenas Python. A verificação de navegador requer uma instalação de Playwright/Chromium no ambiente de desenvolvimento:

```bash
SITE_URL=http://127.0.0.1:8080/dist/ node scripts/check-site.cjs
```

O teste `node scripts/check-hero-buffer.cjs` simula indisponibilidade de quadros durante a rolagem e verifica que a animação mantém a imagem anterior. Para comparar com uma versão antiga, informe o caminho do JavaScript em `HERO_BASELINE`.

Quando necessário, informe `PLAYWRIGHT_MODULE` (caminho do pacote), `CHROMIUM_PATH` (executável) e `AXE_PATH` (axe-core local). O teste verifica desktop, celular, 320 px, tablet, movimento reduzido, ausência de JavaScript e falha de animação. Com axe-core, falha caso sejam detectadas violações. O relatório local é salvo em `/tmp/inovva-audit-results.json`.

## Conteúdo e mídia

- `index.html`: conteúdo indexável, contato, perguntas/respostas e JSON-LD. Ao alterar FAQs, atualize também `FAQPage`; o teste verifica a correspondência literal.
- `script.js`: navegação, contato, revelação de seções e carregamento independente da animação.
- `hero-sequence.js`: sequência com filas limitadas e descarte de quadros antigos; não carrega com movimento reduzido, economia de dados ou conexão 2G identificável.
- `contact-data.js`: canais institucionais validados. Mantenha os contatos em sincronia com HTML e schema.
- `proof-data.js`: registro histórico dos indicadores; não é transferido ao navegador. Os indicadores publicados continuam no HTML.
- `assets/images/`: retrato responsivo, logos WebP e identidade para compartilhamento/favicon.
- `assets/video/sequence/`: 604 quadros WebP a 1600 × 900. Os originais permanecem em `assets/video/frames/`, fora do build.
- `assets/fonts/` e `assets/vendor/`: fontes e bibliotecas locais com atribuição/licenças.

Para regenerar a sequência a partir dos originais (sobrescreve somente derivados):

```bash
ffmpeg -y -framerate 30 -i assets/video/frames/frame-%06d.webp -vf scale=1600:-1 -c:v libwebp -quality 80 -compression_level 4 assets/video/sequence/frame-%06d.webp
```

Leia [OPTIMIZATION.md](OPTIMIZATION.md) para resultados e pendências da auditoria.

A imagem de compartilhamento usa JPEG opaco (`assets/images/inovva-group-share-v2.jpg`), composto com o logo original sobre azul institucional. Para regenerá-la com Playwright: `node scripts/render-social.cjs`. Atualize o nome nos metadados e no build ao criar uma nova versão.
