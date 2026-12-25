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