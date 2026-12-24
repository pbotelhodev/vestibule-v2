/** Decorative editorial line work shared across the Vestibule brand surfaces. */
export default function BrandMotionLines({ dark = false, className = "" }) {
  const stroke = dark ? "#A3F4E8" : "#087E76";
  return (
    <div aria-hidden="true" className={"pointer-events-none absolute inset-0 overflow-hidden " + className}>
      <div className={"absolute -right-[28%] -top-[55%] h-[155%] w-[85%] rotate-[-24deg] rounded-[44%] border " + (dark ? "border-white/10 bg-[#115853]/55" : "border-teal-100/80 bg-teal-50/60")} />
      <svg viewBox="0 0 640 420" fill="none" className={"absolute -bottom-[6%] right-0 h-full w-full "+(dark?"opacity-65":"opacity-[.13]")} preserveAspectRatio="xMidYMid slice">
        <path d="M-110 445C80 373 105 130 298 111s197 107 406 18" stroke={stroke} opacity=".32"/>
        <path d="M-110 474C90 399 130 157 313 142s202 96 391 12" stroke={stroke} opacity=".43"/>
        <path d="M-110 503C106 425 147 186 325 173s198 79 379 6" stroke={stroke} strokeWidth="1.5" opacity=".72"/>
        <path d="M-110 532C130 453 180 217 344 204s192 63 360 1" stroke={stroke} opacity=".35"/>
        <path d="M-110 561C145 489 197 243 357 234s187 51 347 -3" stroke={stroke} opacity=".28"/>
        <circle cx="325" cy="173" r="4.5" fill={stroke}/><circle cx="325" cy="173" r="11" stroke={stroke} opacity=".35"/>
      </svg>
    </div>
  );
}
