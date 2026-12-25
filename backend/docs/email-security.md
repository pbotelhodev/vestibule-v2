# E-mails de segurança

A recuperação de senha e confirmação de endereço utilizam e-mail transacional Resend, com remetente verificado. Configure estas variáveis no arquivo de ambiente do backend (não no frontend ou no Git):

- `RESEND_API_KEY`: chave secreta do provedor.
- `EMAIL_FROM`: remetente verificado, por exemplo `Vestibule <conta@vestibule.com.br>`.
- `APP_PUBLIC_URL=https://vestibule.com.br`.

O serviço recusa envio se a chave, o remetente ou o domínio oficial não estiverem configurados. Nunca retorna token de recuperação pela API. O link individual aponta para o domínio principal; o escolar, para o subdomínio correspondente. O domínio e remetente precisam ser autorizados/verificados junto ao provedor.

Recuperação: a conta não é modificada ao solicitar; o usuário abre o link recebido (30 minutos, uso único), define e confirma a senha. Respostas públicas são genéricas por privacidade.

Verificação: o usuário autenticado pode solicitar pelo perfil. O link tem validade de 24 horas; não bloqueia contas existentes. Após confirmar, a conta indicada fica verificada.

Troca de e-mail: confirma o endereço atual com senha e depois o novo endereço; o login não muda até confirmar as duas etapas.

Em testes, use os mailers injetáveis das funções dos serviços de segurança. Não coloque credenciais reais nos fixtures.
