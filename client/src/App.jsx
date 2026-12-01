import {
  lazy,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  Suspense,
  useState,
} from "react";
import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import axios from "axios";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  BrainCircuit,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronRight,
  Coins,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Newspaper,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import "bootstrap/dist/css/bootstrap.min.css";
import "./App.css";

const TradingTerminal = lazy(() => import("./components/TradingTerminal"));

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  withCredentials: true,
});

const featureCards = [
  {
    title: "AI Financial Tutor",
    icon: BrainCircuit,
    description:
      "Learn core investing concepts in plain language with guided explanations.",
    action: "Ask a question",
  },
  {
    title: "Beginner Investment Lessons",
    icon: BookOpen,
    description:
      "Move through short structured lessons that build practical finance knowledge.",
    action: "Explore lessons",
  },
  {
    title: "Virtual Trading Simulator",
    icon: TrendingUp,
    description:
      "Practice buying and selling with virtual cash in a risk-free environment.",
    action: "Try simulator",
  },
  {
    title: "AI Market News Explanations",
    icon: Newspaper,
    description:
      "Turn headlines into plain-English explanations of what matters for investors.",
    action: "Read market news",
  },
  {
    title: "Investment Knowledge Quizzes",
    icon: Target,
    description:
      "Test understanding and reinforce concepts with brief knowledge checks.",
    action: "Take a quiz",
  },
  {
    title: "Personal Finance Education",
    icon: Wallet,
    description:
      "Build better budgeting, saving, and planning habits with practical guidance.",
    action: "Learn money skills",
  },
];

const benefitItems = [
  "Beginner-friendly learning",
  "AI-powered assistance",
  "Risk-free trading practice",
  "Progress tracking",
  "Financial literacy development",
];

const faqItems = [
  {
    question: "Is InvestSmart AI financial advice?",
    answer:
      "No. The platform is designed for education and practice, not personalized investment advice.",
  },
  {
    question: "Do I need to invest real money?",
    answer:
      "No. The simulator uses virtual money and is clearly labeled as educational practice.",
  },
  {
    question: "Can I track my progress?",
    answer:
      "Yes. Lessons, quiz results, and personal learning streaks are tracked in your dashboard.",
  },
  {
    question: "How do I create an account?",
    answer:
      "Use the sign-up flow to register, confirm your details, and start learning immediately.",
  },
];

const AuthContext = createContext(null);

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRouter />
      </BrowserRouter>
    </AuthProvider>
  );
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let active = true;
    try {
      localStorage.removeItem("investsmart-token");
      localStorage.removeItem("investsmart-user");
    } catch (error) {
      console.error("Could not clear the legacy browser auth data.", error);
    }

    api
      .get("/auth/me")
      .then(({ data }) => {
        if (active) setUser(data.user);
      })
      .catch((error) => {
        if (error.response?.status !== 401) {
          console.error("Could not restore the authenticated session.", error);
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (payload) => {
    const response = await api.post("/auth/login", payload);
    setUser(response.data.user);
    return response.data;
  }, []);

  const register = useCallback(async (payload) => {
    const response = await api.post("/auth/register", payload);
    setUser(response.data.user);
    return response.data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch (error) {
      console.error("Could not clear the server session.", error);
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, authLoading, login, register, logout }),
    [user, authLoading, login, register, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function useAuth() {
  return useContext(AuthContext);
}

function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/ai-tutor"
        element={
          <ProtectedRoute>
            <TutorPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/lessons"
        element={
          <ProtectedRoute>
            <LessonsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/simulator"
        element={
          <ProtectedRoute>
            <Suspense fallback={<DashboardSkeleton />}>
              <SimulatorPage />
            </Suspense>
          </ProtectedRoute>
        }
      />
      <Route
        path="/news"
        element={
          <ProtectedRoute>
            <NewsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/quizzes"
        element={
          <ProtectedRoute>
            <QuizzesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/finance"
        element={
          <ProtectedRoute>
            <FinancePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function ProtectedRoute({ children }) {
  const { user, authLoading } = useAuth();
  if (authLoading) return <DashboardSkeleton />;
  return user ? children : <Navigate to="/login" replace />;
}

function BrandLogo({
  compact = false,
  className = "",
  linkTo = null,
  onClick,
}) {
  const logo = (
    <div className="brand-logo">
      <img src="/investsmart-ai-logo.svg" alt="InvestSmart AI logo" />
      {!compact && <span>InvestSmart AI</span>}
    </div>
  );

  if (!linkTo) {
    return <div className={className}>{logo}</div>;
  }

  return (
    <Link
      className={className}
      to={linkTo}
      aria-label="Go to home page"
      onClick={onClick}
    >
      {logo}
    </Link>
  );
}

function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, authLoading } = useAuth();
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="landing-shell">
      <header className="landing-header">
        <nav className="navbar navbar-expand-lg">
          <div className="container">
            <a
              className="navbar-brand"
              href="#top"
              aria-label="Go to home page"
              onClick={closeMenu}
            >
              <BrandLogo compact />
            </a>
            <button
              className="navbar-toggler"
              type="button"
              aria-label={
                menuOpen ? "Close navigation menu" : "Open navigation menu"
              }
              data-bs-toggle="collapse"
              data-bs-target="#mainNav"
              aria-controls="mainNav"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((value) => !value)}
            >
              <span className="navbar-toggler-icon" />
            </button>
            <div
              className={`collapse navbar-collapse ${menuOpen ? "show" : ""}`}
              id="mainNav"
            >
              <ul className="navbar-nav ms-auto align-items-lg-center gap-lg-2">
                {["Home", "About", "Learning Hub", "FAQs"].map((item) => (
                  <li className="nav-item" key={item}>
                    <a
                      className="nav-link"
                      href={
                        item === "Home"
                          ? "#top"
                          : item === "About"
                            ? "#about"
                            : item === "Learning Hub"
                              ? "#features"
                              : "#faq"
                      }
                      onClick={closeMenu}
                    >
                      {item}
                    </a>
                  </li>
                ))}
                {!authLoading &&
                  (user ? (
                    <li className="nav-item">
                      <Link
                        className="btn btn-primary nav-cta"
                        to="/dashboard"
                        onClick={closeMenu}
                      >
                        Dashboard
                      </Link>
                    </li>
                  ) : (
                    <>
                      <li className="nav-item">
                        <Link
                          className="nav-link"
                          to="/login"
                          onClick={closeMenu}
                        >
                          Login
                        </Link>
                      </li>
                      <li className="nav-item">
                        <Link
                          className="btn btn-primary nav-cta"
                          to="/register"
                          onClick={closeMenu}
                        >
                          Get Started
                        </Link>
                      </li>
                    </>
                  ))}
              </ul>
            </div>
          </div>
        </nav>
      </header>

      <main id="top">
        <section className="hero-section">
          <div className="container">
            <div className="row align-items-center gy-5">
              <div className="col-lg-6">
                <span className="eyebrow">Learn. Invest. Grow.</span>
                <h1>Your AI-Powered Investment Companion</h1>
                <p className="hero-copy">
                  Learn the basics, practice with a virtual trading simulator,
                  get AI-powered insights, and build your financial future — all
                  in one place.
                </p>
                <div className="hero-actions">
                  <Link className="btn btn-primary" to="/register">
                    Start Learning Free
                  </Link>
                  <a className="btn btn-outline-light" href="#features">
                    Explore Features
                  </a>
                </div>
                <div className="hero-metrics">
                  <div>
                    <strong>12k+</strong>
                    <span>Learning starts</span>
                  </div>
                  <div>
                    <strong>3.8/5</strong>
                    <span>User experience</span>
                  </div>
                  <div>
                    <strong>24/7</strong>
                    <span>AI tutor access</span>
                  </div>
                </div>
              </div>
              <div className="col-lg-6">
                <div className="hero-visual">
                  <div className="phone-panel">
                    <img
                      className="phone-panel-image"
                      src="/investsmart%20Ai.png"
                      alt="InvestSmart AI"
                    />
                  </div>
                  <div className="floating-badge badge-top">AI insight</div>
                  <div className="floating-badge badge-bottom">
                    +4.7% portfolio growth
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="features">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">Features</span>
              <h2>Everything you need to learn with confidence</h2>
            </div>
            <div className="row g-4">
              {featureCards.map(
                ({ title, description, icon: Icon, action }) => (
                  <div className="col-md-6 col-lg-4" key={title}>
                    <div className="feature-card">
                      <div className="feature-icon">
                        <Icon size={20} />
                      </div>
                      <h3>{title}</h3>
                      <p>{description}</p>
                      <Link
                        to={
                          title === "AI Financial Tutor"
                            ? "/ai-tutor"
                            : title === "Beginner Investment Lessons"
                              ? "/lessons"
                              : title === "Virtual Trading Simulator"
                                ? "/simulator"
                                : title === "AI Market News Explanations"
                                  ? "/news"
                                  : title === "Investment Knowledge Quizzes"
                                    ? "/quizzes"
                                    : "/finance"
                        }
                      >
                        {action} <ChevronRight size={16} />
                      </Link>
                    </div>
                  </div>
                ),
              )}
            </div>
          </div>
        </section>

        <section className="section section-alt" id="about">
          <div className="container">
            <div className="row align-items-center gy-4">
              <div className="col-lg-6">
                <div className="about-panel">
                  <span className="eyebrow">About us</span>
                  <h2>Financial education built for beginners</h2>
                  <p>
                    InvestSmart AI helps newcomers understand investing with
                    clear explanations, guided practice, and a safe learning
                    environment. We believe financial literacy should be
                    approachable, practical, and realistic — without the
                    pressure of real financial risk.
                  </p>
                </div>
              </div>
              <div className="col-lg-6">
                <div className="stat-stack">
                  <div className="stat-box">
                    <BookOpen size={18} />
                    <div>
                      <strong>Beginner-first</strong>
                      <span>Concepts explained simply</span>
                    </div>
                  </div>
                  <div className="stat-box">
                    <ShieldCheck size={18} />
                    <div>
                      <strong>Risk-aware</strong>
                      <span>Practice without real money</span>
                    </div>
                  </div>
                  <div className="stat-box">
                    <Sparkles size={18} />
                    <div>
                      <strong>AI-guided</strong>
                      <span>Clear answers and learning support</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">How it works</span>
              <h2>Three simple steps to get started</h2>
            </div>
            <div className="row g-4">
              {[
                "Create your free account.",
                "Learn and explore financial concepts.",
                "Practice investing with virtual money.",
              ].map((step, index) => (
                <div className="col-md-4" key={step}>
                  <div className="step-card">
                    <span className="step-number">0{index + 1}</span>
                    <h3>{step}</h3>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section section-alt" id="benefits">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">Benefits</span>
              <h2>Learn at your own pace</h2>
            </div>
            <div className="benefit-grid">
              {benefitItems.map((item) => (
                <div className="benefit-item" key={item}>
                  <CheckCircle2 size={18} /> <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">Testimonials</span>
              <h2>Real learner feedback when available</h2>
            </div>
            <div className="row g-4">
              {[
                "The lessons helped me understand the basics without feeling overwhelmed.",
                "I use the simulator to learn how market movements affect my decisions.",
                "The AI explanations make complex terms feel simple and approachable.",
              ].map((quote, index) => (
                <div className="col-md-4" key={quote}>
                  <div className="testimonial-card">
                    <div className="stars">★★★★★</div>
                    <p>“{quote}”</p>
                    <span>Member {index + 1}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section section-alt" id="faq">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">FAQ</span>
              <h2>Common questions</h2>
            </div>
            <div className="faq-list">
              {faqItems.map((item) => (
                <div className="faq-item" key={item.question}>
                  <h3>{item.question}</h3>
                  <p>{item.answer}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="container">
          <div className="row g-4">
            <div className="col-md-4">
              <BrandLogo />
              <p>
                InvestSmart AI helps beginners build practical financial
                knowledge through lessons, simulations, and clear educational
                support.
              </p>
            </div>
            <div className="col-md-2">
              <h4>Explore</h4>
              <ul>
                <li>
                  <a href="#features">Features</a>
                </li>
                <li>
                  <a href="#about">About</a>
                </li>
                <li>
                  <a href="#faq">FAQ</a>
                </li>
              </ul>
            </div>
            <div className="col-md-3">
              <h4>Contact</h4>
              <ul>
                <li>samboyambanuyiro@gmail.com</li>
                <li>08168844998</li>
                <li>Education-first team</li>
              </ul>
            </div>
            <div className="col-md-3">
              <h4>Legal</h4>
              <ul>
                <li>Privacy Policy</li>
                <li>Terms of Service</li>
                <li>Educational Disclaimer</li>
              </ul>
            </div>
          </div>
          <div className="copyright">
            © 2026 InvestSmart AI. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!form.email.trim() || !form.password.trim()) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);
    try {
      await login({
        ...form,
        email: form.email.trim(),
        password: form.password,
      });
      navigate("/dashboard");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          (err.request
            ? "Unable to reach the server. Please make sure the API server is running."
            : "Login failed."),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to continue your learning journey."
      brandCompact
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Email address</label>
          <input
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            type="email"
            autoComplete="username"
            required
          />
        </div>
        <div className="form-group">
          <label>Password</label>
          <input
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            type="password"
            autoComplete="current-password"
            required
          />
        </div>
        {error && <div className="alert alert-danger">{error}</div>}
        <button className="btn btn-primary w-100" disabled={loading}>
          {loading ? "Signing in..." : "Sign in"}
        </button>
        <div className="form-footer">
          <span>Need an account?</span>
          <Link to="/register">Create one</Link>
        </div>
      </form>
    </AuthShell>
  );
}

function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    passwordConfirmation: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (form.password !== form.passwordConfirmation) {
      setError("Passwords do not match.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        passwordConfirmation: form.passwordConfirmation,
      });
      navigate("/dashboard");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          (err.request
            ? "Unable to reach the server. Please make sure the API server is running."
            : "Registration failed."),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start your financial education journey."
      brandCompact
    >
      <form className="auth-form" autoComplete="off" onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Full name</label>
          <input
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            autoComplete="off"
            required
          />
        </div>
        <div className="form-group">
          <label>Email address</label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            autoComplete="off"
            required
          />
        </div>
        <div className="form-group">
          <label>Password</label>
          <input
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            autoComplete="new-password"
            required
          />
        </div>
        <div className="form-group">
          <label>Confirm password</label>
          <input
            type="password"
            value={form.passwordConfirmation}
            onChange={(e) =>
              setForm({ ...form, passwordConfirmation: e.target.value })
            }
            autoComplete="new-password"
            required
          />
        </div>
        {error && <div className="alert alert-danger">{error}</div>}
        <button className="btn btn-primary w-100" disabled={loading}>
          {loading ? "Creating account..." : "Create account"}
        </button>
        <div className="form-footer">
          <span>Already a member?</span>
          <Link to="/login">Log in</Link>
        </div>
      </form>
    </AuthShell>
  );
}

function AuthShell({ title, subtitle, children, brandCompact = false }) {
  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <BrandLogo compact={brandCompact} linkTo="/" />
        </div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
        {children}
      </div>
    </div>
  );
}

function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const { logout } = useAuth();

  useEffect(() => {
    let mounted = true;

    const fetchDashboard = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await api.get("/dashboard");
        if (mounted) {
          setData(response.data);
        }
      } catch (err) {
        if (!mounted) return;
        if (err.response?.status === 401) {
          logout();
          return;
        }

        const message =
          err.response?.data?.message ||
          "The dashboard service is unavailable right now.";

        setError(message);
        setData(null);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    fetchDashboard();

    return () => {
      mounted = false;
    };
  }, [logout]);

  if (loading && !data) {
    return <DashboardSkeleton />;
  }

  if (!data) {
    return (
      <DashboardLayout logout={logout}>
        <div className="alert alert-danger mt-4">
          {error || "Dashboard data is unavailable."}
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout logout={logout}>
      <div className="page-header">
        <div>
          <span className="eyebrow">Dashboard</span>
          <h1>{data.welcome}</h1>
        </div>
      </div>
      {error && <div className="alert alert-warning">{error}</div>}
      <div className="row g-4 stat-row">
        {[
          {
            label: "Lessons completed",
            value: data.stats.lessonsCompleted,
            icon: BookOpen,
          },
          {
            label: "Quiz performance",
            value: `${data.stats.quizPerformance}%`,
            icon: Target,
          },
          {
            label: "Portfolio balance",
            value: `$${data.stats.portfolioBalance.toLocaleString()}`,
            icon: Coins,
          },
          {
            label: "Learning streak",
            value: `${data.stats.learningStreak} days`,
            icon: Sparkles,
          },
        ].map(({ label, value, icon: Icon }) => (
          <div className="col-md-6 col-xl-3" key={label}>
            <div className="stat-card">
              <div className="stat-icon">
                <Icon size={18} />
              </div>
              <div>
                <small>{label}</small>
                <strong>{value}</strong>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="row g-4 mt-1">
        <div className="col-xl-8">
          <div className="panel-card">
            <div className="panel-header">
              <h3>Portfolio overview</h3>
              <div className="range-pills">
                {["1D", "1W", "1M", "3M", "1Y"].map((range) => (
                  <button
                    key={range}
                    className={`range-pill ${range === data.portfolio.range ? "active" : ""}`}
                  >
                    {range}
                  </button>
                ))}
              </div>
            </div>
            <div className="portfolio-topline">
              <div>
                <small>Portfolio value</small>
                <strong>${data.portfolio.value.toLocaleString()}</strong>
              </div>
              <div>
                <small>Profit / Loss</small>
                <strong className="positive">
                  ${data.portfolio.pnl.toFixed(2)}
                </strong>
              </div>
              <div>
                <small>Performance</small>
                <strong>{data.portfolio.percent}%</strong>
              </div>
            </div>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={data.portfolio.history}>
                  <defs>
                    <linearGradient
                      id="dashboardFill"
                      x1="0"
                      x2="0"
                      y1="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#19E69A" stopOpacity={0.7} />
                      <stop
                        offset="100%"
                        stopColor="#19E69A"
                        stopOpacity={0.08}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#193250" />
                  <XAxis dataKey="name" stroke="#94A3B8" />
                  <YAxis stroke="#94A3B8" />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#19E69A"
                    fill="url(#dashboardFill)"
                    strokeWidth={3}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="col-xl-4">
          <div className="panel-card">
            <div className="panel-header">
              <h3>Continue learning</h3>
            </div>
            <div className="stack-list">
              {data.lessons
                .filter((lesson) => !lesson.completed)
                .slice(0, 3)
                .map((lesson) => (
                  <div className="stack-item" key={lesson.id}>
                    <div>
                      <strong>{lesson.title}</strong>
                      <small>{lesson.difficulty}</small>
                    </div>
                    <Link to="/lessons">Resume</Link>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>

      <div className="row g-4 mt-1">
        <div className="col-lg-6">
          <div className="panel-card">
            <div className="panel-header">
              <h3>Market news</h3>
            </div>
            <div className="stack-list small-list">
              {data.marketNews.slice(0, 3).map((item) => (
                <div className="stack-item" key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <small>{item.source}</small>
                  </div>
                  <Link to="/news">View</Link>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="col-lg-6">
          <div className="panel-card">
            <div className="panel-header">
              <h3>Quiz section</h3>
            </div>
            <div className="stack-list small-list">
              <div className="stack-item">
                <div>
                  <strong>Latest score</strong>
                  <small>83% mastery</small>
                </div>
                <Link to="/quizzes">Take quiz</Link>
              </div>
              <div className="stack-item">
                <div>
                  <strong>Recent result</strong>
                  <small>12/15 correct</small>
                </div>
                <Link to="/quizzes">Review</Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="cta-box mt-4">
        <div>
          <span className="eyebrow">AI Tutor</span>
          <h3>Need a quick explanation?</h3>
        </div>
        <Link className="btn btn-primary" to="/ai-tutor">
          Ask the tutor
        </Link>
      </div>
    </DashboardLayout>
  );
}

function DashboardLayout({ children, logout }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navItems = [
    { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
    { label: "Learning Hub", to: "/lessons", icon: BookOpen },
    { label: "AI Tutor", to: "/ai-tutor", icon: BrainCircuit },
    { label: "Trading Simulator", to: "/simulator", icon: Coins },
    { label: "Market News", to: "/news", icon: Newspaper },
    { label: "Quizzes", to: "/quizzes", icon: Target },
    { label: "Personal Finance", to: "/finance", icon: Wallet },
    { label: "My Portfolio", to: "/dashboard", icon: BriefcaseBusiness },
    { label: "My Progress", to: "/lessons", icon: GraduationCap },
    { label: "Settings", to: "/dashboard", icon: UserRound },
  ];

  useEffect(() => {
    if (!sidebarOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    const closeOnDesktopResize = () => {
      if (window.innerWidth >= 768) setSidebarOpen(false);
    };

    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", closeOnDesktopResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", closeOnDesktopResize);
    };
  }, [sidebarOpen]);

  return (
    <div className="dashboard-shell">
      <button
        className={`dashboard-sidebar-backdrop${sidebarOpen ? " is-visible" : ""}`}
        type="button"
        aria-label="Close navigation menu"
        tabIndex={sidebarOpen ? 0 : -1}
        onClick={() => setSidebarOpen(false)}
      />
      <aside
        id="dashboard-sidebar"
        className={`dashboard-sidebar${sidebarOpen ? " is-open" : ""}`}
      >
        <BrandLogo
          compact
          className="sidebar-brand"
          linkTo="/"
          onClick={() => setSidebarOpen(false)}
        />
        <button
          className="sidebar-close"
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
        >
          <X size={22} />
        </button>
        <nav className="sidebar-nav">
          {navItems.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={label}
              className="nav-link"
              to={to}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
          <button
            className="nav-link logout-button"
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              logout();
            }}
          >
            <ArrowRight size={18} />
            <span>Logout</span>
          </button>
        </nav>
      </aside>
      <div className="dashboard-content">
        <header className="mobile-dashboard-header">
          <button
            className="mobile-menu-button"
            type="button"
            aria-label="Open navigation menu"
            aria-controls="dashboard-sidebar"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={23} />
          </button>
          <span className="mobile-dashboard-title">InvestSmart AI</span>
        </header>
        <main className="dashboard-main">{children}</main>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="dashboard-shell">
      <aside className="dashboard-sidebar skeleton-block" />
      <main className="dashboard-main">
        <div className="skeleton skeleton-header" />
        <div className="row g-4 mt-1">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="col-md-6 col-xl-3">
              <div className="skeleton stat-skeleton" />
            </div>
          ))}
        </div>
        <div className="row g-4 mt-1">
          <div className="col-xl-8">
            <div className="skeleton chart-skeleton" />
          </div>
          <div className="col-xl-4">
            <div className="skeleton panel-skeleton" />
          </div>
        </div>
      </main>
    </div>
  );
}

function LessonsPage() {
  const [lessons, setLessons] = useState([]);

  useEffect(() => {
    const fetchLessons = async () => {
      const { data } = await api.get("/lessons");
      setLessons(data);
    };
    fetchLessons();
  }, []);

  const handleComplete = async (lessonId) => {
    await api.post(`/lessons/${lessonId}/complete`);
    setLessons((current) =>
      current.map((lesson) =>
        lesson.id === lessonId ? { ...lesson, completed: true } : lesson,
      ),
    );
  };

  return (
    <DashboardLayout logout={useAuth().logout}>
      <div className="page-header">
        <div>
          <span className="eyebrow">Learning hub</span>
          <h1>Beginner investment lessons</h1>
        </div>
      </div>
      <div className="row g-4">
        {lessons.map((lesson) => (
          <div className="col-lg-6" key={lesson.id}>
            <div className="lesson-card">
              <div className="lesson-meta">
                <span>{lesson.category}</span>
                <span>{lesson.difficulty}</span>
                <span>{lesson.estimatedMinutes} min</span>
              </div>
              <h3>{lesson.title}</h3>
              <p>{lesson.description}</p>
              <div className="lesson-content-preview">{lesson.content}</div>
              <ul>
                {lesson.keyTakeaways.map((takeaway) => (
                  <li key={takeaway}>{takeaway}</li>
                ))}
              </ul>
              <button
                className="btn btn-primary"
                onClick={() => handleComplete(lesson.id)}
                disabled={lesson.completed}
              >
                {lesson.completed ? "Completed" : "Mark as completed"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </DashboardLayout>
  );
}

function TutorPage() {
  const [messages, setMessages] = useState([
    {
      id: 1,
      role: "assistant",
      content:
        "Welcome to InvestSmart AI. Ask about stocks, diversification, compound interest, or budgeting.",
    },
  ]);
  const [draft, setDraft] = useState("");
  const suggestions = [
    "What is diversification?",
    "How does compound interest work?",
    "What is the difference between a stock and a bond?",
  ];

  const sendMessage = async (value) => {
    const query = value.trim();
    if (!query) return;
    setMessages((current) => [
      ...current,
      { id: Date.now(), role: "user", content: query },
    ]);
    setDraft("");
    try {
      const { data } = await api.post("/tutor/chat", { message: query });
      setMessages((current) => [
        ...current,
        { id: Date.now() + 1, role: "assistant", content: data.answer },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          id: Date.now() + 2,
          role: "assistant",
          content:
            "I could not answer that right now. Try a different beginner finance question.",
        },
      ]);
    }
  };

  return (
    <DashboardLayout logout={useAuth().logout}>
      <div className="page-header">
        <div>
          <span className="eyebrow">AI tutor</span>
          <h1>Ask about investing basics</h1>
        </div>
      </div>
      <div className="tutor-layout">
        <div className="tutor-panel">
          <div className="chat-window">
            {messages.map((message) => (
              <div key={message.id} className={`chat-bubble ${message.role}`}>
                <strong>
                  {message.role === "assistant" ? "AI Tutor" : "You"}
                </strong>
                <p>{message.content}</p>
              </div>
            ))}
          </div>
          <div className="chat-actions">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows="3"
              placeholder="Ask a beginner finance question..."
            />
            <button
              className="btn btn-primary"
              onClick={() => sendMessage(draft)}
            >
              Send
            </button>
          </div>
        </div>
        <div className="suggestion-panel">
          <h3>Suggested questions</h3>
          {suggestions.map((item) => (
            <button
              key={item}
              className="suggestion-pill"
              onClick={() => sendMessage(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}

function SimulatorPage() {
  const { logout } = useAuth();
  return (
    <DashboardLayout logout={logout}>
      <TradingTerminal logout={logout} />
    </DashboardLayout>
  );
}

function NewsPage() {
  const [news, setNews] = useState([]);

  useEffect(() => {
    const fetchNews = async () => {
      const { data } = await api.get("/news");
      setNews(data);
    };
    fetchNews();
  }, []);

  return (
    <DashboardLayout logout={useAuth().logout}>
      <div className="page-header">
        <div>
          <span className="eyebrow">Market news</span>
          <h1>Latest financial headlines</h1>
        </div>
      </div>
      <div className="row g-4">
        {news.map((item) => (
          <div className="col-lg-4" key={item.id}>
            <div className="news-card">
              <span className="badge-tag">{item.category}</span>
              <h3>{item.title}</h3>
              <p>{item.summary}</p>
              <div className="news-meta">
                <span>{item.source}</span>
                <span>{new Date(item.publishedAt).toLocaleDateString()}</span>
              </div>
              <button className="btn btn-outline-light mt-3">
                Explain this news with AI
              </button>
            </div>
          </div>
        ))}
      </div>
    </DashboardLayout>
  );
}

function QuizzesPage() {
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);

  useEffect(() => {
    const fetchQuizzes = async () => {
      const { data } = await api.get("/quizzes");
      setQuestions(data);
    };
    fetchQuizzes();
  }, []);

  const submitQuiz = async () => {
    const { data } = await api.post("/quizzes/demo/submit", { answers });
    setResult(data);
  };

  return (
    <DashboardLayout logout={useAuth().logout}>
      <div className="page-header">
        <div>
          <span className="eyebrow">Quizzes</span>
          <h1>Test your investing knowledge</h1>
        </div>
      </div>
      <div className="quiz-list">
        {questions.map((question, index) => (
          <div className="quiz-card" key={question.id}>
            <h3>
              {index + 1}. {question.question}
            </h3>
            <div className="option-list">
              {question.options.map((option, optionIndex) => (
                <label key={option} className="option-item">
                  <input
                    type="radio"
                    name={question.id}
                    checked={answers[question.id] === optionIndex}
                    onChange={() =>
                      setAnswers((current) => ({
                        ...current,
                        [question.id]: optionIndex,
                      }))
                    }
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </div>
        ))}
        <button className="btn btn-primary" onClick={submitQuiz}>
          Submit quiz
        </button>
        {result && (
          <div className="result-card">
            <h3>Results</h3>
            <p>Total questions: {result.totalQuestions}</p>
            <p>Correct answers: {result.correctAnswers}</p>
            <p>Incorrect answers: {result.incorrectAnswers}</p>
            <p>Final score: {result.score.toFixed(0)}%</p>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

function FinancePage() {
  const [articles, setArticles] = useState([]);

  useEffect(() => {
    const fetchArticles = async () => {
      const { data } = await api.get("/articles");
      setArticles(data);
    };
    fetchArticles();
  }, []);

  return (
    <DashboardLayout logout={useAuth().logout}>
      <div className="page-header">
        <div>
          <span className="eyebrow">Personal finance</span>
          <h1>Build stronger money habits</h1>
        </div>
      </div>
      <div className="row g-4">
        {articles.map((article) => (
          <div className="col-md-6" key={article.id}>
            <div className="news-card">
              <span className="badge-tag">{article.category}</span>
              <h3>{article.title}</h3>
              <p>{article.excerpt}</p>
              <p>{article.content}</p>
            </div>
          </div>
        ))}
      </div>
    </DashboardLayout>
  );
}

function AdminPage() {
  const [stats, setStats] = useState(null);
  const { user, logout } = useAuth();

  useEffect(() => {
    const fetchStats = async () => {
      const { data } = await api.get("/admin/stats");
      setStats(data);
    };
    fetchStats().catch(() => setStats({ blocked: true }));
  }, []);

  if (user?.role !== "ADMIN") {
    return (
      <DashboardLayout logout={logout}>
        <div className="alert alert-danger mt-4">Admin access required.</div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout logout={logout}>
      <div className="page-header">
        <div>
          <span className="eyebrow">Admin dashboard</span>
          <h1>Platform overview</h1>
        </div>
      </div>
      {!stats || stats.blocked ? (
        <div className="alert alert-danger">No admin data available.</div>
      ) : (
        <div className="row g-4">
          {[
            { label: "Total users", value: stats.totalUsers },
            { label: "Active lessons", value: stats.activeLessons },
            { label: "Quiz count", value: stats.quizCount },
            { label: "News articles", value: stats.marketNewsCount },
          ].map((item) => (
            <div className="col-md-6 col-xl-3" key={item.label}>
              <div className="stat-card">
                <div className="stat-icon">
                  <BarChart3 size={18} />
                </div>
                <div>
                  <small>{item.label}</small>
                  <strong>{item.value}</strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}

export default App;
