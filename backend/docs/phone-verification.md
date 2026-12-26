# Verificação de telefone por SMS

A aplicação não utiliza telefone/SMS para autenticação, senha ou recuperação de conta. O código comprova apenas posse de um número no momento da verificação. Telefones oficiais de contato das instituições continuam em cadastro separado.

## Configuração local (backend/.env)

Preencha as variáveis abaixo somente no ambiente do servidor. Não publique chaves nem use VITE_ nesses campos. Os exemplos estão vazios de propósito.

    PHONE_OTP_SECRET=
    TWILIO_ACCOUNT_SID=
    TWILIO_AUTH_TOKEN=
    TWILIO_FROM_NUMBER=

PHONE_OTP_SECRET deve conter no mínimo 32 caracteres aleatórios e secretos; mantenha-o estável. TWILIO_FROM_NUMBER deve ser um número habilitado para SMS no provedor (formato +código do país). Configure o provedor em modo permitido/ambiente de teste antes de disponibilizar aos alunos. Não envie SMS durante testes automatizados.

Quando as quatro variáveis estiverem configuradas, novos cadastros exigirão confirmação por SMS. Sem configuração, o cadastro sem telefone continua funcionando e o perfil explica que o SMS está indisponível. O checkout de teste não exige telefone nessa condição.

## Notificação de transferência

Se o telefone já estiver verificado em outra conta, a verificação é transferida atomicamente e o contato pessoal anterior correspondente é removido, sem mudar e-mail, senha, matrícula ou sessão. Quando o antigo estudante tiver e-mail verificado e o envio estiver configurado, recebe uma notificação. O cadastro de contato oficial institucional não é removido.

    RESEND_API_KEY=
    EMAIL_FROM=

## Proteções

Código HMAC sem armazenar OTP em texto puro, expiração de 5 minutos, até 5 tentativas por código, limites por telefone e por conta, janela de reenvio de 60 segundos, prova de uso único com validade de 10 minutos. O comprovante de cadastro é vinculado ao e-mail e ambiente institucional ou individual. As rotas de perfil exigem sessão autenticada. Nenhum dado real é enviado nos testes de serviço.

Teste: node --test test/phoneVerification.test.js a partir de backend.
## Twilio Verify trial (opcional, teste privado)

A conta trial atual nao permite enviar textos OTP personalizados pela API de Messaging. Use a API Verify com o template do provedor. O trial tem limite de destinatarios previamente verificados, por isso permanece **desabilitado para cadastro publico**. O teste e restrito a contas de estudante existentes e identificadas explicitamente; nao habilite em producao antes da aprovacao comercial e de entrega real.

No backend/.env (nao compartilhar segredos):

    TWILIO_VERIFY_TRIAL_MODE=true
    TWILIO_VERIFY_SERVICE_SID=
    TWILIO_VERIFY_TRIAL_STUDENT_IDS=
    TWILIO_VERIFY_TRIAL_NUMBERS=
    TWILIO_ACCOUNT_SID=
    TWILIO_AUTH_TOKEN=

Preencha o Service SID VA do Verify, o Account SID AC e o Auth Token. Os dois allowlists sao separados por virgula: IDs UUID de contas de teste, numeros E.164 verificados previamente junto ao Twilio. Preferencialmente use uma unica conta de teste e um unico numero. Assinale o modo trial antes de preencher as credenciais. Entre na conta de teste, abra o perfil e solicite a verificacao do numero permitido. O servidor somente marca a posse depois da verificacao real aprovada no provedor e de um comprovante de uso unico. Nao ha numero de remetente proprio no trial. Cadastros normais nao exigem este OTP e os demais perfis nao podem disparar SMS. Nenhuma transacao financeira e habilitada por esta configuracao.

Documentacao: https://www.twilio.com/docs/usage/trials/try-out-verify
