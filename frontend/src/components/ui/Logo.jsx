import { useNavigate } from "react-router-dom";
import LogoImg from "../../assets/vestibule-logo.png";
import TealLogo from "../../assets/vestibule-logo-green.png";
const Logo = ({ variant }) => {
  const navigate = useNavigate();
  return (
    <div
      onClick={() => {
        navigate("/");
      }}
      className="flex cursor-pointer items-center gap-2"
    >
      <img src={variant === "teal" ? TealLogo : LogoImg} alt="Vestibule" className="h-15 w-auto" />

    </div>
  );
};

export default Logo;
