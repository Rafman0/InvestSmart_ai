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
  useSearchParams,
} from "react-router-dom";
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
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  Lock,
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
import { api, formatShortDate } from "./api";
import {
  CheckoutCallbackPage,
  CheckoutPage,
  HomepagePricingSection,
  PricingPage,
  PublicFooter,
  PublicNavbar,
  SubscriptionDashboardSection,
  UpgradeGateBanner,
} from "./components/SubscriptionViews";
import {
  IntermediateLessonsExtras,
  PrioritySupportPanel,
  QuizzesExtras,
} from "./components/PremiumFeatures";

const TradingTerminal = lazy(() => import("./components/TradingTerminal"));

const featureCards = [
  {
    title: "Finley AI Financial Tutor",
    icon: BrainCircuit,
    description:
      "Learn core investing concepts in plain language with guided explanations from Finley AI.",
    action: "Ask Finley AI",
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
  {
    question: "What is a stock?",
    answer: (
      <>
        <p>
          A stock represents a share of ownership in a company. When you buy a
          company&apos;s stock, you become a partial owner of that company.
        </p>
        <p>
          If the company performs well and its value increases, the value of
          your shares may rise. You may also earn money through dividends if
          the company distributes profits.
        </p>
        <p>
          However, stocks can also lose value, meaning you could lose some or
          all of the money you invested.
        </p>
      </>
    ),
  },
  {
    question: "What is inflation?",
    answer: (
      <>
        <p>
          Inflation is the general increase in the prices of goods and services
          over time, which reduces the purchasing power of money.
        </p>
        <p>
          For example, if ₦10,000 could buy you groceries today, but next year
          those same groceries cost ₦12,000, inflation has reduced the value of
          your money.
        </p>
        <p>
          This means that even if your money remains the same amount, it may
          buy fewer things in the future.
        </p>
      </>
    ),
  },
  {
    question: "How does compound interest work?",
    answer: (
      <>
        <p>
          Compound interest is interest earned on both your original money and
          the interest you&apos;ve already accumulated.
        </p>
        <p>
          Unlike simple interest, which is calculated only on your initial
          investment, compound interest allows your money to grow progressively
          faster over time.
        </p>
        <p>For example, if you invest $1,000 at 10% annual interest:</p>
        <div className="table-responsive">
          <table className="table table-dark table-sm">
            <thead>
              <tr>
                <th scope="col">Year</th>
                <th scope="col">Balance</th>
              </tr>
            </thead>
            <tbody>
              <tr><th scope="row">1</th><td>$1,100</td></tr>
              <tr><th scope="row">2</th><td>$1,210</td></tr>
              <tr><th scope="row">3</th><td>$1,331</td></tr>
              <tr><th scope="row">4</th><td>$1,464.10</td></tr>
              <tr><th scope="row">5</th><td>$1,610.51</td></tr>
            </tbody>
          </table>
        </div>
        <p>
          You earn interest on your growing balance, not just your original
          $1,000.
        </p>
        <p>
          The longer your money stays invested and compounds, the more powerful
          the effect can become.
        </p>
      </>
    ),
  },
  {
    question: "What is investment risk?",
    answer: (
      <>
        <p>
          Investment risk is the possibility that an investment may not perform
          as expected, causing you to lose money or earn less than anticipated.
        </p>
        <p>
          Every investment carries some level of risk. Some investments are
          relatively stable, while others can experience significant price
          fluctuations.
        </p>
        <p>Examples include:</p>
        <ul>
          <li>
            Market risk: The overall market declines, causing investments to
            lose value.
          </li>
          <li>
            Inflation risk: Your returns fail to keep up with rising prices.
          </li>
          <li>
            Company risk: A business performs poorly, reducing the value of its
            stock.
          </li>
          <li>
            Liquidity risk: You cannot easily sell an investment when you need
            your money.
          </li>
        </ul>
        <p>
          Understanding risk helps investors make informed decisions, diversify
          their investments, and avoid investing money they cannot afford to
          lose.
        </p>
      </>
    ),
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
  const [subscriptionSummary, setSubscriptionSummary] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const refreshSubscription = useCallback(async () => {
    try {
      const { data } = await api.get("/subscriptions/me");
      setSubscriptionSummary(data);
      return data;
    } catch {
      return null;
    }
  }, []);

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
        if (active) {
          setUser(data.user);
          setSubscriptionSummary(data.subscriptionSummary || null);
        }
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

  const login = useCallback(
    async (payload) => {
      const response = await api.post("/auth/login", payload);
      setUser(response.data.user);
      await refreshSubscription();
      return response.data;
    },
    [refreshSubscription],
  );

  const register = useCallback(
    async (payload) => {
      const response = await api.post("/auth/register", payload);
      setUser(response.data.user);
      await refreshSubscription();
      return response.data;
    },
    [refreshSubscription],
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch (error) {
      console.error("Could not clear the server session.", error);
    } finally {
      setUser(null);
      setSubscriptionSummary(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      subscriptionSummary,
      refreshSubscription,
      authLoading,
      login,
      register,
      logout,
    }),
    [
      user,
      subscriptionSummary,
      refreshSubscription,
      authLoading,
      login,
      register,
      logout,
    ],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function useAuth() {
  return useContext(AuthContext);
}

function AppRouter() {
  const { user, authLoading, subscriptionSummary, refreshSubscription } = useAuth();
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route
        path="/pricing"
        element={
          <PricingPage
            user={user}
            authLoading={authLoading}
            subscriptionSummary={subscriptionSummary}
          />
        }
      />
      <Route
        path="/checkout"
        element={
          <CheckoutPage
            user={user}
            authLoading={authLoading}
            subscriptionSummary={subscriptionSummary}
          />
        }
      />
      <Route
        path="/checkout/callback"
        element={
          <CheckoutCallbackPage
            user={user}
            authLoading={authLoading}
            refreshSubscription={refreshSubscription}
          />
        }
      />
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
        path="/subscription"
        element={
          <ProtectedRoute>
            <SubscriptionPage />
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
  const { user, authLoading, subscriptionSummary } = useAuth();

  return (
    <div className="landing-shell">
      <PublicNavbar user={user} authLoading={authLoading} />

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
                          title.includes("Finley AI")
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

        <HomepagePricingSection
          currentPlanCode={subscriptionSummary?.activePlanCode || "NONE"}
        />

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
                  {typeof item.answer === "string" ? (
                    <p>{item.answer}</p>
                  ) : (
                    item.answer
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

function getSafeRedirect(searchParams) {
  const target = searchParams.get("redirect") || "";
  return target.startsWith("/") && !target.startsWith("//")
    ? target
    : "/dashboard";
}

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = getSafeRedirect(searchParams);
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
      navigate(redirectTarget);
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
          <Link
            to={
              redirectTarget !== "/dashboard"
                ? `/register?redirect=${encodeURIComponent(redirectTarget)}`
                : "/register"
            }
          >
            Create one
          </Link>
        </div>
      </form>
    </AuthShell>
  );
}

function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = getSafeRedirect(searchParams);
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
      navigate(redirectTarget);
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
          <Link
            to={
              redirectTarget !== "/dashboard"
                ? `/login?redirect=${encodeURIComponent(redirectTarget)}`
                : "/login"
            }
          >
            Log in
          </Link>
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
  const { logout, subscriptionSummary, refreshSubscription } = useAuth();

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/dashboard");
      setData(response.data);
    } catch (err) {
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
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const activeSummary = data?.subscriptionSummary || subscriptionSummary;
  const aiRemaining = activeSummary?.aiUsage?.remainingQuestions;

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

      <SubscriptionDashboardSection
        summary={activeSummary}
        loading={loading}
        onRefresh={async () => {
          await refreshSubscription();
          await fetchDashboard();
        }}
      />

      <div className="cta-box mt-4">
        <div>
          <span className="eyebrow">Finley AI</span>
          <h3>Need a quick explanation?</h3>
          {activeSummary?.aiUsage?.hasAccess && (
            <small className="text-slate-muted">
              {aiRemaining} Finley AI questions remaining this month
            </small>
          )}
        </div>
        <Link className="btn btn-primary" to="/ai-tutor">
          Ask Finley AI
        </Link>
      </div>
    </DashboardLayout>
  );
}

function SubscriptionPage() {
  const { logout, subscriptionSummary, refreshSubscription } = useAuth();
  const [loading, setLoading] = useState(!subscriptionSummary);

  useEffect(() => {
    setLoading(true);
    refreshSubscription().finally(() => setLoading(false));
  }, [refreshSubscription]);

  return (
    <DashboardLayout logout={logout}>
      <div className="page-header">
        <div>
          <span className="eyebrow">Membership & billing</span>
          <h1>Subscription & payment history</h1>
        </div>
      </div>
      <SubscriptionDashboardSection
        summary={subscriptionSummary}
        loading={loading}
        onRefresh={refreshSubscription}
      />
      <PrioritySupportPanel
        activePlanCode={subscriptionSummary?.activePlanCode || "NONE"}
      />
    </DashboardLayout>
  );
}

function DashboardLayout({ children, logout }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navItems = [
    { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
    { label: "Subscription", to: "/subscription", icon: CreditCard },
    { label: "Learning Hub", to: "/lessons", icon: BookOpen },
    { label: "Finley AI", to: "/ai-tutor", icon: BrainCircuit },
    { label: "Trading Simulator", to: "/simulator", icon: Coins },
    { label: "Market News", to: "/news", icon: Newspaper },
    { label: "Quizzes", to: "/quizzes", icon: Target },
    { label: "Personal Finance", to: "/finance", icon: Wallet },
    { label: "My Portfolio", to: "/dashboard", icon: BriefcaseBusiness },
    { label: "My Progress", to: "/lessons", icon: GraduationCap },
    { label: "Settings", to: "/subscription", icon: UserRound },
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
  const { logout, subscriptionSummary } = useAuth();
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [gate, setGate] = useState(null);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    setLoading(true);
    api
      .get("/lessons")
      .then(({ data }) => {
        setLessons(data);
        setGate(null);
      })
      .catch((err) => {
        if (err.response?.status === 403) {
          setGate(err.response.data);
        } else {
          setActionError(err.response?.data?.message || "Unable to load lessons.");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleComplete = async (lessonId) => {
    setActionError("");
    try {
      await api.post(`/lessons/${lessonId}/complete`);
      setLessons((current) =>
        current.map((lesson) =>
          lesson.id === lessonId ? { ...lesson, completed: true } : lesson,
        ),
      );
    } catch (err) {
      setActionError(
        err.response?.data?.message || "Unable to mark lesson complete.",
      );
    }
  };

  return (
    <DashboardLayout logout={logout}>
      <div className="page-header">
        <div>
          <span className="eyebrow">Learning hub</span>
          <h1>Investment lessons & paths</h1>
        </div>
      </div>
      {actionError && <div className="alert alert-danger mb-3">{actionError}</div>}
      {loading ? (
        <div className="skeleton chart-skeleton" />
      ) : gate ? (
        <UpgradeGateBanner
          title="Unlock investment lessons"
          message={gate.message}
          requiredPlan={gate.requiredPlan || "STARTER"}
          currentPlan={gate.currentPlan || "NONE"}
        />
      ) : (
        <>
          <div className="row g-4">
            {lessons.map((lesson) => (
              <div className="col-lg-6" key={lesson.id}>
                <div className={`lesson-card${lesson.locked ? " lesson-locked" : ""}`}>
                  <div className="lesson-meta">
                    <span>{lesson.category}</span>
                    <span>{lesson.difficulty}</span>
                    <span>{lesson.estimatedMinutes} min</span>
                    {lesson.locked && (
                      <span className="badge-tag mb-0">
                        <Lock size={12} /> {lesson.requiredPlan}
                      </span>
                    )}
                  </div>
                  <h3>{lesson.title}</h3>
                  <p>{lesson.description}</p>
                  {lesson.locked ? (
                    <div className="mt-3">
                      <p className="text-slate-muted small">
                        Available on Intermediate ($5/month) and Advanced ($10/month) plans.
                      </p>
                      <Link
                        className="btn btn-outline-light btn-sm"
                        to={`/checkout?plan=${lesson.requiredPlan || "INTERMEDIATE"}`}
                      >
                        Upgrade to unlock
                      </Link>
                    </div>
                  ) : (
                    <>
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
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
          <IntermediateLessonsExtras
            activePlanCode={subscriptionSummary?.activePlanCode || "NONE"}
          />
        </>
      )}
    </DashboardLayout>
  );
}

function TutorPage() {
  const { logout, refreshSubscription } = useAuth();
  const [status, setStatus] = useState(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [advancedMode, setAdvancedMode] = useState(false);
  const [limitNotice, setLimitNotice] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 1,
      role: "assistant",
      content:
        "Hello! I am Finley AI, your financial education tutor. Ask about stocks, diversification, compound interest, or budgeting.",
    },
  ]);
  const [draft, setDraft] = useState("");
  const suggestions = [
    "What is diversification?",
    "How does compound interest work?",
    "What is the difference between a stock and a bond?",
  ];

  const loadStatus = useCallback(async () => {
    try {
      const { data } = await api.get("/tutor/status");
      setStatus(data);
    } catch {
      setStatus(null);
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const sendMessage = async (value) => {
    const query = value.trim();
    if (!query || sending) return;
    setLimitNotice("");
    setMessages((current) => [
      ...current,
      { id: Date.now(), role: "user", content: query },
    ]);
    setDraft("");
    setSending(true);
    try {
      const { data } = await api.post("/tutor/chat", {
        message: query,
        mode: advancedMode ? "advanced" : "standard",
      });
      if (data.usage) {
        setStatus((curr) => ({ ...(curr || {}), ...data.usage, hasAccess: true }));
      }
      refreshSubscription();
      setMessages((current) => [
        ...current,
        { id: Date.now() + 1, role: "assistant", content: data.answer },
      ]);
    } catch (error) {
      const errData = error.response?.data;
      if (error.response?.status === 429 && errData?.details?.usage) {
        setStatus((curr) => ({
          ...(curr || {}),
          ...errData.details.usage,
          hasAccess: true,
        }));
        setLimitNotice(errData.message);
      } else if (error.response?.status === 403) {
        setLimitNotice(errData?.message || "A subscription is required for Finley AI.");
        await loadStatus();
      }
      setMessages((current) => [
        ...current,
        {
          id: Date.now() + 2,
          role: "assistant",
          content:
            errData?.message ||
            "I could not answer that right now. Please try again in a moment.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const quotaReached =
    status?.hasAccess && Number(status.remainingQuestions) <= 0;
  const usagePercent =
    status?.questionLimit > 0
      ? Math.min(
          100,
          Math.round((status.questionsUsed / status.questionLimit) * 100),
        )
      : 0;

  return (
    <DashboardLayout logout={logout}>
      <div className="page-header">
        <div>
          <span className="eyebrow">Finley AI</span>
          <h1>Your AI financial education tutor</h1>
        </div>
      </div>

      {statusLoading ? (
        <div className="skeleton chart-skeleton" />
      ) : !status?.hasAccess ? (
        <UpgradeGateBanner
          title="Unlock Finley AI"
          message="Finley AI is available on Starter (limited monthly questions), Intermediate (200/month), and Advanced (500/month)."
          requiredPlan="STARTER"
          currentPlan={status?.planCode || "NONE"}
        />
      ) : (
        <>
          <div className="panel-card mb-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
              <div>
                <span className="eyebrow mb-1">
                  {status.planCode} plan allowance
                </span>
                <h3 className="mb-1">
                  {status.remainingQuestions} of {status.questionLimit} questions
                  remaining this month
                </h3>
                <small className="text-slate-muted">
                  {status.questionsUsed} used • Resets{" "}
                  {formatShortDate(status.resetsAt)}
                </small>
              </div>
              {status.advancedAssistant && (
                <label className="advanced-toggle-pill">
                  <input
                    type="checkbox"
                    checked={advancedMode}
                    onChange={(e) => setAdvancedMode(e.target.checked)}
                  />
                  <Sparkles size={15} />
                  <span>Advanced Assistant Mode</span>
                </label>
              )}
            </div>
            <div className="ai-quota-track mt-3">
              <div
                className="ai-quota-fill"
                style={{ width: `${usagePercent}%` }}
              />
            </div>
          </div>

          {(limitNotice || quotaReached) && (
            <div className="alert alert-warning mb-4 d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span>
                {limitNotice ||
                  `You have used all ${status.questionLimit} Finley AI questions for this billing cycle.`}
              </span>
              <Link className="btn btn-primary btn-sm" to="/pricing">
                Upgrade plan
              </Link>
            </div>
          )}

          <div className="tutor-layout">
            <div className="tutor-panel">
              <div className="chat-window">
                {messages.map((message) => (
                  <div key={message.id} className={`chat-bubble ${message.role}`}>
                    <strong>
                      {message.role === "assistant" ? "Finley AI" : "You"}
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
                  disabled={quotaReached || sending}
                  placeholder={
                    quotaReached
                      ? "Monthly Finley AI question limit reached."
                      : "Ask Finley AI a finance or investing question..."
                  }
                />
                <button
                  className="btn btn-primary"
                  disabled={quotaReached || sending}
                  onClick={() => sendMessage(draft)}
                >
                  {sending ? "Thinking..." : "Ask Finley AI"}
                </button>
              </div>
            </div>
            <div className="suggestion-panel">
              <h3>Suggested questions</h3>
              {suggestions.map((item) => (
                <button
                  key={item}
                  className="suggestion-pill"
                  disabled={quotaReached || sending}
                  onClick={() => sendMessage(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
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
  const { logout, subscriptionSummary } = useAuth();
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [gate, setGate] = useState(null);
  const [explanations, setExplanations] = useState({});
  const [explainingId, setExplainingId] = useState(null);
  const [newsError, setNewsError] = useState("");
  const activePlan = subscriptionSummary?.activePlanCode || "NONE";

  useEffect(() => {
    setLoading(true);
    api
      .get("/news")
      .then(({ data }) => {
        setNews(data);
        setGate(null);
      })
      .catch((err) => {
        if (err.response?.status === 403) {
          setGate(err.response.data);
        } else {
          setNewsError(err.response?.data?.message || "Unable to load market news.");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const explainNews = async (newsId, depth = "intermediate") => {
    setExplainingId(`${newsId}-${depth}`);
    setNewsError("");
    try {
      const { data } = await api.post(`/news/${newsId}/explain`, { depth });
      setExplanations((curr) => ({ ...curr, [newsId]: data }));
    } catch (err) {
      setNewsError(
        err.response?.data?.message || "Unable to explain this headline right now.",
      );
    } finally {
      setExplainingId(null);
    }
  };

  return (
    <DashboardLayout logout={logout}>
      <div className="page-header">
        <div>
          <span className="eyebrow">Market news</span>
          <h1>AI market news explanations</h1>
        </div>
      </div>
      {newsError && <div className="alert alert-danger mb-3">{newsError}</div>}
      {loading ? (
        <div className="skeleton chart-skeleton" />
      ) : gate ? (
        <UpgradeGateBanner
          title="Unlock AI market news explanations"
          message={gate.message}
          requiredPlan={gate.requiredPlan || "INTERMEDIATE"}
          currentPlan={gate.currentPlan || activePlan}
        />
      ) : (
        <div className="row g-4">
          {news.map((item) => (
            <div className="col-lg-4" key={item.id}>
              <div className="news-card d-flex flex-column justify-content-between">
                <div>
                  <span className="badge-tag">{item.category}</span>
                  <h3>{item.title}</h3>
                  <p>{item.summary}</p>
                  <div className="news-meta">
                    <span>{item.source}</span>
                    <span>{new Date(item.publishedAt).toLocaleDateString()}</span>
                  </div>
                  {explanations[item.id] && (
                    <div className="news-ai-explanation mt-3">
                      <small className="eyebrow mb-1">
                        Finley AI ({explanations[item.id].depth})
                      </small>
                      <p className="mb-0">{explanations[item.id].explanation}</p>
                    </div>
                  )}
                </div>
                <div className="d-grid gap-2 mt-3">
                  <button
                    className="btn btn-outline-light"
                    disabled={explainingId === `${item.id}-intermediate`}
                    onClick={() => explainNews(item.id, "intermediate")}
                  >
                    {explainingId === `${item.id}-intermediate`
                      ? "Analyzing..."
                      : "Explain this news with Finley AI"}
                  </button>
                  {activePlan === "ADVANCED" && (
                    <button
                      className="btn btn-primary btn-sm"
                      disabled={explainingId === `${item.id}-advanced`}
                      onClick={() => explainNews(item.id, "advanced")}
                    >
                      {explainingId === `${item.id}-advanced`
                        ? "Running deep analysis..."
                        : "Advanced market analysis"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}

function QuizzesPage() {
  const { logout, subscriptionSummary } = useAuth();
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [gate, setGate] = useState(null);

  useEffect(() => {
    setLoading(true);
    api
      .get("/quizzes")
      .then(({ data }) => {
        setQuestions(data);
        setGate(null);
      })
      .catch((err) => {
        if (err.response?.status === 403) {
          setGate(err.response.data);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const submitQuiz = async () => {
    const { data } = await api.post("/quizzes/demo/submit", { answers });
    setResult(data);
  };

  return (
    <DashboardLayout logout={logout}>
      <div className="page-header">
        <div>
          <span className="eyebrow">Quizzes</span>
          <h1>Test your investing knowledge</h1>
        </div>
      </div>
      {loading ? (
        <div className="skeleton chart-skeleton" />
      ) : gate ? (
        <UpgradeGateBanner
          title="Unlock weekly investment quizzes"
          message={gate.message}
          requiredPlan={gate.requiredPlan || "STARTER"}
          currentPlan={gate.currentPlan || "NONE"}
        />
      ) : (
        <>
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
          <QuizzesExtras
            activePlanCode={subscriptionSummary?.activePlanCode || "NONE"}
          />
        </>
      )}
    </DashboardLayout>
  );
}

function FinancePage() {
  const { logout } = useAuth();
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [gate, setGate] = useState(null);

  useEffect(() => {
    setLoading(true);
    api
      .get("/articles")
      .then(({ data }) => {
        setArticles(data);
        setGate(null);
      })
      .catch((err) => {
        if (err.response?.status === 403) {
          setGate(err.response.data);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout logout={logout}>
      <div className="page-header">
        <div>
          <span className="eyebrow">Personal finance</span>
          <h1>Build stronger money habits</h1>
        </div>
      </div>
      {loading ? (
        <div className="skeleton chart-skeleton" />
      ) : gate ? (
        <UpgradeGateBanner
          title="Unlock personal finance lessons"
          message={gate.message}
          requiredPlan={gate.requiredPlan || "STARTER"}
          currentPlan={gate.currentPlan || "NONE"}
        />
      ) : (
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
      )}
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
