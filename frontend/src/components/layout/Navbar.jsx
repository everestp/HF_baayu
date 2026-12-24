import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, LogIn, LogOut, LayoutDashboard, Menu } from "lucide-react";
import {
  clearTokenSession,
  readTokenSession,
  TOKEN_SESSION_EVENT,
} from "../../lib/tokenization";

import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

import Logo from "./Logo";
import ThemeToggle from "../ui/ThemeToggle";
import { ROUTE_META } from "./navConfig";
import styles from "./Navbar.module.css";

// Top application bar. Session, profile and wallet logic is unchanged from
// the original navbar; only the presentation moved into the app shell.
export default function Navbar({ onOpenMenu }) {
  const [scrolled, setScrolled] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [session, setSession] = useState(null);

  const location = useLocation();
  const navigate = useNavigate();
  const profileRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setProfileOpen(false);
  }, [location]);

  useEffect(() => {
    const syncSession = () => setSession(readTokenSession());

    const onSessionChange = (event) => setSession(event.detail ?? null);

    const onPointerDown = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    };

    syncSession();

    window.addEventListener(TOKEN_SESSION_EVENT, onSessionChange);
    window.addEventListener("pointerdown", onPointerDown);

    return () => {
      window.removeEventListener(TOKEN_SESSION_EVENT, onSessionChange);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  const profileLabel = String(session?.ownerName || session?.ownerEmail || 'Profile').trim()
  const initials = profileLabel.slice(0, 1).toUpperCase()
  const meta = ROUTE_META[location.pathname]

  function handleLogout() {
    clearTokenSession();
    setProfileOpen(false);
    navigate("/login");
  }

  return (
    <header className={`${styles.bar} ${scrolled ? styles.scrolled : ""}`}>
      <div className={styles.left}>
        <button
          type="button"
          className={styles.menuBtn}
          onClick={onOpenMenu}
          aria-label="Open navigation"
        >
          <Menu size={20} />
        </button>

        <Logo className={styles.mobileLogo} />

        {meta && (
          <div className={styles.crumbs}>
            <span className={styles.crumbSection}>{meta.section}</span>
            <span className={styles.crumbSep}>/</span>
            <span className={styles.crumbTitle}>{meta.title}</span>
          </div>
        )}
      </div>

      <div className={styles.right}>
        <ThemeToggle />

        <div className={styles.walletSlot}>
          <WalletMultiButton />
        </div>

        {session ? (
          <div className={styles.profileWrap} ref={profileRef}>
            <button
              className={styles.profileBtn}
              onClick={() => setProfileOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              type="button"
            >
              <span className={styles.avatar} aria-hidden="true">{initials}</span>
              <span className={styles.profileName}>{profileLabel}</span>
              <ChevronDown size={14} className={`${styles.chevron} ${profileOpen ? styles.chevronOpen : ''}`} />
            </button>

            {profileOpen && (
              <div className={styles.dropdown} role="menu">
                <div className={styles.dropdownMeta}>
                  <span className={styles.dropdownName}>{profileLabel}</span>
                  <span className={styles.dropdownSub}>{session.ownerEmail}</span>
                </div>

                <button
                  className={styles.dropdownItem}
                  onClick={() => navigate("/tokenization")}
                  type="button"
                  role="menuitem"
                >
                  <LayoutDashboard size={15} />
                  Open dashboard
                </button>
                {/* <button className={styles.dropdownItem} onClick={() => navigate('/api-keys')} type="button" role="menuitem">
                  API keys
                </button> */}
                <button className={`${styles.dropdownItem} ${styles.dropdownDanger}`} onClick={handleLogout} type="button" role="menuitem">
                  <LogOut size={15} />
                  Logout
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            className={styles.ctaBtn}
            onClick={() => navigate("/login")}
            type="button"
          >
            <LogIn size={15} />
            <span>Login</span>
          </button>
        )}
      </div>
    </header>
  );
}
