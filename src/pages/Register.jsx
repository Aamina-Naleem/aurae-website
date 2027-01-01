import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Backdrop } from './Discover';
import './Register.css';

function Register() {
  const navigate = useNavigate();
  const from = useLocation().state?.from || '/discover';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [done, setDone] = useState(null); // set after a successful registration

  const handleRegister = async (e) => {
    e.preventDefault();
    setMessage('');

    if (password.length < 8) {
      setMessage('Your password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: name.trim() },
        emailRedirectTo: `${window.location.origin}${from}`,
      },
    });
    setLoading(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setDone({ needsEmail: !data.session });
  };

  const enter = (e) => {
    e.preventDefault();
    navigate(from, { replace: true });
  };

  return (
    <main className="ar-register">
      <Backdrop />

      <nav className="ar-nav">
        <Link to="/" className="ar-logo">AURAE<span>.</span></Link>
        <Link to="/" className="ar-home">Back to home</Link>
      </nav>

      {done ? (
        <section className="ar-register-card" role="status">
          <p className="ar-eyebrow">WELCOME TO AURAE</p>
          <h1>Thank you,<br /><em>{name.trim() || 'friend'}.</em></h1>
          <p className="ar-intro">
            We’re really glad you’re here. This is your space, so take it at your own pace.
          </p>

          {done.needsEmail ? (
            <>
              <p className="ar-message">
                One last step: we sent a confirmation link to {email.trim()}. Open it to step into your world.
                If you can’t find it, check your spam folder.
              </p>
              <p className="ar-login">
                Already confirmed? <Link to="/login" state={{ from }}>Sign in</Link>
              </p>
            </>
          ) : (
            <form onSubmit={enter}>
              <button type="submit">Step into your world</button>
            </form>
          )}
        </section>
      ) : (
        <section className="ar-register-card">
          <p className="ar-eyebrow">A SPACE OF YOUR OWN</p>
          <h1>A little world<br /><em>begins with you.</em></h1>
          <p className="ar-intro">Create your account and make a little space for yourself.</p>

          <form onSubmit={handleRegister}>
            <label>
              Your name
              <input type="text" autoComplete="name" placeholder="What should we call you?" value={name}
                onChange={(e) => setName(e.target.value)} maxLength={40} required />
            </label>
            <label>
              Email address
              <input type="email" autoComplete="email" placeholder="you@example.com" value={email}
                onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <label>
              Password
              <span className="ar-password">
                <input type={showPassword ? 'text' : 'password'} autoComplete="new-password"
                  placeholder="At least 8 characters" value={password}
                  onChange={(e) => setPassword(e.target.value)} minLength={8} required />
                <button type="button" className="ar-eye"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                    <circle cx="12" cy="12" r="3" />
                    {showPassword && <path d="M4 4l16 16" />}
                  </svg>
                </button>
              </span>
            </label>
            <button type="submit" disabled={loading}>
              {loading ? 'Creating your space...' : 'Create my account'}
            </button>
          </form>

          {message && <p className="ar-message" role="status">{message}</p>}

          <p className="ar-login">
            Already have an account? <Link to="/login" state={{ from }}>Sign in</Link>
          </p>
        </section>
      )}
    </main>
  );
}

export default Register;