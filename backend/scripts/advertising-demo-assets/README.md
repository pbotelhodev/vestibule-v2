# Anúncios de demonstração da Vestibule

Três peças próprias de 1280 × 720 (16:9), claramente identificadas como **Publicidade | Demonstração**. Arquivos versionados em `scripts/advertising-demo-assets/`, gerados originalmente por `scripts/generateAdvertisingDemos.ps1`. Não contêm dados de estudantes, empresas reais, números de desempenho inventados, nem promessas de cobrança.

O fluxo de anunciante atual é solicitação pública em `/anunciar`, com protocolo e chave privada de consulta. Não é uma conta autenticada ou uma contratação financeira automática. Os três anúncios house usam uma única identidade fictícia, Vestibule · Demonstração (`example.invalid`), e IDs determinísticos:

- `de000001-0000-4000-8000-000000000001` — Pro, `https://vestibule.com.br/planos`.
- `de000002-0000-4000-8000-000000000002` — Premium, `https://vestibule.com.br/planos`.
- `de000003-0000-4000-8000-000000000003` — Institucional, `https://vestibule.com.br/enterprise`.

## Prévia sem escrever nada

Executar no diretório backend:

`node scripts/seedAdvertisingDemos.cjs`

O padrão é dry-run: mostra nomes, URLs, tamanho e hashes dos arquivos; não carrega credenciais nem acessa o banco.

## Teste descartável

`node --env-file=.env scripts/testAdvertisingDemosClone.cjs`

O teste exige PostgreSQL local e Asaas sandbox. Cria um banco sintético com nome aleatório `vestibule_ads_test_...` sem copiar nenhuma linha real, executa a migração de campanhas e schema mínimo de administração sintético, testa idempotência, aprovação/auditoria, mídia, envio/consulta HTTP, papéis e pausa. Remove somente o banco criado e o diretório de mídia temporário próprio. Não escreve no `vestibule_db`.

Para outro banco de teste separado, use explicitamente `VESTIBULE_AD_DEMO_DATABASE_URL`, `VESTIBULE_AD_DEMO_STORAGE_ROOT`, `VESTIBULE_AD_DEMO_CONFIRM=HOUSE_ADS_TEST` e `VESTIBULE_AD_DEMO_ADMIN_STUDENT_ID`, com o comando `--apply --confirm-db=<nome-de-teste>`. O nome precisa conter test/sandbox/prelaunch; a raiz de mídia deve ficar separada do storage real.

## Pré-lançamento local (operador autorizado)

Primeiro confirmar que o checkout está no ambiente sandbox, o servidor aponta ao PostgreSQL local `vestibule_db` e que foi realizado backup do banco e de `backend/storage/advertising/`. Confirmar ID de administrador ativo, sem imprimir credenciais.

Em PowerShell, dentro de backend:

```powershell
$env:VESTIBULE_AD_DEMO_CONFIRM = 'HOUSE_ADS_PRELAUNCH'
$env:VESTIBULE_AD_DEMO_ADMIN_STUDENT_ID = '<ID_DO_ADMIN_AUTORIZADO>'
node --env-file=.env scripts/seedAdvertisingDemos.cjs --apply-prelaunch --confirm-db=vestibule_db --approve
```

O modo protegido exige os argumentos exatos, a confirmação e a configuração **real** do backend (.env com o mesmo URL PostgreSQL local e `ASAAS_ENV=sandbox`). Se executado sem `--approve`, os anúncios ficam pendentes. A aprovação pelo serviço existente dura 30 dias, exige administrador ativo e grava auditoria. O seed verifica os hashes das mídias, não substitui criativos existentes divergentes, não sobrescreve campanhas de terceiros, não reativa pausadas ou recusadas e não renova automaticamente campanhas expiradas. Reexecutar não duplica registros ou auditoria já gravada. Não emite cobranças, não envia e-mails, não registra cliques ou impressões fictícios.

Verificação manual após integração: no Staff > Publicidade conferir três peças/durações e prévia; na conta Free pessoal conferir uma peça no dashboard e resultado, abrir destino interno legítimo; Pro/Premium e contas institucionais não devem receber anúncio. A seleção é contextual e aleatória, sem perfil, rastreamento, impressão ou click artificial.
