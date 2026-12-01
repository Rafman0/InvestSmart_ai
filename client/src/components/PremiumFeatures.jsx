import { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  Download,
  HeadphonesIcon,
  Layers,
  Search,
  Sparkles,
  Target,
} from "lucide-react";
import { api, apiBase, formatShortDate } from "../api";
import { UpgradeGateBanner } from "./SubscriptionViews";

export function IntermediateLessonsExtras({ activePlanCode }) {
  const [pathData, setPathData] = useState(null);
  const [terms, setTerms] = useState([]);
  const [search, setSearch] = useState("");
  const [courses, setCourses] = useState([]);
  const [materials, setMaterials] = useState([]);

  const hasIntermediate =
    activePlanCode === "INTERMEDIATE" || activePlanCode === "ADVANCED";
  const hasAdvanced = activePlanCode === "ADVANCED";

  useEffect(() => {
    if (!hasIntermediate) return;
    api.get("/learning-paths").then(({ data }) => setPathData(data)).catch(() => {});
    api.get("/glossary").then(({ data }) => setTerms(data.terms || [])).catch(() => {});
  }, [hasIntermediate]);

  useEffect(() => {
    if (!hasIntermediate) return;
    const timer = setTimeout(() => {
      api
        .get(`/glossary?q=${encodeURIComponent(search)}`)
        .then(({ data }) => setTerms(data.terms || []))
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [hasIntermediate, search]);

  useEffect(() => {
    if (!hasAdvanced) return;
    api.get("/courses").then(({ data }) => setCourses(data.courses || [])).catch(() => {});
    api.get("/materials").then(({ data }) => setMaterials(data.materials || [])).catch(() => {});
  }, [hasAdvanced]);

  return (
    <div className="mt-5 d-grid gap-4">
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <span className="eyebrow mb-1">Intermediate+ feature</span>
            <h3>
              <Sparkles size={18} /> Personalised learning path
            </h3>
          </div>
        </div>
        {!hasIntermediate ? (
          <UpgradeGateBanner
            title="Unlock your personalised learning path"
            message="Intermediate and Advanced subscribers receive adaptive study paths based on lesson progress and quiz results."
            requiredPlan="INTERMEDIATE"
            currentPlan={activePlanCode}
          />
        ) : pathData ? (
          <div className="row g-3">
            {pathData.recommendedSteps.map((step) => (
              <div className="col-md-4" key={step.step}>
                <div className="sub-meta-box h-100">
                  <small>Step 0{step.step}</small>
                  <strong>{step.title}</strong>
                  <p className="text-slate-muted small mt-2 mb-0">{step.reason}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="skeleton stat-skeleton" />
        )}
      </div>

      <div className="panel-card">
        <div className="panel-header">
          <div>
            <span className="eyebrow mb-1">Intermediate+ feature</span>
            <h3>
              <BookOpen size={18} /> Investment terminology library
            </h3>
          </div>
          {hasIntermediate && (
            <div className="glossary-search">
              <Search size={15} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search terms..."
              />
            </div>
          )}
        </div>
        {!hasIntermediate ? (
          <UpgradeGateBanner
            title="Unlock the investment terminology library"
            message="Search clear definitions across portfolio strategy, valuation, and trading mechanics."
            requiredPlan="INTERMEDIATE"
            currentPlan={activePlanCode}
          />
        ) : (
          <div className="row g-3">
            {terms.map((item) => (
              <div className="col-md-6" key={item.term}>
                <div className="sub-meta-box h-100">
                  <small>{item.category}</small>
                  <strong>{item.term}</strong>
                  <p className="text-slate-muted small mt-1 mb-0">{item.definition}</p>
                </div>
              </div>
            ))}
            {terms.length === 0 && (
              <p className="text-slate-muted mb-0">No matching terms found.</p>
            )}
          </div>
        )}
      </div>

      <div className="panel-card">
        <div className="panel-header">
          <div>
            <span className="eyebrow mb-1">Advanced feature</span>
            <h3>
              <Layers size={18} /> Specialised financial education courses & downloads
            </h3>
          </div>
        </div>
        {!hasAdvanced ? (
          <UpgradeGateBanner
            title="Unlock specialised courses & downloadable study guides"
            message="Advanced subscribers gain access to deep-dive financial education courses and downloadable study sheets."
            requiredPlan="ADVANCED"
            currentPlan={activePlanCode}
          />
        ) : (
          <div className="row g-4">
            <div className="col-lg-7">
              <h4 className="sub-subheading">Specialised courses</h4>
              <div className="d-grid gap-3">
                {courses.map((course) => (
                  <div className="sub-meta-box" key={course.id}>
                    <small>
                      {course.modules} modules • {course.durationHours} hrs
                    </small>
                    <strong>{course.title}</strong>
                    <p className="text-slate-muted small mt-1 mb-0">{course.summary}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="col-lg-5">
              <h4 className="sub-subheading">Downloadable learning materials</h4>
              <div className="d-grid gap-3">
                {materials.map((mat) => (
                  <div className="sub-meta-box" key={mat.id}>
                    <small>{mat.format}</small>
                    <strong>{mat.title}</strong>
                    <p className="text-slate-muted small mt-1">{mat.description}</p>
                    <a
                      className="btn btn-outline-light btn-sm"
                      href={`${apiBase}/materials/${mat.id}/download`}
                      download={mat.filename}
                    >
                      <Download size={14} /> Download guide
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function QuizzesExtras({ activePlanCode }) {
  const [reports, setReports] = useState(null);
  const [monthlyQuestions, setMonthlyQuestions] = useState([]);
  const [monthlyAnswers, setMonthlyAnswers] = useState({});
  const [monthlyResult, setMonthlyResult] = useState(null);
  const [exclusiveQuestions, setExclusiveQuestions] = useState([]);
  const [exclusiveAnswers, setExclusiveAnswers] = useState({});
  const [exclusiveResult, setExclusiveResult] = useState(null);

  const hasIntermediate =
    activePlanCode === "INTERMEDIATE" || activePlanCode === "ADVANCED";
  const hasAdvanced = activePlanCode === "ADVANCED";

  useEffect(() => {
    if (!hasIntermediate) return;
    api.get("/quizzes/reports").then(({ data }) => setReports(data)).catch(() => {});
    api
      .get("/challenges/monthly")
      .then(({ data }) => setMonthlyQuestions(data.questions || []))
      .catch(() => {});
  }, [hasIntermediate]);

  useEffect(() => {
    if (!hasAdvanced) return;
    api
      .get("/challenges/exclusive")
      .then(({ data }) => setExclusiveQuestions(data.questions || []))
      .catch(() => {});
  }, [hasAdvanced]);

  const submitMonthly = async () => {
    const { data } = await api.post("/challenges/monthly/submit", {
      answers: monthlyAnswers,
    });
    setMonthlyResult(data);
  };

  const submitExclusive = async () => {
    const { data } = await api.post("/challenges/exclusive/submit", {
      answers: exclusiveAnswers,
    });
    setExclusiveResult(data);
  };

  return (
    <div className="mt-5 d-grid gap-4">
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <span className="eyebrow mb-1">Intermediate+ feature</span>
            <h3>
              <Target size={18} /> Detailed quiz performance reports
            </h3>
          </div>
        </div>
        {!hasIntermediate ? (
          <UpgradeGateBanner
            title="Unlock detailed quiz performance reports"
            message="Track category mastery and historical quiz attempt scores with Intermediate or Advanced."
            requiredPlan="INTERMEDIATE"
            currentPlan={activePlanCode}
          />
        ) : reports ? (
          <div>
            <div className="subscription-meta-grid mb-3">
              <div className="sub-meta-box">
                <small>Total attempts</small>
                <strong>{reports.totalAttempts}</strong>
              </div>
              <div className="sub-meta-box">
                <small>Average score</small>
                <strong>{reports.averageScore}%</strong>
              </div>
            </div>
            {reports.categoryBreakdown?.length > 0 && (
              <div className="d-grid gap-2">
                {reports.categoryBreakdown.map((cat) => (
                  <div className="stack-item" key={cat.category}>
                    <div>
                      <strong>{cat.category}</strong>
                      <small>
                        {cat.correct}/{cat.total} correct
                      </small>
                    </div>
                    <strong>{cat.accuracyPercent}%</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="skeleton stat-skeleton" />
        )}
      </div>

      <div className="panel-card">
        <div className="panel-header">
          <div>
            <span className="eyebrow mb-1">Intermediate+ feature</span>
            <h3>
              <Award size={18} /> Monthly financial knowledge challenge
            </h3>
          </div>
        </div>
        {!hasIntermediate ? (
          <UpgradeGateBanner
            title="Unlock monthly financial knowledge challenges"
            message="Test applied portfolio allocation and risk-management decisions each month."
            requiredPlan="INTERMEDIATE"
            currentPlan={activePlanCode}
          />
        ) : (
          <div className="quiz-list">
            {monthlyQuestions.map((q, idx) => (
              <div className="quiz-card" key={q.id}>
                <h3>
                  {idx + 1}. {q.question}
                </h3>
                <div className="option-list">
                  {q.options.map((opt, optIdx) => (
                    <label className="option-item" key={opt}>
                      <input
                        type="radio"
                        name={`monthly-${q.id}`}
                        checked={monthlyAnswers[q.id] === optIdx}
                        onChange={() =>
                          setMonthlyAnswers((curr) => ({ ...curr, [q.id]: optIdx }))
                        }
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <button type="button" className="btn btn-primary" onClick={submitMonthly}>
              Submit monthly challenge
            </button>
            {monthlyResult && (
              <div className="result-card">
                <h3>Challenge Score: {monthlyResult.score}%</h3>
                <p>
                  {monthlyResult.correctAnswers} of {monthlyResult.totalQuestions} correct
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="panel-card">
        <div className="panel-header">
          <div>
            <span className="eyebrow mb-1">Advanced feature</span>
            <h3>
              <Award size={18} /> Exclusive financial knowledge challenge
            </h3>
          </div>
        </div>
        {!hasAdvanced ? (
          <UpgradeGateBanner
            title="Unlock exclusive financial knowledge challenges"
            message="Advanced subscribers gain access to institutional-style fixed income and cash-flow challenges."
            requiredPlan="ADVANCED"
            currentPlan={activePlanCode}
          />
        ) : (
          <div className="quiz-list">
            {exclusiveQuestions.map((q, idx) => (
              <div className="quiz-card" key={q.id}>
                <h3>
                  {idx + 1}. {q.question}
                </h3>
                <div className="option-list">
                  {q.options.map((opt, optIdx) => (
                    <label className="option-item" key={opt}>
                      <input
                        type="radio"
                        name={`exclusive-${q.id}`}
                        checked={exclusiveAnswers[q.id] === optIdx}
                        onChange={() =>
                          setExclusiveAnswers((curr) => ({ ...curr, [q.id]: optIdx }))
                        }
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <button type="button" className="btn btn-primary" onClick={submitExclusive}>
              Submit exclusive challenge
            </button>
            {exclusiveResult && (
              <div className="result-card">
                <h3>Exclusive Challenge Score: {exclusiveResult.score}%</h3>
                <p>
                  {exclusiveResult.correctAnswers} of {exclusiveResult.totalQuestions}{" "}
                  correct
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function PrioritySupportPanel({ activePlanCode }) {
  const [tickets, setTickets] = useState([]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const hasAdvanced = activePlanCode === "ADVANCED";

  useEffect(() => {
    if (!hasAdvanced) return;
    api.get("/support/tickets").then(({ data }) => setTickets(data.tickets || [])).catch(() => {});
  }, [hasAdvanced]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      const { data } = await api.post("/support/tickets", { subject, message });
      setTickets((curr) => [data.ticket, ...curr]);
      setSubject("");
      setMessage("");
      setSuccess("Priority support ticket submitted.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to submit support request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="panel-card mt-4">
      <div className="panel-header">
        <div>
          <span className="eyebrow mb-1">Advanced benefit</span>
          <h3>
            <HeadphonesIcon size={18} /> Priority customer support
          </h3>
        </div>
      </div>
      {!hasAdvanced ? (
        <UpgradeGateBanner
          title="Priority customer support"
          message="Advanced subscribers receive dedicated priority support directly inside their dashboard."
          requiredPlan="ADVANCED"
          currentPlan={activePlanCode}
        />
      ) : (
        <div className="row g-4">
          <div className="col-lg-6">
            <form className="auth-form mt-0" onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Subject</label>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="How can our team help?"
                  required
                />
              </div>
              <div className="form-group">
                <label>Message</label>
                <textarea
                  rows="3"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your question or issue..."
                  required
                />
              </div>
              {error && <div className="alert alert-danger">{error}</div>}
              {success && <div className="alert alert-success">{success}</div>}
              <button className="btn btn-primary" disabled={submitting}>
                {submitting ? "Sending..." : "Send priority request"}
              </button>
            </form>
          </div>
          <div className="col-lg-6">
            <h4 className="sub-subheading">Recent tickets</h4>
            {tickets.length === 0 ? (
              <div className="empty-sub-state">No priority support tickets yet.</div>
            ) : (
              <div className="d-grid gap-2">
                {tickets.map((t) => (
                  <div className="sub-meta-box" key={t.id}>
                    <div className="d-flex justify-content-between">
                      <strong>{t.subject}</strong>
                      <span className="sub-status-pill status-active">{t.status}</span>
                    </div>
                    <p className="text-slate-muted small mt-1 mb-1">{t.message}</p>
                    <small>{formatShortDate(t.createdAt)}</small>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
