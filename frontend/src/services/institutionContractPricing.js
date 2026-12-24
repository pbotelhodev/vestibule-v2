// The manual amount is the monthly price already negotiated, not an undiscounted
// public quote. Annual billing therefore multiplies it by 12, without double-discounting.
export function institutionContractPricing(monthlyCents,billingCycle,seatLimit=null){
  if(!Number.isSafeInteger(monthlyCents)||monthlyCents<0||monthlyCents>100000000||!["monthly","annual"].includes(billingCycle))return null;
  const months=billingCycle==="annual"?12:1;
  const seats=Number.isSafeInteger(seatLimit)&&seatLimit>=1&&seatLimit<=100000?seatLimit:null;
  return {months,monthlyCents,perStudentCents:monthlyCents*months,totalCents:seats===null?null:monthlyCents*months*seats,seats};
}
