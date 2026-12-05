import { Link } from "react-router-dom";
import brand from "../config/brand.json";

const Logo = ({ className = "", onClick }) => (
  <Link
    className={`brand brand-logo${className ? ` ${className}` : ""}`}
    to="/"
    onClick={onClick}
    aria-label={`${brand.BRAND_NAME} home`}
  >
    <span className="brand-logo-word"><span className="brand-logo-accent">{brand.BRAND_NAME.slice(0, 2)}</span>{brand.BRAND_NAME.slice(2)}</span>
    <svg className="brand-logo-wave" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 10v4m4-8v12m4-15v18m4-14v10m4-7v4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  </Link>
);

export default Logo;
