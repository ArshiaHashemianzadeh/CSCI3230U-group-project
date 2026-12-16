import { Link, NavLink } from 'react-router-dom';
import InstallButton from './InstallButton';

export default function NavBar({ favouriteCount }) {
  return (
    <header>
      <nav aria-label="Primary">

        <Link to="/" className="logo">
          Muzic
        </Link>

        <ul className="nav-links">
           <li>
            <NavLink to="/" end className="nav-link">
              Songs
            </NavLink>
        </li>

          <li>
            <NavLink to="/favourites" className="nav-link">
              Favourites ({favouriteCount})
            </NavLink>
          </li>
        </ul>
        <InstallButton />
      </nav>
    </header>
  );
}