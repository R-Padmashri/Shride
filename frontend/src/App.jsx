import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import LoginForm from "./components/LoginForm";
import RegisterForm from "./components/RegisterForm";
import ProtectedRoute from "./components/ProtectedRoute";
import Dashboard from "./components/Dashboard";
import ProfilePage from './pages/ProfilePage';
import RidesPage from './pages/RidesPage';
import ChatPage from './pages/ChatPage';

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="min-h-screen bg-pastelgray">
          <Navigation />
          <div className="flex flex-col md:flex-row min-h-screen bg-gray-50">
            <SidebarNavigation />
            <main className="flex-1 p-6">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/login" element={<LoginForm />} />
                <Route path="/register" element={<RegisterForm />} />
                <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
                <Route path="/rides" element={<RidesPage />} />
                <Route path="/chat" element={<ProtectedRoute><ChatPage /></ProtectedRoute>} />
              </Routes>
            </main>
          </div>
        </div>
      </Router>
    </AuthProvider>
  );
}

function Navigation() {
  const { logout, isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <nav className="bg-pastelblue text-pasteltext p-4">
      <div className="container mx-auto flex justify-center items-center relative">
        <Link to="/" className="text-2xl font-bold hover:text-pastelnavy transition-colors absolute left-0">
          Shride
        </Link>
        <div className="absolute right-0">
          {isAuthenticated ? (
            <button
              onClick={handleLogout}
              className="hover:text-pastelnavy transition-colors ml-2"
            >
              Logout
            </button>
          ) : (
            <>
              <Link to="/login" className="hover:text-pastelnavy transition-colors">
                Login
              </Link>
              <Link to="/register" className="hover:text-pastelnavy transition-colors">
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

function SidebarNavigation() {
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) {
    return null;
  }
  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/profile', label: 'Profile' },
    { to: '/rides', label: 'Ride Details' },
    { to: '/chat', label: 'Chat' },
  ];

  const [unreadTotal, setUnreadTotal] = useState(0);

  useEffect(() => {
    let intervalId;
    const LAST_SEEN_KEY = 'tripChatLastSeen:v1';
    const readLastSeenMap = () => {
      try {
        return JSON.parse(localStorage.getItem(LAST_SEEN_KEY) || '{}');
      } catch {
        return {};
      }
    };

    const poll = async () => {
      try {
        const res = await axios.get('http://localhost:5000/api/trips/my');
        const trips = res.data || [];
        const lastSeenMap = readLastSeenMap();
        const counts = await Promise.all(
          trips.map(async (t) => {
            const since = lastSeenMap[t._id];
            const params = since ? { since, limit: 200 } : { limit: 200 };
            const msgsRes = await axios.get(`http://localhost:5000/api/trips/${t._id}/messages`, { params });
            const msgs = msgsRes.data || [];
            return msgs.filter(m => m.sender?._id !== user?._id).length;
          })
        );
        setUnreadTotal(counts.reduce((sum, c) => sum + c, 0));
      } catch {
        // ignore
      }
    };

    poll();
    intervalId = setInterval(poll, 6000);
    return () => clearInterval(intervalId);
  }, [user?._id]);

  return (
    <aside className="w-full md:w-64 bg-white border-r flex-shrink-0 p-6 space-y-6 flex flex-col items-start min-h-screen">
      <nav className="flex flex-col space-y-4 items-start">
        {navLinks.map(link => (
          <Link
            key={link.to}
            to={link.to}
            className={
              (location.pathname === link.to ? 'text-pastelnavy font-bold underline' : 'hover:text-pastelnavy') +
              ' transition-colors px-2 py-1 rounded text-lg'
            }
          >
            <span className="flex items-center gap-2">
              {link.label}
              {link.to === '/chat' && (
                <>
                  {unreadTotal > 0 && (
                    <span
                      className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block"
                      aria-label="Unread chat messages"
                    />
                  )}
                </>
              )}
            </span>
          </Link>
        ))}
      </nav>
    </aside>
  );
}

function HomePage() {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="flex flex-col items-center justify-center min-h-screen w-full">
      <div className="max-w-xl w-full mx-auto flex flex-col items-center justify-center">
        <h2 className="text-4xl font-bold text-pasteltext mb-4 text-center">
          Welcome to Shride{user?.name ? `, ${user.name}` : ''}! <span role="img" aria-label="smile">🙂</span>
        </h2>
        <div className="space-x-4 mb-8">
          <button
            className="bg-pastelgreen text-pasteltext px-6 py-2 rounded-lg hover:bg-pastelyellow transition-colors shadow"
            onClick={() => {
              if (isAuthenticated) {
                navigate('/rides');
              } else {
                navigate('/login');
              }
            }}
          >
            Get Started
          </button>
        </div>
        {!isAuthenticated && (
          <div className="mt-8">
            <p className="text-pastelnavy mb-4 text-center">
              Join Shride to start sharing rides with your college community
            </p>
            <div className="flex justify-center">
              <Link
                to="/register"
                className="bg-pastelblue text-pasteltext px-6 py-2 rounded-lg hover:bg-pastellavender transition-colors shadow inline-block"
              >
                Sign up
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
