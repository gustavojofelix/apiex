# APIEX — Portal do Investidor

Portal web da APIEX (Agência para a Promoção de Investimento e Exportações de Moçambique), desenvolvido pela Law Technology Solutions. Permite que entidades nacionais e estrangeiras se registem, submetam projectos de exportação, compra e investimento, acompanhem o seu estado e entreguem declarações anuais. Inclui o backoffice onde os técnicos da APIEX analisam registos e projectos, comentam cada campo e documento, trocam mensagens com o investidor e gerem conteúdos; um supervisor atribui os projectos e acompanha o desempenho da equipa.

**Estado actual: Fase 1 — demonstração com dados fictícios.** Não há servidor: os dados vêm de um ficheiro JSON e ficam guardados no navegador. A aplicação está estruturada para trocar essa fonte pelo Supabase na Fase 2 sem alterar os ecrãs.

## Como executar

Requisitos: Node.js 22.22+ ou 24.15+ e npm.

```bash
npm install
npm start        # http://localhost:4200
npm run build    # compilação de produção em dist/
npm test         # testes unitários (Vitest)
```

### Contas de demonstração

| Perfil | E-mail | NUIT | Palavra-passe |
|---|---|---|---|
| Investidor (entidade aprovada) | `investidor@demo.apiex.mz` | `400123456` | `demo1234` |
| Técnico APIEX (backoffice) | `tecnico@demo.apiex.mz` | — | `demo1234` |
| Segundo técnico APIEX | `tecnico2@demo.apiex.mz` | — | `demo1234` |
| Supervisor APIEX (atribuição e desempenho) | `supervisor@demo.apiex.mz` | — | `demo1234` |

O investidor entra no portal (`/painel`); os técnicos e o supervisor entram no backoffice (`/admin`). Para repor os dados iniciais, use "Repor dados de demonstração" na página de perfil ou apague a chave `apiex.mock.db.v2` do `localStorage`.

Como os dados vivem no navegador, investidor e técnico não conversam em tempo real: para ver o outro lado de uma conversa ou de um pedido de correcções, saia e entre com a outra conta no mesmo navegador.

## Funcionalidades da Fase 1

**Área pública**
- Entrada por e-mail ou NUIT, recuperação de palavra-passe (simulada).
- Registo de entidade nacional ou estrangeira, com documento comprovativo. O registo fica pendente até ser aprovado no backoffice.

**Portal do investidor**
- Painel de controlo com notícias, eventos e atalhos para Exportar, Comprar e Investir.
- Submissão de projecto em 5 passos (Representante, Empresa, Projecto, Documentos, Revisão). Os campos e os documentos exigidos dependem do tipo de projecto; o rascunho é guardado enquanto se escreve; a localização marca-se num mapa.
- Valor do investimento em meticais, dólares, euros ou rands. O portal guarda o valor declarado e o equivalente em dólares ao câmbio de referência desse dia.
- Correcções: quando a APIEX devolve um projecto, o investidor vê os comentários junto dos campos e documentos, corrige, responde e reenvia.
- Mensagens: uma conversa por projecto com a APIEX, onde também aparecem os comentários da análise.
- Meus investimentos, com estado e detalhe de cada projecto, incluindo o histórico de decisões.
- Mapa de projectos aprovados por província, com filtro de período, sector e tipo.
- Biblioteca de leis, regulamentos, guias e formulários.
- Tipos de projecto, directório de entidades aprovadas, informação sobre taxas.
- Declaração anual de investimento e relatórios com totais aprovados e realizados por ano.
- Documentos enviados, notificações, pesquisa, perfil e perguntas frequentes.
- Interface em português e inglês, adaptada a telemóvel, tablet e computador.

**Backoffice APIEX**
- Visão geral com as filas de trabalho pendentes.
- Aprovação ou rejeição de registos de entidades.
- Atribuição: o supervisor entrega cada projecto a um técnico e pode reatribuí-lo. Todos os técnicos vêem todos os projectos; só o técnico responsável e o supervisor comentam e decidem.
- Análise de projectos: comentar qualquer campo ou documento, pedir correcções, aprovar ou rejeitar, com nota para o investidor. Não se aprova com comentários em aberto. Cada decisão gera uma notificação.
- Desempenho (só supervisor): tempos por projecto e por técnico, calculados a partir do registo de auditoria. O tempo de análise conta desde a atribuição e exclui os períodos em que o projecto esteve com o investidor. Dias de calendário.
- Gestão de notícias, eventos e biblioteca em duas línguas, e dos câmbios de referência (só supervisor).

### Apoio à demonstração

- **Ver como.** Com `DEMO_MODE` activo, o botão «Ver como» na barra superior troca entre as contas de demonstração sem sair; num projecto, mantém o mesmo projecto aberto do outro lado.
- **Pré-visualização de documentos.** O conteúdo dos ficheiros não é guardado; a pré-visualização mostra `public/mock/documento-exemplo.pdf`, com aviso. Um PDF carregado na sessão em curso abre com o conteúdo real até a página ser recarregada.

### Fora do âmbito desta fase

- **Pagamento de taxas.** O ecrã de taxas mostra apenas informação; o cartão "Pagar taxa" está desactivado.
- **Assistente com inteligência artificial.** Precisa de um servidor para guardar a chave do serviço e consultar a biblioteca; fica para a Fase 2. O botão «Assistente» do portal é uma pré-visualização: responde a um conjunto fixo de perguntas com textos preparados em `features/assistant.ts`, preenchidos com os dados do portal, e está identificado como tal no ecrã.
- **Mensagens em tempo real.** As conversas ficam no navegador; a entrega imediata entre duas pessoas depende do servidor.
- **Armazenamento real de ficheiros.** Os carregamentos registam apenas nome, tipo e tamanho; o conteúdo não é guardado. Por isso o técnico não pode abrir os documentos que comenta, nem o investidor descarregar os da biblioteca.
- **Envio de e-mails** (verificação de conta, recuperação de palavra-passe).

## Diferenças face ao desenho de 2021

O desenho original (`Apiex screens- LTS 2021.pdf`) foi seguido na identidade visual e na navegação, com estas correcções:

| Desenho original | Implementação |
|---|---|
| Só computador | Responsivo; em ecrãs estreitos o menu lateral passa a gaveta |
| Campos só com texto de exemplo | Etiquetas visíveis e mensagens de erro, por acessibilidade |
| Passo "Empresa" repetia os campos do representante | Campos próprios da empresa (NUIT, forma jurídica, registo comercial) |
| Passo "Projecto" incompleto | Completado com valor do investimento, postos de trabalho e proponentes |
| "Estado" nos endereços | "Província" e "Distrito" para Moçambique |
| Estados Ativo / Inativo / Pendente | Rascunho, Pendente, Em análise, Aprovado, Rejeitado |
| Declaração anual pedia de novo os dados do projecto | Escolhe-se um projecto aprovado e declara-se só o ano |
| Um único carregamento para todos os documentos | Um carregamento por categoria de documento exigida |
| Mistura de português do Brasil e de Moçambique | Português de Moçambique |
| Ícone de mensagens | Liga à caixa de mensagens |
| Valores só em dólares | Quatro moedas, com equivalente em dólares para os totais |
| Sem ecrãs de backoffice | Backoffice incluído |

O logótipo e a fotografia de fundo do ecrã de entrada são substitutos provisórios; faltam os ficheiros oficiais da APIEX.

## Arquitectura

Angular 22 com componentes standalone, signals, detecção de alterações OnPush e formulários reactivos. Sem biblioteca de componentes: os estilos partilhados estão em `src/styles.scss`.

```
src/app/
  core/
    models.ts            Tipos do domínio (Entidade, Projecto, Declaração, ...)
    catalog.ts           Listas fixas: sectores, regimes, províncias, moedas, documentos exigidos
    project-schema.ts    Descrição única dos campos do projecto (ver abaixo)
    performance.ts       Cálculo dos tempos de análise a partir do registo de auditoria
    geo/                 Contornos das províncias para o mapa (gerados)
    data/
      repositories.ts    Contratos de acesso a dados (classes abstractas)
      provide-data.ts    Escolhe a implementação a injectar
      mock/              Implementação da Fase 1 (JSON + localStorage)
    auth/                Sessão e guardas de rota
    i18n/                Tradução PT/EN em tempo de execução
  shared/                Componentes reutilizáveis (ícone, campo, estado, ...)
  layout/                Moldura com menu lateral e barra superior
  features/              Um directório por área funcional
public/mock/db.json      Dados iniciais da demonstração
```

### Camada de dados

Os ecrãs nunca lêem dados directamente. Dependem dos contratos em `core/data/repositories.ts` (`AuthRepository`, `EntityRepository`, `ProjectRepository`, `MessageRepository`, `ContentRepository`, `DeclarationRepository`, `NotificationRepository`), todos assíncronos, tal como o cliente do Supabase. `provide-data.ts` liga cada contrato a uma implementação; hoje, à de `mock/`.

A implementação mock carrega `public/mock/db.json` na primeira utilização e guarda as alterações em `localStorage`, com um pequeno atraso artificial para que os estados de carregamento sejam visíveis.

### Esquema do formulário de projecto

`core/project-schema.ts` descreve cada campo uma só vez: nome, etiqueta, tipo, obrigatoriedade e tipos de projecto a que se aplica. O assistente de submissão, o ecrã de análise e os comentários são gerados a partir dele. A chave de cada campo (por exemplo `details.sector`) é a âncora dos comentários, por isso não deve ser renomeada depois de haver dados reais.

### Registo de auditoria

Cada projecto guarda em `history` os eventos por que passou (submetido, atribuído, análise iniciada, correcções pedidas, reenviado, aprovado, rejeitado), com data e autor. O registo só cresce. O ecrã de desempenho não guarda números próprios: calcula tudo a partir destes eventos (`core/performance.ts`, com testes).

### Mapa

Os contornos das províncias vêm do geoBoundaries (dados do OpenStreetMap, licença ODbL) e estão convertidos em caminhos SVG em `core/geo/mz-provinces.ts`; a atribuição aparece por baixo do mapa. A fonte não separa a cidade de Maputo da província, pelo que a cidade é desenhada como um marcador.

### Tradução

`{{ 'Texto em português' | t }}` usa o próprio texto português como chave; `core/i18n/en.ts` contém as traduções inglesas e o que faltar aparece em português. Conteúdos geridos (notícias, eventos, perguntas frequentes) guardam as duas línguas no registo, `{ pt, en }`, e são mostrados com o pipe `loc`.

## Fase 2 — integração com o Supabase

1. **Esquema.** Criar as tabelas a partir de `core/models.ts`: `profiles`, `entities`, `projects`, `project_events`, `project_documents`, `messages`, `declarations`, `notifications`, `news`, `events`, `faqs`, `fees`, `library_documents`, `exchange_rates`.
2. **Repositórios.** Criar `core/data/supabase/` com uma classe por contrato e trocar os `useClass` em `provide-data.ts`. Nenhum ecrã precisa de mudar.
3. **Segurança por linha (RLS).** Um investidor só lê e escreve registos da sua entidade; os técnicos lêem tudo. As políticas precisam de testes automáticos, porque passam a ser a fronteira de segurança.
4. **Regras de negócio no servidor.** As transições de estado, quem pode atribuir e decidir, a conversão para dólares, a geração do código do projecto e a criação de notificações estão hoje nos repositórios mock. Têm de passar para funções Postgres ou Edge Functions; não podem depender do navegador.
5. **Entrada por NUIT.** O Supabase Auth só autentica por e-mail. É necessária uma função que converta NUIT em e-mail sem permitir descobrir que contas existem.
6. **Ficheiros.** Supabase Storage com um bucket privado e URLs assinados. O documento do registo é enviado antes de existir conta, por isso o fluxo deve criar a conta primeiro e anexar o documento depois.
7. **Mensagens em tempo real** com o Supabase Realtime, e aviso por e-mail de mensagens novas.
8. **Assistente com IA.** Uma Edge Function guarda a chave do serviço e responde com base na biblioteca, nas perguntas frequentes e nas taxas, citando a fonte. Para o técnico: resumo do projecto e verificação de completude; a decisão continua a ser da pessoa.
9. **E-mail.** Verificação de conta e recuperação de palavra-passe através do Supabase Auth.

### Decisões em aberto

- **Alojamento dos dados.** O portal guarda documentos de identificação e dados financeiros de investidores. É preciso confirmar com a APIEX os requisitos legais sobre a localização dos dados e escolher entre o Supabase Cloud (região a confirmar) e uma instalação própria.
- **Meios de pagamento** para as taxas (M-Pesa, e-Mola, transferência bancária) e respectivo processo de reconciliação.
- **Tabela de taxas e perguntas frequentes.** Os valores e textos actuais são ilustrativos e têm de ser substituídos pelos oficiais.
- **Termos e condições.** O registo pede a aceitação, mas o texto ainda não existe.
- **Níveis de aprovação.** Hoje o técnico responsável decide sozinho; falta confirmar se a aprovação final deve passar pelo supervisor.
- **Prazo de referência para a decisão** e se se conta em dias úteis. O painel de desempenho mostra dias de calendário e não assinala atrasos.
- **Câmbios.** As taxas da demonstração são ilustrativas. Falta definir a fonte oficial e quem as actualiza.
- **Biblioteca.** Os títulos da demonstração são ilustrativos; a APIEX tem de confirmar a lista e fornecer os ficheiros.
- **Envio de dados a um serviço de IA externo.** Depende da decisão sobre o alojamento dos dados e do acordo da APIEX.
