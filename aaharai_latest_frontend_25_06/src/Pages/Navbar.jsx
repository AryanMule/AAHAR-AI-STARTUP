import React, { useState, useEffect } from "react";
import "./Navbar.css";

export default function Navbar({ user, openProfileModal, handleLogout }) {
  const [activeSection, setActiveSection] = useState("hero");
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Scroll active section tracking
  useEffect(() => {
    const handleScroll = () => {
      // 1. Scrolled state check
      if (window.scrollY > 50) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }

      // 2. Active section tracking
      const scrollPos = window.scrollY + 150; // offset to detect scroll past sections
      const sections = ["hero", "scanner", "how-it-works", "facts", "team"];
      
      for (const sectionId of sections) {
        const el = document.getElementById(sectionId);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPos >= top && scrollPos < top + height) {
            setActiveSection(sectionId);
            break;
          }
        }
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll(); // run once on mount
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const getInitials = (name) => {
    if (!name) return "U";
    const parts = name.trim().split(/\s+/);
    if (parts.length > 1) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0][0].toUpperCase();
  };

  const navLinks = [
    { id: "hero", label: "Home" },
    { id: "scanner", label: "Scanner" },
    { id: "how-it-works", label: "How It Works" },
    { id: "facts", label: "Learn" },
    { id: "team", label: "Team" }
  ];

  const handleLinkClick = (id) => {
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <nav className={`sg-nav ${scrolled ? "scrolled" : ""}`} id="sg-nav" style={{ display: "block" }}>
      <div className="sg-nav-inner">
        <a 
          className="sg-nav-brand" 
          href="#hero" 
          onClick={(e) => { 
            e.preventDefault(); 
            handleLinkClick("hero"); 
          }}
        >
          AAHAR-<span>AI</span>
        </a>

        {/* Desktop Links */}
        <div className="sg-nav-links">
          {navLinks.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(link.id);
              }}
              className={`sg-nav-link ${activeSection === link.id ? "active-link" : ""}`}
            >
              {link.label}
            </a>
          ))}
        </div>

        {/* Desktop Right Side */}
        <div className="sg-nav-right">
          <div className="sg-nav-avatar-wrapper" onClick={openProfileModal}>
            <div className="sg-nav-avatar-circle">
              {getInitials(user?.name)}
            </div>
            <span className="sg-nav-user" id="nav-user">
              {user?.name || "Guest"}
            </span>
          </div>

          {/* <button
            type="button"
            className="sg-nav-profile-btn"
            onClick={openProfileModal}
            title="Profile Settings"
          >
            ⚙️
          </button> */}

          <button
            type="button"
            className="sg-nav-logout"
            onClick={handleLogout}
          >
            Logout
          </button>
        </div>

        {/* Mobile Hamburger Button */}
        <button
          type="button"
          className={`sg-nav-hamburger ${menuOpen ? "menu-open" : ""}`}
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle Menu"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
      </div>

      {/* Mobile Drawer Menu */}
      <div className={`sg-nav-mobile-menu ${menuOpen ? "open" : ""}`}>
        {navLinks.map((link) => (
          <a
            key={link.id}
            href={`#${link.id}`}
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick(link.id);
            }}
            className={`sg-nav-mobile-link ${activeSection === link.id ? "active-link" : ""}`}
          >
            {link.label}
          </a>
        ))}
        
        <div className="sg-nav-mobile-actions">
          <div 
            className="sg-nav-mobile-user-row" 
            onClick={() => { 
              setMenuOpen(false); 
              openProfileModal(); 
            }}
          >
            <div className="sg-nav-avatar-circle">
              {getInitials(user?.name)}
            </div>
            <span>{user?.name || "Guest"}</span>
          </div>
          
          <button
            type="button"
            className="sg-nav-mobile-logout"
            onClick={() => {
              setMenuOpen(false);
              handleLogout();
            }}
          >
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}
