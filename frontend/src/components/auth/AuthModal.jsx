import React, { useState, useContext, useEffect } from 'react';
import {
  Mail, Lock, Key, User as UserIcon, Phone, Calendar, ShieldCheck, GraduationCap,
  Briefcase, Building, ArrowRight,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../../context/AuthContext';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '../ui/tabs';
import { Input, Field } from '../ui/input';
import { Button } from '../ui/button';
import { Alert, Spinner } from '../ui/feedback';
import { LogoMark } from '../ui/brand';

const COPY = {
  login: {
    user: {
      title: 'Welcome back',
      description: 'Sign in to analyze resumes and apply to campus drives.',
      cta: 'Sign in',
    },
    admin: {
      title: 'Placement authority sign in',
      description: 'Restricted access for placement cell teachers and authorities.',
      cta: 'Sign in as authority',
    },
  },
  register: {
    title: 'Create your student account',
    description: 'Teacher and authority accounts are provisioned by the placement cell.',
    cta: 'Create account',
  },
  forgot: {
    title: 'Reset your password',
    description: "Enter your account email and we'll send a one-time code.",
    cta: 'Send reset code',
  },
  reset: {
    title: 'Enter verification code',
    description: 'Use the 6-digit code from your inbox to choose a new password.',
    cta: 'Update password',
  },
};

const AuthModal = ({ isOpen, onClose, initialMode = 'login', initialRole = 'user' }) => {
  const navigate = useNavigate();
  const { login } = useContext(AuthContext);
  const [mode, setMode] = useState(initialMode); // login | register | forgot | reset
  const [roleChoice, setRoleChoice] = useState(initialRole); // 'user' | 'admin'

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setRoleChoice(initialRole);
    }
  }, [isOpen, initialMode, initialRole]);

  const [username, setUsername] = useState('');
  const [dob, setDob] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [designation, setDesignation] = useState('Placement Officer');
  const [department, setDepartment] = useState('Training & Placement Cell');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setMsg('');
  };

  const handleRoleSwitch = (targetRole) => {
    setRoleChoice(targetRole);
    setError('');
    setMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setMsg(''); setLoading(true);
    try {
      if (mode === 'login') {
        const res = await axios.post('/api/auth/login', {
          email,
          password,
          loginAsRole: roleChoice,
        });
        login(res.data.token, res.data.email, res.data.role, res.data.username, res.data.id);
        onClose();
        if (res.data.role === 'admin') {
          navigate('/placement/admin');
        }
      } else if (mode === 'register') {
        // Public registration is strictly for Students / Candidates only
        const res = await axios.post('/api/auth/register', {
          username,
          email,
          dob,
          password,
          phone_number: phone,
          role: 'user',
        });
        login(res.data.token, res.data.email, res.data.role, res.data.username, res.data.id);
        onClose();
      } else if (mode === 'forgot') {
        const res = await axios.post('/api/auth/forgot-password', { email });
        setMsg(res.data.message);
        if (res.data.demoOtp) {
          setOtp(res.data.demoOtp);
        }
        setMode('reset');
      } else if (mode === 'reset') {
        const res = await axios.post('/api/auth/reset-password', { email, otp, newPassword });
        setMsg(res.data.message);
        setTimeout(() => setMode('login'), 2000);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const isAdmin = roleChoice === 'admin';
  const copy = mode === 'login' ? COPY.login[isAdmin ? 'admin' : 'user'] : COPY[mode];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-[420px] gap-6 p-6 sm:p-8">
        <DialogHeader className="items-center pr-0 text-center">
          <LogoMark className="mb-2 size-9" />
          <DialogTitle className="text-xl">{copy.title}</DialogTitle>
          <DialogDescription className="text-pretty">{copy.description}</DialogDescription>
        </DialogHeader>

        {mode === 'login' && (
          <Tabs value={roleChoice} onValueChange={handleRoleSwitch}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="user">
                <GraduationCap /> Student
              </TabsTrigger>
              <TabsTrigger value="admin">
                <ShieldCheck /> Authority
              </TabsTrigger>
            </TabsList>
          </Tabs>
        )}

        {error && <Alert variant="destructive">{error}</Alert>}
        {msg && <Alert variant="success">{msg}</Alert>}

        <form onSubmit={handleSubmit} className="grid gap-4">
          {mode === 'register' && (
            <>
              <Field label="Full name" htmlFor="auth-name">
                <Input
                  id="auth-name"
                  icon={UserIcon}
                  placeholder={isAdmin ? 'Officer full name' : 'Your full name'}
                  required
                  autoComplete="name"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </Field>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Date of birth" htmlFor="auth-dob">
                  <Input
                    id="auth-dob"
                    type="date"
                    icon={Calendar}
                    required
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                  />
                </Field>
                <Field label="Phone" htmlFor="auth-phone">
                  <Input
                    id="auth-phone"
                    type="tel"
                    icon={Phone}
                    placeholder="+91 98765 43210"
                    required
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </Field>
              </div>
              {isAdmin && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Designation" htmlFor="auth-designation">
                    <Input
                      id="auth-designation"
                      icon={Briefcase}
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                    />
                  </Field>
                  <Field label="Department" htmlFor="auth-department">
                    <Input
                      id="auth-department"
                      icon={Building}
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                    />
                  </Field>
                </div>
              )}
            </>
          )}

          <Field label={isAdmin && mode === 'login' ? 'Authority email' : 'Email'} htmlFor="auth-email">
            <Input
              id="auth-email"
              icon={Mail}
              placeholder={isAdmin ? 'name@university.edu' : 'you@example.com'}
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={mode === 'reset'}
            />
          </Field>

          {(mode === 'login' || mode === 'register') && (
            <Field
              label="Password"
              htmlFor="auth-password"
              action={
                mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="cursor-pointer text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  >
                    Forgot password?
                  </button>
                )
              }
            >
              <Input
                id="auth-password"
                type="password"
                icon={Lock}
                placeholder="••••••••"
                required
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
          )}

          {mode === 'reset' && (
            <>
              <Field label="Verification code" htmlFor="auth-otp">
                <Input
                  id="auth-otp"
                  icon={Key}
                  inputMode="numeric"
                  placeholder="6-digit code"
                  required
                  autoComplete="one-time-code"
                  className="font-mono tracking-widest"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                />
              </Field>
              <Field label="New password" htmlFor="auth-newpass">
                <Input
                  id="auth-newpass"
                  type="password"
                  icon={Lock}
                  placeholder="Choose a new password"
                  required
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </Field>
            </>
          )}

          <Button
            type="submit"
            size="lg"
            variant={isAdmin && mode === 'login' ? 'brand' : 'default'}
            disabled={loading}
            className="mt-1 w-full"
          >
            {loading ? <Spinner /> : null}
            {loading ? 'Please wait…' : copy.cta}
            {!loading && <ArrowRight />}
          </Button>
        </form>

        <div className="text-center text-sm text-muted-foreground">
          {mode === 'login' && (
            isAdmin ? (
              <>
                New administrator?{' '}
                <button type="button" onClick={() => switchMode('register')} className="cursor-pointer font-medium text-foreground underline-offset-4 hover:underline">
                  Register an account
                </button>
              </>
            ) : (
              <>
                Don&apos;t have an account?{' '}
                <button type="button" onClick={() => switchMode('register')} className="cursor-pointer font-medium text-foreground underline-offset-4 hover:underline">
                  Create one
                </button>
              </>
            )
          )}
          {mode === 'register' && (
            <>
              Already have an account?{' '}
              <button type="button" onClick={() => switchMode('login')} className="cursor-pointer font-medium text-foreground underline-offset-4 hover:underline">
                Sign in
              </button>
            </>
          )}
          {(mode === 'forgot' || mode === 'reset') && (
            <button type="button" onClick={() => switchMode('login')} className="cursor-pointer font-medium text-foreground underline-offset-4 hover:underline">
              Back to sign in
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AuthModal;
