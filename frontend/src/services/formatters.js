/** Visual masks. Digits are the value stored by the API. */
export const digitsOnly = value => String(value ?? "").replace(/\D/g, "");

export const formatCnpj = value => {
  const digits = digitsOnly(value).slice(0, 14);
  return [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 8)]
    .filter(Boolean).join(".")
    + (digits.length > 8 ? "/" + digits.slice(8, 12) : "")
    + (digits.length > 12 ? "-" + digits.slice(12, 14) : "");
};

function formatLocalPhone(digits) {
  if (!digits) return "";
  if (digits.length <= 2) return "(" + digits;
  const prefix = "(" + digits.slice(0, 2) + ") ";
  const number = digits.slice(2);
  const split = number.length === 9 ? 5 : 4;
  return prefix + number.slice(0, split) + (number.length > split ? "-" + number.slice(split) : "");
}

export const formatPhone = value => {
  const source = String(value ?? "").trim();
  const digits = digitsOnly(source);
  // A local DDD 55 must never be interpreted as a country code.
  const explicitBrazil = source.startsWith("+") && (digits === "" || digits === "5" || digits.startsWith("55"));
  const completeBrazil = digits.startsWith("55") && [12, 13].includes(digits.length);
  if (explicitBrazil || completeBrazil) {
    if (digits.length < 2) return "+" + digits;
    const local = formatLocalPhone(digits.slice(2, 13));
    return "+55" + (local ? " " + local : "");
  }
  // Preserve pre-existing international numbers without rewriting them as Brazilian ones.
  if (digits.length > 11 || source.startsWith("+")) return (source.startsWith("+") ? "+" : "") + digits.slice(0, 15);
  return formatLocalPhone(digits);
};
