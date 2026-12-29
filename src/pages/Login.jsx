import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Backdrop } from './Discover';
import './Login.css';

function Login() {
  const navigate = useNavigate();
  const from = useLocation().state?.from || '/discover';
  const [params] = useSearchParams();
  const resetting = params.get('reset') === '1'; // arrived from the password email

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setLoading(true);

    const { error } = resetting
      ? await supabase.auth.updateUser({ password })
      : await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);

    if (error) {
      setMessage(resetting
        ? 'That did not work. The link may have expired, so please ask for a new one.'
        : error.message);
      return;
    }
    navigate(from, { replace: true });
  };

  const forgot = async () => {
    if (!email) {
      setMessage('Type your email address first, then press "Forgot password?" again.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login?reset=1`,
    });
    setLoading(false);
    setMessage(error ? error.message : 'If that email has an account, a reset link is on its way.');
  };

  return (
    <main className="ar-register">
      <Backdrop />

      <nav className="ar-nav">
        <Link to="/" className="ar-logo">AURAE<span>.</span></Link>
        <Link to="/" className="ar-home">Back to home</Link>
      </nav>

      <section className="ar-register-card">
        <p className="ar-eyebrow">YOUR WORLD IS WAITING</p>
        <h1>Welcome back<br /><em>to your garden.</em></h1>
        <p className="ar-intro">{resetting ? 'Choose a new password.' : 'Sign in and pick up where you left off.'}</p>

        <form onSubmit={handleSubmit}>
          {!resetting && (
            <label>
              Email address
              <input type="email" autoComplete="email" placeholder="you@example.com" value={email}
                onChange={(e) => setEmail(e.target.value)} required />
            </label>
          )}
          <label>
            {resetting ? 'New password' : 'Password'}
            <input type="password" autoComplete={resetting ? 'new-password' : 'current-password'}
              placeholder={resetting ? 'At least 8 characters' : 'Your password'} value={password}
              minLength={resetting ? 8 : undefined} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          {!resetting && (
            <button type="button" className="al-forgot" onClick={forgot} disabled={loading}>
              Forgot password?
            </button>
          )}
          <button type="submit" disabled={loading}>
            {loading ? 'One moment...' : resetting ? 'Save new password' : 'Sign in'}
          </button>
        </form>

        {message && <p className="ar-message" role="status">{message}</p>}

        <p className="ar-login">
          New here? <Link to="/register" state={{ from }}>Create an account</Link>
        </p>
      </section>
    </main>
  );
}

export default Login;