import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bot, LayoutDashboard, FileText, BarChart2, LogIn, LogOut, Menu, X, Mail } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuth();

  const navLinks = [
    { name: 'Home',          path: '/',              icon: Bot },
    { name: 'Dashboard',     path: '/dashboard',     icon: LayoutDashboard, protected: true },
    { name: 'Builder',       path: '/builder',       icon: FileText,        protected: true },
    { name: 'ATS Scan',      path: '/ats',           icon: BarChart2,       protected: true },
    { name: 'Cover Letter',  path: '/cover-letter',  icon: Mail,            protected: true },
  ].filter(link => !link.protected || isAuthenticated);

  const handleLogout = () => {
    logout();
    navigate('/login');
    setIsOpen(false);
  };

  return (
    <nav className="glass sticky top-0 z-50 py-3.5 px-6 md:px-12 flex justify-between items-center">
      {/* Logo */}
      <Link to="/" className="flex items-center gap-2.5 group shrink-0">
        <div className="bg-primary/20 p-2 rounded-xl group-hover:bg-primary/40 transition-colors">
          <Bot className="text-primary w-5 h-5" />
        </div>
        <span className="text-lg font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
          AI Resume Builder
        </span>
      </Link>

      {/* Desktop Nav */}
      <div className="hidden md:flex items-center gap-8">
        <div className="flex gap-5">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = location.pathname === link.path;
            return (
              <Link
                key={link.name}
                to={link.path}
                className={`flex items-center gap-1.5 text-sm font-medium transition-all hover:-translate-y-0.5 ${
                  isActive ? 'text-primary' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Icon className="w-4 h-4" />
                {link.name}
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <span className="text-sm text-text-secondary hidden lg:block">
                Hi, <span className="text-text-primary font-medium">{user?.name?.split(' ')[0]}</span>
              </span>
              <button
                id="navbar-logout-btn"
                onClick={handleLogout}
                className="btn glass border-bg-tertiary text-sm flex items-center gap-2 hover:bg-red-500/10 hover:border-red-500/30 hover:text-red-400 transition-all"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm font-medium text-text-secondary hover:text-text-primary transition-colors">
                Sign In
              </Link>
              <Link to="/login" className="btn btn-primary flex items-center gap-2">
                <LogIn className="w-4 h-4" /> Get Started
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile Toggle */}
      <button
        className="md:hidden text-text-secondary hover:text-text-primary transition-colors"
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </button>

      {/* Mobile Dropdown */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 glass mt-1 p-4 flex flex-col gap-2 md:hidden slide-up border-t border-white/5">
          {navLinks.map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.name}
                to={link.path}
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-bg-tertiary transition-colors text-text-secondary hover:text-primary"
              >
                <Icon className="w-5 h-5" />
                {link.name}
              </Link>
            );
          })}
          <hr className="border-bg-tertiary my-1" />
          {isAuthenticated ? (
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 p-3 rounded-xl text-text-secondary hover:text-red-400 hover:bg-red-500/10 transition-colors"
            >
              <LogOut className="w-5 h-5" /> Sign Out
            </button>
          ) : (
            <Link
              to="/login"
              onClick={() => setIsOpen(false)}
              className="btn btn-primary text-center justify-center"
            >
              <LogIn className="w-4 h-4" /> Get Started
            </Link>
          )}
        </div>
      )}
    </nav>
  );
};

export default Navbar;
