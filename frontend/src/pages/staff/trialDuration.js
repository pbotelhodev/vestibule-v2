export const emptyTrialChoice={choice:"none",custom:""};
export function trialDurationDays(value){
 if(value?.choice==="none")return 0;
 if(value?.choice==="custom"&&!/^\d+$/.test(value.custom))return NaN;
 const days=value?.choice==="custom"?Number(value.custom):Number(value?.choice);
 return value?.choice&&Number.isInteger(days)&&days>=1&&days<=365?days:NaN;
}
