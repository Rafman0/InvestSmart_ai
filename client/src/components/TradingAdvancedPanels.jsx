import { useCallback, useEffect, useState } from "react";
import { BarChart3, BriefcaseBusiness, Plus } from "lucide-react";
import { api, formatCurrencyAmount } from "../api";
import { UpgradeGateBanner } from "./SubscriptionViews";

export function TradingAdvancedPanels({ activePlanCode, assets = [] }) {
  const [portfolios, setPortfolios] = useState([]);
  const [report, setReport] = useState(null);
  const [name, setName] = useState("");
  const [strategyNote, setStrategyNote] = useState("");
  const [startingBalance, setStartingBalance] = useState("15000");
  const [selectedPortfolioId, setSelectedPortfolioId] = useState("");
  const [tradeTicker, setTradeTicker] = useState("AAPL");
  const [tradeSide, setTradeSide] = useState("BUY");
  const [tradeQty, setTradeQty] = useState("1");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const hasAdvanced = activePlanCode === "ADVANCED";

  const loadAdvanced = useCallback(async () => {
    if (!hasAdvanced) return;
    try {
      const [pRes, rRes] = await Promise.all([
        api.get("/trading/portfolios"),
        api.get("/trading/reports/advanced"),
      ]);
      const list = pRes.data.portfolios || [];
      setPortfolios(list);
      if (list.length && !selectedPortfolioId) {
        setSelectedPortfolioId(list[0].id);
      }
      setReport(rRes.data);
    } catch {
      // Ignore if unavailable
    }
  }, [hasAdvanced, selectedPortfolioId]);

  useEffect(() => {
    loadAdvanced();
  }, [loadAdvanced]);

  const handleCreatePortfolio = async (e) => {
    e.preventDefault();
    setError("");
    setFeedback("");
    try {
      const { data } = await api.post("/trading/portfolios", {
        name,
        strategyNote,
        startingBalance: Number(startingBalance),
      });
      setName("");
      setStrategyNote("");
      setSelectedPortfolioId(data.portfolio.id);
      setFeedback(`Created virtual portfolio "${data.portfolio.name}".`);
      await loadAdvanced();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to create portfolio.");
    }
  };

  const handlePortfolioTrade = async (e) => {
    e.preventDefault();
    if (!selectedPortfolioId) return;
    setError("");
    setFeedback("");
    try {
      await api.post(`/trading/portfolios/${selectedPortfolioId}/orders`, {
        ticker: tradeTicker,
        side: tradeSide,
        quantity: Number(tradeQty),
      });
      setFeedback(`${tradeSide} ${tradeQty} ${tradeTicker} executed in selected portfolio.`);
      await loadAdvanced();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to execute portfolio trade.");
    }
  };

  return (
    <div className="mt-4 d-grid gap-4">
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <span className="eyebrow mb-1">Advanced simulator features</span>
            <h3>
              <BriefcaseBusiness size={18} /> Multiple virtual portfolios &amp; advanced trading reports
            </h3>
          </div>
        </div>

        {!hasAdvanced ? (
          <UpgradeGateBanner
            title="Unlock multiple virtual portfolios & advanced trading reports"
            message="Advanced ($10/month) unlocks multiple independent virtual portfolios plus win-rate and sector-allocation analytics."
            requiredPlan="ADVANCED"
            currentPlan={activePlanCode}
          />
        ) : (
          <div className="d-grid gap-4">
            {error && <div className="alert alert-danger">{error}</div>}
            {feedback && <div className="alert alert-success">{feedback}</div>}

            {report && (
              <div>
                <h4 className="sub-subheading">
                  <BarChart3 size={15} /> Advanced trading performance report
                </h4>
                <div className="subscription-meta-grid">
                  <div className="sub-meta-box">
                    <small>Total simulated trades</small>
                    <strong>{report.totalTrades}</strong>
                  </div>
                  <div className="sub-meta-box">
                    <small>Closed-trade win rate</small>
                    <strong>{report.closedTradeWinRate}%</strong>
                  </div>
                  <div className="sub-meta-box">
                    <small>Realized P/L</small>
                    <strong>{formatCurrencyAmount(report.realizedPnl, "USD")}</strong>
                  </div>
                  <div className="sub-meta-box">
                    <small>Limit orders placed</small>
                    <strong>{report.limitOrdersUsed}</strong>
                  </div>
                </div>
              </div>
            )}

            <div className="row g-4">
              <div className="col-lg-5">
                <h4 className="sub-subheading">Create a virtual portfolio</h4>
                <form className="auth-form mt-0" onSubmit={handleCreatePortfolio}>
                  <div className="form-group">
                    <label>Portfolio name</label>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Dividend Core"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Strategy note</label>
                    <input
                      value={strategyNote}
                      onChange={(e) => setStrategyNote(e.target.value)}
                      placeholder="e.g. Balanced ETFs & bonds"
                    />
                  </div>
                  <div className="form-group">
                    <label>Starting virtual cash (USD)</label>
                    <input
                      type="number"
                      min="100"
                      max="1000000"
                      value={startingBalance}
                      onChange={(e) => setStartingBalance(e.target.value)}
                      required
                    />
                  </div>
                  <button className="btn btn-primary" type="submit">
                    <Plus size={15} /> Create virtual portfolio
                  </button>
                </form>
              </div>

              <div className="col-lg-7">
                <h4 className="sub-subheading">Your additional virtual portfolios</h4>
                {portfolios.length === 0 ? (
                  <div className="empty-sub-state">
                    No extra virtual portfolios yet. Create one to test separate strategies.
                  </div>
                ) : (
                  <>
                    <div className="d-grid gap-2 mb-3">
                      {portfolios.map((p) => (
                        <div
                          key={p.id}
                          className={`sub-meta-box ${
                            selectedPortfolioId === p.id ? "border-success" : ""
                          }`}
                        >
                          <div className="d-flex justify-content-between align-items-center">
                            <div>
                              <strong>{p.name}</strong>
                              <small className="d-block">{p.strategyNote || "Custom strategy"}</small>
                            </div>
                            <div className="text-end">
                              <strong>{formatCurrencyAmount(p.totalValue, "USD")}</strong>
                              <small className="d-block">
                                Cash: {formatCurrencyAmount(p.currentBalance, "USD")}
                              </small>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <form className="row g-2 align-items-end" onSubmit={handlePortfolioTrade}>
                      <div className="col-sm-4">
                        <label className="small text-slate-muted">Portfolio</label>
                        <select
                          className="form-select form-select-sm bg-dark text-light border-secondary"
                          value={selectedPortfolioId}
                          onChange={(e) => setSelectedPortfolioId(e.target.value)}
                        >
                          {portfolios.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-sm-3">
                        <label className="small text-slate-muted">Ticker</label>
                        <select
                          className="form-select form-select-sm bg-dark text-light border-secondary"
                          value={tradeTicker}
                          onChange={(e) => setTradeTicker(e.target.value)}
                        >
                          {(assets.length ? assets : [{ ticker: "AAPL" }, { ticker: "MSFT" }, { ticker: "VOO" }, { ticker: "BND" }]).map(
                            (a) => (
                              <option key={a.ticker} value={a.ticker}>
                                {a.ticker}
                              </option>
                            ),
                          )}
                        </select>
                      </div>
                      <div className="col-sm-2">
                        <label className="small text-slate-muted">Side</label>
                        <select
                          className="form-select form-select-sm bg-dark text-light border-secondary"
                          value={tradeSide}
                          onChange={(e) => setTradeSide(e.target.value)}
                        >
                          <option value="BUY">BUY</option>
                          <option value="SELL">SELL</option>
                        </select>
                      </div>
                      <div className="col-sm-3">
                        <label className="small text-slate-muted">Qty</label>
                        <div className="d-flex gap-1">
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            className="form-control form-control-sm bg-dark text-light border-secondary"
                            value={tradeQty}
                            onChange={(e) => setTradeQty(e.target.value)}
                          />
                          <button className="btn btn-primary btn-sm" type="submit">
                            Trade
                          </button>
                        </div>
                      </div>
                    </form>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
