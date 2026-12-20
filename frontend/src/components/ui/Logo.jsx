import { useNavigate } from "react-router-dom";
import LogoImg from "../../assets/vestibule-logo.png";
const Logo = () => {
  const navigate = useNavigate();
  return (
    <div
      onClick={() => {
        navigate("/");
      }}
      className="flex cursor-pointer items-center gap-2"
    >
      <img src={LogoImg} alt="Vestibule" className="h-15 w-auto" />

    </div>
  );
};

export default Logo;
