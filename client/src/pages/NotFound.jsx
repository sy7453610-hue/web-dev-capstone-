import { Link } from "react-router-dom";

const NotFound = () => (
  <section className="page-shell not-found-page">
    <div className="not-found-art" aria-hidden="true"><span>4</span><span className="lost-ticket">V</span><span>4</span></div>
    <span className="eyebrow">PAGE NOT FOUND</span>
    <h1>We couldn't find that page.</h1>
    <p>Check the address or return to the event listings.</p>
    <Link className="button" to="/">Go to homepage</Link>
  </section>
);

export default NotFound;
