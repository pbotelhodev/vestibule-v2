# Login individual com Google (OAuth 2.0 / OpenID Connect)

No Google Cloud Console, configure um projeto Vestibule com Google Auth Platform (público externo, apenas escopos openid, email, profile). Complete branding, domínio autorizado e revisão exigida pelo Google. Crie um OAuth Client do tipo Web Application com o redirect exato:

    https://vestibule.com.br/login

Para desenvolvimento local, registre separadamente http://localhost:5173/login e configure GOOGLE_REDIRECT_URI de acordo.

No backend/.env (nunca no frontend e nunca no Git):

    GOOGLE_CLIENT_ID=
    GOOGLE_CLIENT_SECRET=
    GOOGLE_REDIRECT_URI=https://vestibule.com.br/login

O botão é habilitado somente com configuração válida. O fluxo usa código de autorização, PKCE, estado assinado, nonce e verificação da assinatura, emissor, audiência e validade do ID token. Não guarda tokens do Google nem solicita acesso a outros serviços. O login só opera no ambiente individual; conta local com o mesmo e-mail precisa confirmar a senha uma única vez para vincular. Novos usuários aceitam os termos atuais e verificam telefone se SMS estiver disponível. Contas escolares permanecem isoladas. A sessão da plataforma é criada pelo fluxo JWT existente. Para definir senha local numa conta Google recém-criada, utilize recuperação pelo e-mail confirmado.

Teste local: node --test test/googleAuth.test.js. Testar também cadastro, vínculo, login recorrente, cancelamento do consentimento e retorno ao checkout após fornecer credenciais reais ao servidor.
