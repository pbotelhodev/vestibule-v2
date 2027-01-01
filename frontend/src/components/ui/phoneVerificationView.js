// Unknown capability/read failures fail closed: no verification action and no invented ownership.
export function phoneVerificationView(status){
 const available=status?.available===true,verified=status?.verified===true;
 return {available,verified,label:verified?"Verificado":status?.verified===false?"Não verificado":""};
}
