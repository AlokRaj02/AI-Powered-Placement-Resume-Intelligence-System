import React, { useContext, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen, Briefcase, Clock, LogOut, Menu, Monitor, Moon, ScanSearch, ShieldCheck,
  Sliders, Sun, User,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { AuthContext } from '../context/AuthContext';
import AuthModal from './auth/AuthModal';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { LogoMark } from './ui/brand';
import { Dialog, DialogTitle, SheetContent } from './ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { cn, initials } from '@/lib/utils';

const NAV_LINKS = [
  { to: '/', label: 'Analyze', icon: ScanSearch, end: true },
  { to: '/placement', label: 'Placement', icon: Briefcase, end: true },
  { to: '/history', label: 'History', icon: Clock },
  { to: '/docs', label: 'Insights', icon: BookOpen },
  { to: '/optimizer', label: 'Optimizer', icon: Sliders },
];

const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

function ThemeMenu() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="muted" size="icon-sm" aria-label="Change theme">
          {resolvedTheme === 'dark' ? <Moon /> : <Sun />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-40">
        <DropdownMenuLabel>Appearance</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
          {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon /> {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const Navbar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useContext(AuthContext);

  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [authRole, setAuthRole] = useState('user');
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = user?.role === 'admin';
  const showAuthorityLink = !user || isAdmin;
  const authorityActive =
    location.pathname.startsWith('/placement/admin') || location.pathname === '/admin';

  const openAuth = (mode, role = 'user') => {
    setAuthMode(mode);
    setAuthRole(role);
    setMobileOpen(false);
    setIsAuthOpen(true);
  };

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    if (location.pathname.startsWith('/admin') || location.pathname.startsWith('/placement')) {
      navigate('/');
    }
  };

  const desktopLink = ({ isActive }) =>
    cn(
      'rounded-md px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/35',
      isActive ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground'
    );

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/75 backdrop-blur-xl supports-[backdrop-filter]:bg-background/65">
        <nav className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/35"
          >
            <LogoMark />
            <span className="text-[15px] font-semibold tracking-tight">Resume AI</span>
          </Link>

          <div className="ml-4 hidden items-center gap-0.5 lg:flex">
            {NAV_LINKS.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end} className={desktopLink}>
                {label}
              </NavLink>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-1.5">
            {showAuthorityLink && (
              <Button
                asChild
                variant={authorityActive ? 'secondary' : 'muted'}
                size="sm"
                className="hidden md:inline-flex"
              >
                <Link to="/placement/admin" title="Placement cell teacher & authority portal">
                  <ShieldCheck /> Authority portal
                </Link>
              </Button>
            )}

            <ThemeMenu />

            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className="ml-1 hidden size-8 cursor-pointer items-center justify-center rounded-full bg-linear-to-br from-brand/80 to-brand text-xs font-semibold text-white ring-2 ring-background outline-none transition-shadow hover:ring-border focus-visible:ring-ring/50 sm:inline-flex"
                    aria-label="Account menu"
                  >
                    {initials(user.username || user.email)}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-60">
                  <div className="px-2 py-2">
                    <div className="truncate text-sm font-medium">{user.username || 'Signed in'}</div>
                    <div className="truncate text-xs text-muted-foreground">{user.email}</div>
                    <Badge variant={isAdmin ? 'brand' : 'success'} size="sm" className="mt-2">
                      {isAdmin ? <ShieldCheck /> : <User />}
                      {isAdmin ? 'Placement authority' : 'Student'}
                    </Badge>
                  </div>
                  <DropdownMenuSeparator />
                  {isAdmin ? (
                    <DropdownMenuItem onSelect={() => navigate('/placement/admin')}>
                      <ShieldCheck /> Authority console
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem onSelect={() => navigate('/placement')}>
                      <Briefcase /> My placement hub
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onSelect={() => navigate('/history')}>
                    <Clock /> Analysis history
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={handleLogout}>
                    <LogOut /> Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="hidden items-center gap-1.5 sm:flex">
                <Button variant="ghost" size="sm" onClick={() => openAuth('login')}>
                  Sign in
                </Button>
                <Button size="sm" onClick={() => openAuth('register')}>
                  Get started
                </Button>
              </div>
            )}

            <Button
              variant="muted"
              size="icon-sm"
              className="lg:hidden"
              aria-label="Open menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu />
            </Button>
          </div>
        </nav>
      </header>

      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent aria-describedby={undefined}>
          <div className="flex h-14 items-center gap-2.5 border-b px-4">
            <LogoMark className="size-6" />
            <DialogTitle className="text-[15px]">Resume AI</DialogTitle>
          </div>
          <div className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
            {NAV_LINKS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
                  )
                }
              >
                <Icon className="size-4" /> {label}
              </NavLink>
            ))}
            {showAuthorityLink && (
              <NavLink
                to="/placement/admin"
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  authorityActive ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
                )}
              >
                <ShieldCheck className="size-4" /> Authority portal
              </NavLink>
            )}
          </div>
          <div className="border-t p-3">
            {user ? (
              <div className="flex items-center gap-3 rounded-lg p-2">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-brand/80 to-brand text-xs font-semibold text-white">
                  {initials(user.username || user.email)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{user.username || user.email}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {isAdmin ? 'Placement authority' : 'Student'}
                  </div>
                </div>
                <Button variant="muted" size="icon-sm" onClick={handleLogout} aria-label="Sign out">
                  <LogOut />
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => openAuth('login')}>Sign in</Button>
                <Button onClick={() => openAuth('register')}>Get started</Button>
              </div>
            )}
          </div>
        </SheetContent>
      </Dialog>

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        initialMode={authMode}
        initialRole={authRole}
      />
    </>
  );
};

export default Navbar;
