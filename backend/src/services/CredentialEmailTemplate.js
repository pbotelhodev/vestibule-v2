const { URL } = require("node:url");
const escape = value => String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
const content = {
 VERIFY:{title:"Confirme seu e-mail",preheader:"Conclua a verificação e mantenha sua conta Vestibule protegida.",intro:"Falta só mais um passo para confirmar seu acesso. Clique no botão abaixo para verificar o endereço de e-mail da sua conta.",action:"Confirmar meu e-mail",deadline:"24 horas",note:"Se você não solicitou esta confirmação, pode ignorar a mensagem. Seu acesso atual não será alterado."},
 RESET:{title:"Redefina sua senha",preheader:"Use o link seguro para criar uma nova senha.",intro:"Recebemos uma solicitação para redefinir a senha da sua conta Vestibule. Se foi você, basta continuar pelo botão abaixo.",action:"Criar nova senha",deadline:"30 minutos",note:"Se você não solicitou a alteração, ignore esta mensagem. Sua senha atual continuará funcionando."},
 CURRENT:{title:"Autorize a troca de e-mail",preheader:"Confirme a solicitação antes de alterar seu endereço.",intro:"Recebemos um pedido de alteração do endereço de e-mail da sua conta. Continue pelo botão abaixo para confirmar seus dados e indicar o novo endereço.",action:"Continuar alteração",deadline:"30 minutos",note:"Se você não reconhece a solicitação, ignore a mensagem. Seu e-mail atual permanecerá o mesmo."},
 NEW:{title:"Confirme seu novo e-mail",preheader:"Finalize a atualização segura da sua conta.",intro:"Você está a um passo de concluir a troca de e-mail. Confirme que tem acesso a este endereço para finalizar a alteração.",action:"Confirmar novo e-mail",deadline:"30 minutos",note:"Se você não solicitou esta alteração, pode ignorar a mensagem. Nenhum endereço será atualizado sem sua confirmação."},
};
function credentialEmailHtml({kind,link}){
 const copy=content[kind];
 if(!copy)throw Error("Tipo de e-mail inválido.");
 const url=new URL(link);
 if(url.protocol!=="https:"||url.username||url.password||!(url.hostname==="vestibule.com.br"||url.hostname.endsWith(".vestibule.com.br"))||!/^\/credenciais\/(recuperar|trocar-email)$/.test(url.pathname)||!/^#[a-z-]+:[a-f0-9]{64}$/.test(url.hash))throw Error("Link inválido.");
 const href=escape(url.toString());
 return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>'+escape(copy.title)+' | Vestibule</title></head>'+
 '<body style="margin:0;padding:0;background:#edf5f4;color:#102b3b;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;">'+
 '<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#edf5f4;">'+escape(copy.preheader)+'</div>'+
 '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#edf5f4;"><tr><td align="center" style="padding:32px 14px;">'+
 '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background:#ffffff;border:1px solid #d9e8e5;border-radius:18px;overflow:hidden;">'+
 '<tr><td style="height:6px;background:#087e76;font-size:0;line-height:6px;">&nbsp;</td></tr>'+
 '<tr><td style="padding:28px 34px 24px;border-bottom:1px solid #e6efed;"><img src="https://vestibule.com.br/boot-logo.png" alt="Vestibule" width="164" height="27" style="display:block;width:164px;height:auto;max-width:100%;font-size:20px;font-weight:800;color:#087e76;border:0;"></td></tr>'+
 '<tr><td style="padding:34px 34px 30px;"><p style="margin:0 0 10px;color:#087e76;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">Segurança da conta</p>'+
 '<h1 style="margin:0 0 15px;font-size:30px;line-height:1.2;letter-spacing:-.7px;color:#0d3d3b;font-weight:800;">'+escape(copy.title)+'</h1>'+
 '<p style="margin:0;color:#4c6468;font-size:16px;line-height:1.65;">'+escape(copy.intro)+'</p>'+
 '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:27px;"><tr><td bgcolor="#087e76" style="border-radius:9px;background:#087e76;mso-padding-alt:15px 25px;"><a href="'+href+'" style="display:inline-block;padding:15px 25px;color:#ffffff;text-decoration:none;font-size:15px;line-height:20px;font-weight:700;border-radius:9px;">'+escape(copy.action)+' &nbsp;&#8594;</a></td></tr></table>'+
 '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:28px;background:#f0f7f5;border-radius:10px;"><tr><td style="padding:15px 18px;border-left:3px solid #14b8a6;"><p style="margin:0 0 5px;color:#126760;font-size:13px;font-weight:700;">Este link é válido por '+escape(copy.deadline)+'.</p><p style="margin:0;color:#4c6468;font-size:12px;line-height:1.55;">Por segurança, ele poderá ser usado apenas uma vez.</p></td></tr></table>'+
 '<p style="margin:22px 0 0;color:#64777a;font-size:13px;line-height:1.65;">'+escape(copy.note)+'</p>'+
 '<p style="margin:14px 0 0;font-size:12px;line-height:1.5;color:#64777a;">Não conseguiu abrir o botão? <a href="'+href+'" style="color:#087e76;text-decoration:underline;font-weight:700;">Use o link de confirmação.</a></p></td></tr>'+
 '<tr><td style="padding:20px 34px;background:#f8fbfa;border-top:1px solid #e6efed;"><p style="margin:0;font-size:13px;font-weight:700;color:#164b47;">Vestibule</p><p style="margin:5px 0 12px;font-size:12px;line-height:1.5;color:#617776;">Pequenos passos. Grandes conquistas.</p><p style="margin:0;font-size:11px;color:#617776;"><a href="https://vestibule.com.br" style="color:#087e76;text-decoration:none;font-weight:700;">vestibule.com.br</a> &nbsp;&bull;&nbsp; <a href="https://vestibule.com.br/ajuda" style="color:#64777a;text-decoration:none;">Central de ajuda</a></p></td></tr>'+
 '</table><p style="margin:18px 0 0;color:#7a8f90;font-size:11px;line-height:16px;">Mensagem automática de segurança. Não responda a este e-mail.</p></td></tr></table></body></html>';
}
module.exports={credentialEmailHtml};
