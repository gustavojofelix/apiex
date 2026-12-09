# APIEX — Portal do Investidor

Portal web da APIEX (Agência para a Promoção de Investimento e Exportações de Moçambique), desenvolvido pela Law Technology Solutions. Permite que entidades nacionais e estrangeiras se registem, submetam projectos de exportação, compra e investimento, acompanhem o seu estado e entreguem declarações anuais. Inclui o backoffice onde os técnicos da APIEX analisam registos e projectos e gerem notícias e eventos.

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

O investidor entra no portal (`/painel`); o técnico entra no backoffice (`/admin`). Para repor os dados iniciais, use "Repor dados de demonstração" na página de perfil ou apague a chave `apiex.mock.db` do `localStorage`.

## Funcionalidades da Fase 1

**Área pública**
- Entrada por e-mail ou NUIT, recuperação de palavra-passe (simulada).
- Registo de entidade nacional ou estrangeira, com documento comprovativo. O registo fica pendente até ser aprovado no backoffice.

**Portal do investidor**
- Painel de controlo com notícias, eventos e atalhos para Exportar, Comprar e Investir.
- Submissão de projecto em 4 passos (Representante, Empresa, Projecto, Documentos), com rascunho guardado automaticamente.
- Meus investimentos, com estado e detalhe de cada projecto, incluindo o histórico de decisões.
- Tipos de projecto, directório de entidades aprovadas, informação sobre taxas.
- Declaração anual de investimento e relatórios com totais aprovados e realizados por ano.
- Documentos enviados, notificações, pesquisa, perfil e perguntas frequentes.
- Interface em português e inglês, adaptada a telemóvel, tablet e computador.

**Backoffice APIEX**
- Visão geral com as filas de trabalho pendentes.
- Aprovação ou rejeição de registos de entidades.
- Análise de projectos: colocar em análise, aprovar ou rejeitar, com nota para o investidor. Cada decisão gera uma notificação.
- Gestão de notícias e eventos em duas línguas.

### Fora do âmbito desta fase

- **Pagamento de taxas.** O ecrã de taxas mostra apenas informação; o cartão "Pagar taxa" está desactivado.
- **Mensagens entre investidor e APIEX.** Só existem notificações geradas pelo sistema.
- **Armazenamento real de ficheiros.** Os carregamentos registam apenas nome, tipo e tamanho; o conteúdo não é guardado.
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
| Ícone de mensagens | Removido até a funcionalidade existir |
| Sem ecrãs de backoffice | Backoffice incluído |

O logótipo e a fotografia de fundo do ecrã de entrada são substitutos provisórios; faltam os ficheiros oficiais da APIEX.

## Arquitectura

Angular 22 com componentes standalone, signals, detecção de alterações OnPush e formulários reactivos. Sem biblioteca de componentes: os estilos partilhados estão em `src/styles.scss`.

```
src/app/
  core/
    models.ts            Tipos do domínio (Entidade, Projecto, Declaração, ...)
    catalog.ts           Listas fixas: sectores, regimes, províncias, documentos exigidos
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

Os ecrãs nunca lêem dados directamente. Dependem dos contratos em `core/data/repositories.ts` (`AuthRepository`, `EntityRepository`, `ProjectRepository`, `ContentRepository`, `DeclarationRepository`, `NotificationRepository`), todos assíncronos, tal como o cliente do Supabase. `provide-data.ts` liga cada contrato a uma implementação; hoje, à de `mock/`.

A implementação mock carrega `public/mock/db.json` na primeira utilização e guarda as alterações em `localStorage`, com um pequeno atraso artificial para que os estados de carregamento sejam visíveis.

### Tradução

`{{ 'Texto em português' | t }}` usa o próprio texto português como chave; `core/i18n/en.ts` contém as traduções inglesas e o que faltar aparece em português. Conteúdos geridos (notícias, eventos, perguntas frequentes) guardam as duas línguas no registo, `{ pt, en }`, e são mostrados com o pipe `loc`.

## Fase 2 — integração com o Supabase

1. **Esquema.** Criar as tabelas a partir de `core/models.ts`: `profiles`, `entities`, `projects`, `project_events`, `project_documents`, `declarations`, `notifications`, `news`, `events`, `faqs`, `fees`.
2. **Repositórios.** Criar `core/data/supabase/` com uma classe por contrato e trocar os `useClass` em `provide-data.ts`. Nenhum ecrã precisa de mudar.
3. **Segurança por linha (RLS).** Um investidor só lê e escreve registos da sua entidade; os técnicos lêem tudo. As políticas precisam de testes automáticos, porque passam a ser a fronteira de segurança.
4. **Regras de negócio no servidor.** As transições de estado, a geração do código do projecto e a criação de notificações estão hoje nos repositórios mock. Têm de passar para funções Postgres ou Edge Functions; não podem depender do navegador.
5. **Entrada por NUIT.** O Supabase Auth só autentica por e-mail. É necessária uma função que converta NUIT em e-mail sem permitir descobrir que contas existem.
6. **Ficheiros.** Supabase Storage com um bucket privado e URLs assinados. O documento do registo é enviado antes de existir conta, por isso o fluxo deve criar a conta primeiro e anexar o documento depois.
7. **E-mail.** Verificação de conta e recuperação de palavra-passe através do Supabase Auth.

### Decisões em aberto

- **Alojamento dos dados.** O portal guarda documentos de identificação e dados financeiros de investidores. É preciso confirmar com a APIEX os requisitos legais sobre a localização dos dados e escolher entre o Supabase Cloud (região a confirmar) e uma instalação própria.
- **Meios de pagamento** para as taxas (M-Pesa, e-Mola, transferência bancária) e respectivo processo de reconciliação.
- **Tabela de taxas e perguntas frequentes.** Os valores e textos actuais são ilustrativos e têm de ser substituídos pelos oficiais.
- **Termos e condições.** O registo pede a aceitação, mas o texto ainda não existe.
- **Perfis no backoffice.** Hoje existe um único perfil de técnico; falta saber se são necessários níveis de aprovação.
