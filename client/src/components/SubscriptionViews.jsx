import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { api, formatCurrencyAmount, formatShortDate } from "../api";

export function PublicBrandLogo({ compact = false, className = "", linkTo = "/", onClick }) {
  const logo = (
    <div className="brand-logo">
      <img src="/investsmart-ai-logo.svg" alt="InvestSmart AI logo" />
      {!compact && <span>InvestSmart AI</span>}
    </div>
  );

  if (!linkTo) return <div className={className}>{logo}</div>;
  return (
    <Link className={className} to={linkTo} aria-label="Go to home page" onClick={onClick}>
      {logo}
    </Link>
  );
}

export function PublicNavbar({ user, authLoading }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const isHome = location.pathname === "/";
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="landing-header">
      <nav className="navbar navbar-expand-lg">
        <div className="container">
          {isHome ? (
            <a className="navbar-brand" href="#top" aria-label="Go to home page" onClick={closeMenu}>
              <PublicBrandLogo compact linkTo={null} />
            </a>
          ) : (
            <Link className="navbar-brand" to="/" aria-label="Go to home page" onClick={closeMenu}>
              <PublicBrandLogo compact linkTo={null} />
            </Link>
          )}
          <button
            className="navbar-toggler"
            type="button"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-controls="mainNav"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((value) => !value)}
          >
            <span className="navbar-toggler-icon" />
          </button>
          <div className={`collapse navbar-collapse ${menuOpen ? "show" : ""}`} id="mainNav">
            <ul className="navbar-nav ms-auto align-items-lg-center gap-lg-2">
              <li className="nav-item">
                {isHome ? (
                  <a className="nav-link" href="#top" onClick={closeMenu}>
                    Home
                  </a>
                ) : (
                  <NavLink className="nav-link" to="/" end onClick={closeMenu}>
                    Home
                  </NavLink>
                )}
              </li>
              <li className="nav-item">
                <a className="nav-link" href={isHome ? "#about" : "/#about"} onClick={closeMenu}>
                  About
                </a>
              </li>
              <li className="nav-item">
                <a className="nav-link" href={isHome ? "#features" : "/#features"} onClick={closeMenu}>
                  Learning Hub
                </a>
              </li>
              <li className="nav-item">
                <NavLink
                  className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
                  to="/pricing"
                  onClick={closeMenu}
                >
                  Pricing
                </NavLink>
              </li>
              <li className="nav-item">
                <a className="nav-link" href={isHome ? "#faq" : "/#faq"} onClick={closeMenu}>
                  FAQs
                </a>
              </li>
              {!authLoading &&
                (user ? (
                  <li className="nav-item">
                    <Link className="btn btn-primary nav-cta" to="/dashboard" onClick={closeMenu}>
                      Dashboard
                    </Link>
                  </li>
                ) : (
                  <>
                    <li className="nav-item">
                      <NavLink
                        className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
                        to="/login"
                        onClick={closeMenu}
                      >
                        Login
                      </NavLink>
                    </li>
                    <li className="nav-item">
                      <Link className="btn btn-primary nav-cta" to="/register" onClick={closeMenu}>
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
  );
}

export function PublicFooter() {
  return (
    <footer className="landing-footer">
      <div className="container">
        <div className="row g-4">
          <div className="col-md-4">
            <PublicBrandLogo linkTo="/" />
            <p className="mt-2">
              InvestSmart AI helps beginners build practical financial knowledge through lessons,
              simulations, Finley AI guidance, and clear educational support.
            </p>
          </div>
          <div className="col-md-2">
            <h4>Explore</h4>
            <ul>
              <li>
                <a href="/#features">Features</a>
              </li>
              <li>
                <Link to="/pricing">Pricing</Link>
              </li>
              <li>
                <a href="/#about">About</a>
              </li>
              <li>
                <a href="/#faq">FAQ</a>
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
        <div className="copyright">© 2026 InvestSmart AI. All rights reserved.</div>
      </div>
    </footer>
  );
}

export function usePlansCatalog() {
  const [plans, setPlans] = useState([]);
  const [currencyConfig, setCurrencyConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/plans");
      setPlans(data.plans || []);
      setCurrencyConfig(data.currencyConfig || null);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load subscription plans right now."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  return { plans, currencyConfig, loading, error, reload: loadPlans };
}

export function PricingPlansGrid({
  plans,
  currencyConfig,
  loading,
  error,
  currentPlanCode = "NONE",
  onSelectPlan,
}) {
  if (loading) {
    return (
      <div className="row g-4">
        {[1, 2, 3].map((item) => (
          <div className="col-lg-4" key={item}>
            <div className="skeleton pricing-skeleton" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return <div className="alert alert-danger">{error}</div>;
  }

  return (
    <div className="row g-4 align-items-stretch">
      {plans.map((plan) => {
        const isCurrent = currentPlanCode === plan.code;
        const charge = plan.charge;
        const showConvertedCharge =
          charge?.valid &&
          currencyConfig?.currency &&
          currencyConfig.currency !== "USD";

        return (
          <div className="col-lg-4" key={plan.code}>
            <article
              className={`pricing-card${plan.isRecommended ? " is-recommended" : ""}${
                isCurrent ? " is-current" : ""
              }`}
            >
              <div className="pricing-card-top">
                <div className="pricing-badge-row">
                  <span className="pricing-plan-name">{plan.name}</span>
                  {plan.isRecommended && (
                    <span className="recommended-pill">Recommended</span>
                  )}
                  {isCurrent && <span className="current-plan-pill">Current plan</span>}
                </div>
                <div className="pricing-amount-row">
                  <strong>${plan.monthlyPriceUsd}</strong>
                  <span>/ month</span>
                </div>
                <small className="pricing-billing-note">Billed monthly</small>
                {showConvertedCharge && (
                  <small className="pricing-converted-note">
                    Paystack checkout:{" "}
                    {formatCurrencyAmount(charge.amountMajor, charge.currency)} / month
                  </small>
                )}
                <p className="pricing-description">{plan.description}</p>
              </div>

              <ul className="pricing-benefits">
                {plan.benefits.map((benefit) => (
                  <li key={benefit}>
                    <CheckCircle2 size={16} />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>

              <div className="pricing-card-action">
                <button
                  type="button"
                  className={`btn w-100 ${
                    plan.isRecommended ? "btn-primary" : "btn-outline-light"
                  }`}
                  onClick={() => onSelectPlan(plan.code)}
                >
                  {isCurrent ? `Renew ${plan.name}` : `Choose ${plan.name}`}
                </button>
              </div>
            </article>
          </div>
        );
      })}
    </div>
  );
}

export function HomepagePricingSection({ currentPlanCode = "NONE" }) {
  const { plans, currencyConfig, loading, error } = usePlansCatalog();
  const navigate = useNavigate();

  return (
    <section className="section section-alt" id="pricing">
      <div className="container">
        <div className="section-heading pricing-section-heading">
          <div>
            <span className="eyebrow">Pricing</span>
            <h2>Simple monthly plans for every stage</h2>
            <p className="pricing-subtitle">
              All subscriptions are billed monthly. Upgrade or change your plan anytime.
            </p>
          </div>
          <Link className="btn btn-outline-light" to="/pricing">
            View full pricing details <ArrowRight size={16} />
          </Link>
        </div>

        <PricingPlansGrid
          plans={plans}
          currencyConfig={currencyConfig}
          loading={loading}
          error={error}
          currentPlanCode={currentPlanCode}
          onSelectPlan={(planCode) => navigate(`/checkout?plan=${planCode}`)}
        />
      </div>
    </section>
  );
}

export function PricingPage({ user, authLoading, subscriptionSummary }) {
  const { plans, currencyConfig, loading, error } = usePlansCatalog();
  const navigate = useNavigate();
  const currentPlanCode = subscriptionSummary?.activePlanCode || "NONE";

  return (
    <div className="landing-shell">
      <PublicNavbar user={user} authLoading={authLoading} />
      <main>
        <section className="section">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">Subscription plans</span>
              <h1>Choose the InvestSmart AI plan that fits your goals</h1>
              <p className="pricing-subtitle">
                Every subscription is billed monthly and unlocks structured lessons, the
                virtual trading simulator, and Finley AI monthly question allowances.
              </p>
            </div>

            {currencyConfig && !currencyConfig.valid && (
              <div className="alert alert-warning mb-4">
                <strong>Payment currency configuration needed:</strong>{" "}
                {currencyConfig.error}
              </div>
            )}

            <PricingPlansGrid
              plans={plans}
              currencyConfig={currencyConfig}
              loading={loading}
              error={error}
              currentPlanCode={currentPlanCode}
              onSelectPlan={(planCode) => navigate(`/checkout?plan=${planCode}`)}
            />
          </div>
        </section>

        <section className="section section-alt">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">How subscriptions work</span>
              <h2>Transparent monthly access powered by Paystack</h2>
            </div>
            <div className="row g-4">
              {[
                {
                  step: "01",
                  title: "Select your monthly tier",
                  copy: "Compare Starter ($2/month), Intermediate ($5/month), and Advanced ($10/month) and choose the features you need.",
                },
                {
                  step: "02",
                  title: "Complete secure Paystack checkout",
                  copy: "The server calculates the exact plan price in the merchant's Paystack collection currency—amounts cannot be tampered with on the client.",
                },
                {
                  step: "03",
                  title: "Verified activation & Finley AI quota",
                  copy: "Once Paystack verifies payment, your subscription activates in PostgreSQL with your monthly Finley AI question allowance.",
                },
                {
                  step: "04",
                  title: "Monthly reset & flexible control",
                  copy: "Usage resets automatically each monthly cycle. View payment history, upgrade plans, or cancel anytime from your Dashboard.",
                },
              ].map((item) => (
                <div className="col-md-6 col-lg-3" key={item.step}>
                  <div className="step-card">
                    <span className="step-number">{item.step}</span>
                    <h3>{item.title}</h3>
                    <p>{item.copy}</p>
                  </div>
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

export function CheckoutPage({ user, authLoading, subscriptionSummary }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { plans, currencyConfig, loading, error } = usePlansCatalog();
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");

  const requestedPlanCode = String(searchParams.get("plan") || "INTERMEDIATE")
    .trim()
    .toUpperCase();
  const selectedPlan =
    plans.find((p) => p.code === requestedPlanCode) ||
    plans.find((p) => p.code === "INTERMEDIATE") ||
    plans[0];

  useEffect(() => {
    if (!authLoading && !user) {
      const target = `/checkout?plan=${encodeURIComponent(requestedPlanCode)}`;
      navigate(`/login?redirect=${encodeURIComponent(target)}`, { replace: true });
    }
  }, [authLoading, user, requestedPlanCode, navigate]);

  const handlePayWithPaystack = async () => {
    if (!selectedPlan) return;
    setSubmitting(true);
    setCheckoutError("");
    try {
      const { data } = await api.post("/payments/initialize", {
        planCode: selectedPlan.code,
      });
      if (!data.authorizationUrl) {
        throw new Error("Paystack did not return a checkout URL.");
      }
      window.location.href = data.authorizationUrl;
    } catch (err) {
      setCheckoutError(
        err.response?.data?.message ||
          err.message ||
          "Unable to start Paystack checkout right now."
      );
      setSubmitting(false);
    }
  };

  if (authLoading || (!user && !authLoading)) {
    return (
      <div className="landing-shell">
        <PublicNavbar user={user} authLoading={authLoading} />
        <main className="section">
          <div className="container">
            <div className="skeleton pricing-skeleton" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="landing-shell">
      <PublicNavbar user={user} authLoading={authLoading} />
      <main className="section">
        <div className="container">
          <div className="mb-4">
            <Link className="btn btn-outline-light btn-sm" to="/pricing">
              <ArrowLeft size={16} /> Back to Pricing & change plan
            </Link>
          </div>

          <div className="section-heading">
            <span className="eyebrow">Secure checkout</span>
            <h1>Confirm your subscription</h1>
          </div>

          {loading ? (
            <div className="row g-4">
              <div className="col-lg-7">
                <div className="skeleton chart-skeleton" />
              </div>
              <div className="col-lg-5">
                <div className="skeleton panel-skeleton" />
              </div>
            </div>
          ) : error || !selectedPlan ? (
            <div className="alert alert-danger">
              {error || "Selected plan could not be loaded."}
            </div>
          ) : (
            <div className="row g-4">
              <div className="col-lg-7">
                <div className="panel-card h-100">
                  <div className="panel-header">
                    <div>
                      <span className="eyebrow mb-1">Selected plan</span>
                      <h2>
                        {selectedPlan.name} — ${selectedPlan.monthlyPriceUsd}/month
                      </h2>
                    </div>
                    {selectedPlan.isRecommended && (
                      <span className="recommended-pill">Recommended</span>
                    )}
                  </div>
                  <p className="text-slate-muted">{selectedPlan.description}</p>

                  <h3 className="checkout-subheading">Included benefits</h3>
                  <ul className="pricing-benefits">
                    {selectedPlan.benefits.map((benefit) => (
                      <li key={benefit}>
                        <CheckCircle2 size={16} />
                        <span>{benefit}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="checkout-account-box mt-4">
                    <h3>Account details</h3>
                    <div className="checkout-meta-grid">
                      <div>
                        <small>Account holder</small>
                        <strong>{user.fullName}</strong>
                      </div>
                      <div>
                        <small>Billing email</small>
                        <strong>{user.email}</strong>
                      </div>
                      <div>
                        <small>Current status</small>
                        <strong>
                          {subscriptionSummary?.activePlanCode &&
                          subscriptionSummary.activePlanCode !== "NONE"
                            ? `${subscriptionSummary.activePlanCode} (Active)`
                            : "No active subscription"}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-lg-5">
                <div className="panel-card checkout-summary-card">
                  <span className="eyebrow mb-1">Payment summary</span>
                  <h3>{selectedPlan.name} Subscription</h3>

                  <div className="checkout-summary-rows">
                    <div>
                      <span>Plan price (USD)</span>
                      <strong>${selectedPlan.monthlyPriceUsd}.00 / month</strong>
                    </div>
                    <div>
                      <span>Billing period</span>
                      <strong>Monthly (1 month access)</strong>
                    </div>
                    <div>
                      <span>Finley AI monthly limit</span>
                      <strong>{selectedPlan.aiMonthlyLimit} questions / month</strong>
                    </div>
                    <div>
                      <span>Paystack charge currency</span>
                      <strong>{selectedPlan.charge?.currency || "USD"}</strong>
                    </div>
                    <div className="checkout-total-row">
                      <span>Amount due today</span>
                      <strong>
                        {selectedPlan.charge?.valid
                          ? formatCurrencyAmount(
                              selectedPlan.charge.amountMajor,
                              selectedPlan.charge.currency
                            )
                          : "Configuration required"}
                      </strong>
                    </div>
                  </div>

                  {selectedPlan.charge?.valid &&
                    currencyConfig?.currency &&
                    currencyConfig.currency !== "USD" && (
                      <div className="alert alert-info mt-3">
                        Charged in {currencyConfig.currency} at configured rate (1 USD ={" "}
                        {currencyConfig.exchangeRate} {currencyConfig.currency}).
                      </div>
                    )}

                  {!selectedPlan.charge?.valid && (
                    <div className="alert alert-warning mt-3">
                      {selectedPlan.charge?.error || currencyConfig?.error}
                    </div>
                  )}

                  {checkoutError && (
                    <div className="alert alert-danger mt-3">{checkoutError}</div>
                  )}

                  <button
                    type="button"
                    className="btn btn-primary w-100 mt-4"
                    disabled={submitting || !selectedPlan.charge?.valid}
                    onClick={handlePayWithPaystack}
                  >
                    <CreditCard size={18} />{" "}
                    {submitting ? "Redirecting to Paystack..." : "Pay with Paystack"}
                  </button>

                  <p className="checkout-security-note mt-3">
                    <ShieldCheck size={15} /> Prices are verified strictly on the server.
                    Your subscription activates only after Paystack verifies payment.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

export function CheckoutCallbackPage({ user, authLoading, refreshSubscription }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [state, setState] = useState({
    loading: true,
    activated: false,
    message: "",
    paymentStatus: "",
    subscription: null,
  });

  const reference = searchParams.get("reference") || searchParams.get("trxref") || "";

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      const target = `/checkout/callback?reference=${encodeURIComponent(reference)}`;
      navigate(`/login?redirect=${encodeURIComponent(target)}`, { replace: true });
      return;
    }

    if (!reference) {
      setState({
        loading: false,
        activated: false,
        message: "Missing Paystack payment reference.",
        paymentStatus: "FAILED",
        subscription: null,
      });
      return;
    }

    let active = true;
    api
      .get(`/payments/verify?reference=${encodeURIComponent(reference)}`)
      .then(async ({ data }) => {
        if (!active) return;
        await refreshSubscription?.();
        setState({
          loading: false,
          activated: Boolean(data.activated),
          message: data.message,
          paymentStatus: data.paymentStatus,
          subscription: data.subscriptionSummary?.subscription || null,
        });
      })
      .catch((err) => {
        if (!active) return;
        setState({
          loading: false,
          activated: false,
          message:
            err.response?.data?.message ||
            "Unable to verify payment with Paystack right now.",
          paymentStatus: "FAILED",
          subscription: null,
        });
      });

    return () => {
      active = false;
    };
  }, [authLoading, user, reference, navigate, refreshSubscription]);

  return (
    <div className="landing-shell">
      <PublicNavbar user={user} authLoading={authLoading} />
      <main className="section">
        <div className="container">
          <div className="panel-card checkout-callback-card mx-auto">
            {state.loading ? (
              <div>
                <span className="eyebrow">Verifying payment</span>
                <h2>Confirming your transaction with Paystack...</h2>
                <div className="skeleton stat-skeleton mt-3" />
              </div>
            ) : state.activated ? (
              <div>
                <div className="callback-icon success">
                  <CheckCircle2 size={32} />
                </div>
                <span className="eyebrow">Payment verified</span>
                <h2>{state.subscription?.planName || "Subscription"} is now active</h2>
                <p className="text-slate-muted mt-2">{state.message}</p>
                {state.subscription && (
                  <div className="checkout-summary-rows mt-3">
                    <div>
                      <span>Status</span>
                      <strong>{state.subscription.status}</strong>
                    </div>
                    <div>
                      <span>Valid until</span>
                      <strong>{formatShortDate(state.subscription.expiryDate)}</strong>
                    </div>
                    <div>
                      <span>Reference</span>
                      <strong>{reference}</strong>
                    </div>
                  </div>
                )}
                <div className="d-flex flex-wrap gap-3 mt-4">
                  <Link className="btn btn-primary" to="/dashboard">
                    Go to Dashboard
                  </Link>
                  <Link className="btn btn-outline-light" to="/ai-tutor">
                    Open Finley AI
                  </Link>
                </div>
              </div>
            ) : (
              <div>
                <div className="callback-icon failed">
                  <XCircle size={32} />
                </div>
                <span className="eyebrow">Payment not completed</span>
                <h2>Subscription was not activated</h2>
                <p className="text-slate-muted mt-2">{state.message}</p>
                <div className="d-flex flex-wrap gap-3 mt-4">
                  <Link className="btn btn-primary" to="/pricing">
                    Try another plan or retry
                  </Link>
                  <Link className="btn btn-outline-light" to="/dashboard">
                    Back to Dashboard
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

export function UpgradeGateBanner({
  title = "Subscription required",
  message,
  requiredPlan = "STARTER",
  currentPlan = "NONE",
}) {
  const planLabel =
    requiredPlan === "ADVANCED"
      ? "Advanced ($10/month)"
      : requiredPlan === "INTERMEDIATE"
        ? "Intermediate ($5/month)"
        : "Starter ($2/month)";

  return (
    <div className="upgrade-gate-card">
      <div className="upgrade-gate-icon">
        <Lock size={22} />
      </div>
      <div className="upgrade-gate-body">
        <span className="eyebrow mb-1">
          {currentPlan === "NONE" ? "Plan required" : `Current plan: ${currentPlan}`}
        </span>
        <h3>{title}</h3>
        <p>
          {message ||
            `This feature requires the ${planLabel} plan or higher.`}
        </p>
      </div>
      <div className="upgrade-gate-actions">
        <Link className="btn btn-primary" to={`/checkout?plan=${requiredPlan}`}>
          Upgrade to {requiredPlan.charAt(0) + requiredPlan.slice(1).toLowerCase()}
        </Link>
        <Link className="btn btn-outline-light" to="/pricing">
          Compare plans
        </Link>
      </div>
    </div>
  );
}

export function SubscriptionDashboardSection({
  summary,
  loading,
  onRefresh,
  compact = false,
}) {
  const [cancelling, setCancelling] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  if (loading && !summary) {
    return <div className="skeleton panel-skeleton mt-4" />;
  }

  if (!summary) return null;

  const sub = summary.subscription;
  const ai = summary.aiUsage;
  const activePlan = summary.activePlanCode || "NONE";
  const usagePercent =
    ai?.questionLimit > 0
      ? Math.min(100, Math.round((ai.questionsUsed / ai.questionLimit) * 100))
      : 0;

  const handleCancel = async () => {
    if (
      !window.confirm(
        "Cancel your active subscription? Because automatic recurring card debits are not enabled, cancelling marks your subscription Cancelled immediately and ends paid plan access."
      )
    ) {
      return;
    }
    setCancelling(true);
    setActionError("");
    setActionMessage("");
    try {
      await api.post("/subscriptions/cancel");
      setActionMessage("Subscription cancelled. No future charges will occur.");
      await onRefresh?.();
    } catch (err) {
      setActionError(
        err.response?.data?.message || "Unable to cancel subscription right now."
      );
    } finally {
      setCancelling(false);
    }
  };

  return (
    <section id="subscription" className="subscription-dashboard-section mt-4">
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <span className="eyebrow mb-1">Subscription & billing</span>
            <h3>
              {sub
                ? `${sub.planName} Plan`
                : "No active subscription"}
            </h3>
          </div>
          <div className="d-flex flex-wrap gap-2 align-items-center">
            <span
              className={`sub-status-pill status-${String(
                sub?.status || "NONE"
              ).toLowerCase()}`}
            >
              {sub?.status || "NO PLAN"}
            </span>
            <Link className="btn btn-primary btn-sm" to="/pricing">
              {activePlan === "NONE" ? "Choose a plan" : "Upgrade / Change plan"}
            </Link>
            {activePlan !== "NONE" && (
              <button
                type="button"
                className="btn btn-outline-light btn-sm"
                disabled={cancelling}
                onClick={handleCancel}
              >
                {cancelling ? "Cancelling..." : "Cancel subscription"}
              </button>
            )}
          </div>
        </div>

        {actionMessage && <div className="alert alert-success mb-3">{actionMessage}</div>}
        {actionError && <div className="alert alert-danger mb-3">{actionError}</div>}

        <div className="subscription-meta-grid">
          <div className="sub-meta-box">
            <small>Monthly price</small>
            <strong>{sub ? `$${sub.monthlyPriceUsd}/month` : "$0/month"}</strong>
          </div>
          <div className="sub-meta-box">
            <small>Start date</small>
            <strong>{formatShortDate(sub?.startDate)}</strong>
          </div>
          <div className="sub-meta-box">
            <small>
              {sub?.status === "ACTIVE" ? "Next billing / expiry" : "Expiry date"}
            </small>
            <strong>
              {formatShortDate(sub?.nextBillingDate || sub?.expiryDate)}
            </strong>
          </div>
          <div className="sub-meta-box">
            <small>Finley AI monthly usage</small>
            <strong>
              {ai?.hasAccess
                ? `${ai.questionsUsed} / ${ai.questionLimit} used (${ai.remainingQuestions} left)`
                : "Subscription required"}
            </strong>
          </div>
        </div>

        {ai?.hasAccess && (
          <div className="ai-quota-bar-wrap mt-3">
            <div className="d-flex justify-content-between small text-slate-muted mb-1">
              <span>
                <Sparkles size={14} /> Finley AI allowance ({ai.remainingQuestions}{" "}
                remaining)
              </span>
              <span>Resets {formatShortDate(ai.resetsAt)}</span>
            </div>
            <div className="ai-quota-track">
              <div
                className="ai-quota-fill"
                style={{ width: `${usagePercent}%` }}
              />
            </div>
          </div>
        )}

        <p className="billing-disclosure mt-3">
          <AlertTriangle size={14} /> {summary.billingModeDisclosure}
        </p>

        {sub?.benefits?.length > 0 && (
          <div className="mt-3">
            <h4 className="sub-subheading">Plan benefits</h4>
            <div className="sub-benefits-grid">
              {sub.benefits.map((benefit) => (
                <div className="sub-benefit-chip" key={benefit}>
                  <CheckCircle2 size={14} />
                  <span>{benefit}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {!compact && (
          <div className="mt-4">
            <h4 className="sub-subheading">Payment history</h4>
            {summary.payments?.length ? (
              <div className="table-responsive">
                <table className="table table-dark table-borderless sub-payment-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Plan</th>
                      <th>Reference</th>
                      <th>Amount</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.payments.map((payment) => (
                      <tr key={payment.id}>
                        <td>{formatShortDate(payment.paidAt || payment.createdAt)}</td>
                        <td>{payment.planName}</td>
                        <td>
                          <code>{payment.reference}</code>
                        </td>
                        <td>
                          {formatCurrencyAmount(payment.amountMajor, payment.currency)}
                        </td>
                        <td>
                          <span
                            className={`sub-status-pill status-${payment.status.toLowerCase()}`}
                          >
                            {payment.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-sub-state">
                No payments recorded yet. Select a plan on the Pricing page to get started.
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
