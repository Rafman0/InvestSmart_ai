import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Bookmark,
  CandlestickChart,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  LoaderCircle,
  Minus,
  Plus,
  Search,
  Star,
  Wallet,
  X,
} from "lucide-react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  createChart,
} from "lightweight-charts";
import "./TradingTerminal.css";
import { UpgradeGateBanner } from "./SubscriptionViews";
import { TradingAdvancedPanels } from "./TradingAdvancedPanels";

const apiBase = import.meta.env.VITE_API_URL || "/api";
const tradingApi = axios.create({
  baseURL: `${apiBase}/trading`,
  withCredentials: true,
});
const userApi = axios.create({
  baseURL: apiBase,
  withCredentials: true,
});

const timeframes = ["1m", "5m", "15m", "30m", "1H", "4H", "1D", "1W", "1M"];
const categories = ["ALL", "EQUITY", "ETF"];
const tabs = [
  ["positions", "Open positions"],
  ["orders", "Open orders"],
  ["orderHistory", "Order history"],
  ["tradeHistory", "Trade history"],
  ["portfolio", "Portfolio"],
];

const formatCurrency = (value, fractionDigits = 2) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(Number(value || 0));

const formatQuantity = value =>
  Number(value || 0).toLocaleString("en-US", {
    maximumFractionDigits: 6,
  });

const formatDate = value =>
  value
    ? new Date(value).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

function calculateEma(values, period) {
  const multiplier = 2 / (period + 1);
  let average = values[0] || 0;
  return values.map((value, index) => {
    average =
      index === 0 ? value : value * multiplier + average * (1 - multiplier);
    return average;
  });
}

function calculateIndicators(candles) {
  const closes = candles.map(candle => candle.close);
  const ema12 = calculateEma(closes, 12);
  const ema26 = calculateEma(closes, 26);
  const macd = ema12.map((value, index) => value - ema26[index]);
  const signal = calculateEma(macd, 9);
  let gain = 0;
  let loss = 0;

  const rsi = closes.map((close, index) => {
    if (index > 0) {
      const difference = close - closes[index - 1];
      gain = (gain * 13 + Math.max(difference, 0)) / 14;
      loss = (loss * 13 + Math.max(-difference, 0)) / 14;
    }
    if (index < 14 || loss === 0) return 50;
    return 100 - 100 / (1 + gain / loss);
  });

  return candles.map((candle, index) => ({
    time: candle.time,
    close: candle.close,
    sma: index >= 19
      ? closes.slice(index - 19, index + 1).reduce((sum, value) => sum + value, 0) / 20
      : null,
    ema: index >= 19 ? calculateEma(closes.slice(0, index + 1), 20).at(-1) : null,
    rsi: Number(rsi[index].toFixed(2)),
    macd: Number(macd[index].toFixed(4)),
    signal: Number(signal[index].toFixed(4)),
  }));
}

function MiniSparkline({ asset }) {
  const seed = [...asset.ticker].reduce(
    (total, character) => total + character.charCodeAt(0),
    0,
  );
  const points = Array.from({ length: 14 }, (_, index) => {
    const trend = (asset.percentChange / 100) * (index / 13);
    const wiggle =
      Math.sin(index * 1.4 + seed) * 0.025 +
      Math.cos(index * 0.71 + seed) * 0.018;
    return `${(index / 13) * 64},${18 - (trend + wiggle + 0.04) * 110}`;
  }).join(" ");

  return (
    <svg
      className="terminal-sparkline"
      viewBox="0 0 64 24"
      role="img"
      aria-label={`Simulated ${asset.ticker} price movement`}
    >
      <polyline
        fill="none"
        stroke={asset.percentChange >= 0 ? "#19c784" : "#f05252"}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

function CandleChart({
  candles,
  loading,
  indicators,
  showVolume,
  timeframe,
}) {
  const containerRef = useRef(null);
  const [hoveredCandle, setHoveredCandle] = useState(null);
  const computedIndicators = useMemo(
    () => calculateIndicators(candles),
    [candles],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !candles.length) return undefined;

    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#0b1930" },
        textColor: "#94a3b8",
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: 11,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: "rgba(148, 163, 184, 0.055)" },
        horzLines: { color: "rgba(148, 163, 184, 0.085)" },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: "rgba(148, 163, 184, 0.38)",
          labelBackgroundColor: "#20334b",
        },
        horzLine: {
          color: "rgba(148, 163, 184, 0.38)",
          labelBackgroundColor: "#20334b",
        },
      },
      rightPriceScale: {
        borderColor: "rgba(148, 163, 184, 0.14)",
        scaleMargins: { top: 0.08, bottom: showVolume ? 0.28 : 0.08 },
      },
      timeScale: {
        borderColor: "rgba(148, 163, 184, 0.14)",
        timeVisible: ["1m", "5m", "15m", "30m", "1H", "4H"].includes(timeframe),
        secondsVisible: false,
        rightOffset: 4,
        barSpacing: 7,
      },
      handleScroll: true,
      handleScale: true,
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#19c784",
      downColor: "#f05252",
      borderUpColor: "#19c784",
      borderDownColor: "#f05252",
      wickUpColor: "#19c784",
      wickDownColor: "#f05252",
      priceLineColor: "#19e69a",
      lastValueVisible: true,
      priceLineVisible: true,
    });
    candleSeries.setData(
      candles.map(({ time, open, high, low, close }) => ({
        time,
        open,
        high,
        low,
        close,
      })),
    );

    if (indicators.sma) {
      const series = chart.addSeries(LineSeries, {
        color: "#eab308",
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      });
      series.setData(
        computedIndicators
          .filter(point => point.sma !== null)
          .map(point => ({ time: point.time, value: point.sma })),
      );
    }
    if (indicators.ema) {
      const series = chart.addSeries(LineSeries, {
        color: "#38bdf8",
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      });
      series.setData(
        computedIndicators
          .filter(point => point.ema !== null)
          .map(point => ({ time: point.time, value: point.ema })),
      );
    }
    if (showVolume) {
      const volumeSeries = chart.addSeries(HistogramSeries, {
        priceFormat: { type: "volume" },
        priceScaleId: "volume",
        lastValueVisible: false,
        priceLineVisible: false,
      });
      volumeSeries.priceScale().applyOptions({
        scaleMargins: { top: 0.78, bottom: 0 },
        borderVisible: false,
      });
      volumeSeries.setData(
        candles.map(candle => ({
          time: candle.time,
          value: candle.volume,
          color:
            candle.close >= candle.open
              ? "rgba(25, 199, 132, 0.48)"
              : "rgba(240, 82, 82, 0.48)",
        })),
      );
    }

    const onCrosshairMove = param => {
      const candle = param.time
        ? candles.find(item => item.time === param.time)
        : null;
      setHoveredCandle(candle || null);
    };
    chart.subscribeCrosshairMove(onCrosshairMove);
    chart.timeScale().fitContent();

    return () => {
      chart.unsubscribeCrosshairMove(onCrosshairMove);
      chart.remove();
    };
  }, [candles, computedIndicators, indicators, showVolume, timeframe]);

  return (
    <div className="terminal-chart-frame">
      {hoveredCandle && !loading && (
        <div className="terminal-ohlc-readout" aria-live="polite">
          <span>O {formatCurrency(hoveredCandle.open, 2)}</span>
          <span>H {formatCurrency(hoveredCandle.high, 2)}</span>
          <span>L {formatCurrency(hoveredCandle.low, 2)}</span>
          <span>C {formatCurrency(hoveredCandle.close, 2)}</span>
          <span>Vol {Number(hoveredCandle.volume).toLocaleString()}</span>
        </div>
      )}
      <div className="terminal-chart-canvas" ref={containerRef} />
      {loading && (
        <div className="terminal-chart-loading" aria-label="Loading chart">
          <LoaderCircle size={20} className="terminal-spinner" />
          <span>Loading demo candles</span>
          <div className="terminal-chart-skeleton" />
        </div>
      )}
      {!loading && candles.length === 0 && (
        <div className="terminal-chart-empty">No chart data is available.</div>
      )}
    </div>
  );
}

function TechnicalIndicatorPanel({ candles, activeIndicators }) {
  const data = useMemo(() => calculateIndicators(candles), [candles]);
  if ((!activeIndicators.rsi && !activeIndicators.macd) || !data.length) {
    return null;
  }

  return (
    <div className="terminal-indicator-panels">
      {activeIndicators.rsi && (
        <div className="terminal-indicator-chart">
          <div className="terminal-indicator-title">RSI (14)</div>
          <ResponsiveContainer width="100%" height={96}>
            <LineChart data={data}>
              <CartesianGrid stroke="rgba(148, 163, 184, 0.08)" />
              <XAxis dataKey="time" hide />
              <YAxis domain={[0, 100]} ticks={[30, 50, 70]} width={34} />
              <Tooltip
                contentStyle={{ background: "#102039", borderColor: "#24364d" }}
              />
              <Line
                type="monotone"
                dataKey="rsi"
                stroke="#c084fc"
                dot={false}
                strokeWidth={1.5}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      {activeIndicators.macd && (
        <div className="terminal-indicator-chart">
          <div className="terminal-indicator-title">MACD (12, 26, 9)</div>
          <ResponsiveContainer width="100%" height={96}>
            <LineChart data={data}>
              <CartesianGrid stroke="rgba(148, 163, 184, 0.08)" />
              <XAxis dataKey="time" hide />
              <YAxis width={42} />
              <Tooltip
                contentStyle={{ background: "#102039", borderColor: "#24364d" }}
              />
              <Line
                type="monotone"
                dataKey="macd"
                stroke="#38bdf8"
                dot={false}
                strokeWidth={1.4}
              />
              <Line
                type="monotone"
                dataKey="signal"
                stroke="#f59e0b"
                dot={false}
                strokeWidth={1.2}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

function SimulatedOrderBook({ book }) {
  if (!book) return <div className="terminal-empty-small">Loading simulated depth…</div>;
  const asks = book.asks.slice().reverse();

  return (
    <div className="terminal-orderbook">
      <div className="terminal-orderbook-caption">
        <span>Simulated depth</span>
        <span>Price · Qty · Total</span>
      </div>
      <div className="terminal-book-levels terminal-asks">
        {asks.slice(0, 6).map(level => (
          <div className="terminal-book-row" key={`ask-${level.price}`}>
            <span>{formatCurrency(level.price, 2)}</span>
            <span>{formatQuantity(level.quantity)}</span>
            <span>{formatQuantity(level.total)}</span>
          </div>
        ))}
      </div>
      <div className="terminal-book-spread">
        <span>Spread</span>
        <strong>{formatCurrency(book.spread, 2)}</strong>
      </div>
      <div className="terminal-book-levels terminal-bids">
        {book.bids.slice(0, 6).map(level => (
          <div className="terminal-book-row" key={`bid-${level.price}`}>
            <span>{formatCurrency(level.price, 2)}</span>
            <span>{formatQuantity(level.quantity)}</span>
            <span>{formatQuantity(level.total)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DataTable({ columns, rows, empty }) {
  if (!rows.length) return <div className="terminal-table-empty">{empty}</div>;
  return (
    <div className="terminal-table-scroll">
      <table className="terminal-table">
        <thead>
          <tr>{columns.map(column => <th key={column.label}>{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.id || row.asset?.ticker || row.reference || index}>
              {columns.map(column => (
                <td key={column.label}>{column.render(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function TradingTerminal({ logout }) {
  const [assets, setAssets] = useState([]);
  const [selectedTicker, setSelectedTicker] = useState("");
  const [timeframe, setTimeframe] = useState("1D");
  const [chartState, setChartState] = useState(null);
  const [bookState, setBookState] = useState(null);
  const [terminal, setTerminal] = useState(null);
  const [subscriptionGate, setSubscriptionGate] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [favorites, setFavorites] = useState([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [side, setSide] = useState("BUY");
  const [orderType, setOrderType] = useState("MARKET");
  const [quantity, setQuantity] = useState("1");
  const [limitPrice, setLimitPrice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [pendingOrder, setPendingOrder] = useState(null);
  const submittingRef = useRef(false);
  const [activeTab, setActiveTab] = useState("positions");
  const [indicators, setIndicators] = useState({
    sma: false,
    ema: false,
    rsi: false,
    macd: false,
  });
  const [showVolume, setShowVolume] = useState(true);

  const selectedAsset =
    assets.find(asset => asset.ticker === selectedTicker) || assets[0];
  const chartLoading = Boolean(
    selectedTicker &&
      (chartState?.ticker !== selectedTicker ||
        chartState?.timeframe !== timeframe),
  );
  const candles = chartLoading ? [] : chartState?.candles || [];
  const book = bookState?.ticker === selectedTicker ? bookState.data : null;
  const account = terminal?.account;
  const enteredQuantity = Number(quantity);
  const enteredPrice = orderType === "LIMIT"
    ? Number(limitPrice)
    : Number(selectedAsset?.price || 0);
  const estimatedValue =
    Number.isFinite(enteredQuantity) && Number.isFinite(enteredPrice)
      ? enteredQuantity * enteredPrice
      : 0;
  const numberOfPositions = terminal?.positions?.length || 0;

  const refreshTerminal = useCallback(async () => {
    const { data } = await tradingApi.get("/terminal");
    setTerminal(data);
  }, []);

  useEffect(() => {
    let active = true;
    const loadAssets = async () => {
      try {
        const { data } = await tradingApi.get("/assets");
        if (!active) return;
        setAssets(data.assets);
        setSelectedTicker(current => current || data.assets[0]?.ticker || "");
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Could not load simulated market data.",
          );
        }
      }
    };
    loadAssets();
    const interval = window.setInterval(loadAssets, 30000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadAccount = async () => {
      try {
        await refreshTerminal();
        if (active) {
          setError("");
          setSubscriptionGate(null);
        }
      } catch (requestError) {
        if (!active) return;
        if (requestError.response?.status === 401) {
          logout();
        } else if (requestError.response?.status === 403) {
          setSubscriptionGate(requestError.response.data);
          setError("");
        } else {
          setError(
            requestError.response?.data?.message ||
              "Could not load the virtual trading account.",
          );
        }
      } finally {
        if (active) setBusy(false);
      }
    };
    loadAccount();
    return () => {
      active = false;
    };
  }, [logout, refreshTerminal]);

  useEffect(() => {
    if (!selectedTicker) return undefined;
    let active = true;
    const loadMarketDetails = async () => {
      try {
        const [candleResponse, bookResponse] = await Promise.all([
          tradingApi.get(
            `/assets/${selectedTicker}/candles?timeframe=${timeframe}`,
          ),
          tradingApi.get(`/assets/${selectedTicker}/order-book`),
        ]);
        if (!active) return;
        setChartState({
          ticker: selectedTicker,
          timeframe,
          candles: candleResponse.data.candles,
        });
        setBookState({ ticker: selectedTicker, data: bookResponse.data });
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Could not load chart or simulated order-book data.",
          );
        }
      }
    };
    loadMarketDetails();
    const interval = window.setInterval(loadMarketDetails, 15000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [selectedTicker, timeframe]);

  useEffect(() => {
    let active = true;
    const loadWatchlist = async () => {
      try {
        const legacyWatchlist = localStorage.getItem("investsmart-watchlist");
        if (legacyWatchlist) {
          let tickers;
          try {
            tickers = JSON.parse(legacyWatchlist);
          } catch (parseError) {
            console.error("Could not migrate the saved watchlist.", parseError);
            localStorage.removeItem("investsmart-watchlist");
          }
          if (Array.isArray(tickers)) {
            await userApi.post("/watchlist", { tickers });
            localStorage.removeItem("investsmart-watchlist");
          }
        }
        const { data } = await userApi.get("/watchlist");
        if (active) setFavorites(data.tickers);
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Could not load your saved watchlist.",
          );
        }
      }
    };
    loadWatchlist();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(""), 3800);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (!confirmationOpen) return undefined;
    const onKeyDown = event => {
      if (event.key === "Escape") setConfirmationOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmationOpen]);

  useEffect(() => {
    let active = true;
    const interval = window.setInterval(() => {
      refreshTerminal().catch(requestError => {
        if (!active) return;
        if (requestError.response?.status === 401) {
          logout();
          return;
        }
        setError(
          requestError.response?.data?.message ||
            "Could not refresh your simulated portfolio.",
        );
      });
    }, 30000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [logout, refreshTerminal]);

  const filteredAssets = useMemo(() => {
    const term = search.trim().toLowerCase();
    return assets.filter(asset => {
      const matchesTerm =
        !term ||
        asset.ticker.toLowerCase().includes(term) ||
        asset.name.toLowerCase().includes(term);
      return (
        matchesTerm &&
        (category === "ALL" || asset.category === category) &&
        (!favoritesOnly || favorites.includes(asset.ticker))
      );
    });
  }, [assets, category, favorites, favoritesOnly, search]);

  const toggleFavorite = async ticker => {
    try {
      if (favorites.includes(ticker)) {
        await userApi.delete(`/watchlist/${encodeURIComponent(ticker)}`);
        setFavorites(current => current.filter(item => item !== ticker));
      } else {
        const { data } = await userApi.post("/watchlist", { tickers: [ticker] });
        setFavorites(data.tickers);
      }
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not update your saved watchlist.",
      );
    }
  };

  const selectAsset = ticker => {
    if (ticker !== selectedTicker) {
      setSelectedTicker(ticker);
      setError("");
    }
  };

  const selectTimeframe = value => {
    if (value !== timeframe) setTimeframe(value);
  };

  const reviewOrder = event => {
    event.preventDefault();
    setError("");
    if (!selectedAsset) {
      setError("Select an asset before placing an order.");
      return;
    }
    if (!Number.isFinite(enteredQuantity) || enteredQuantity <= 0) {
      setError("Enter a quantity greater than zero.");
      return;
    }
    if (orderType === "LIMIT" && (!Number.isFinite(enteredPrice) || enteredPrice <= 0)) {
      setError("Enter a valid limit price.");
      return;
    }
    if (
      orderType === "MARKET" &&
      side === "BUY" &&
      estimatedValue > (account?.availableCash || 0)
    ) {
      setError("This order exceeds your available virtual balance.");
      return;
    }
    if (
      side === "SELL" &&
      enteredQuantity >
        (terminal?.positions?.find(
          position => position.asset.ticker === selectedTicker,
        )?.availableQuantity || 0)
    ) {
      setError("The quantity is greater than your available shares.");
      return;
    }

    setPendingOrder({
      ticker: selectedTicker,
      side,
      type: orderType,
      quantity: enteredQuantity,
      limitPrice: orderType === "LIMIT" ? enteredPrice : null,
      idempotencyKey: crypto.randomUUID(),
    });
    setConfirmationOpen(true);
  };

  const placeOrder = async () => {
    if (!pendingOrder || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    let data;
    try {
      ({ data } = await tradingApi.post("/orders", pendingOrder));
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        logout();
      } else {
        setError(
          requestError.response?.data?.message ||
            "Could not place the simulated order.",
        );
      }
      submittingRef.current = false;
      setSubmitting(false);
      return;
    }

    setConfirmationOpen(false);
    setPendingOrder(null);
    setToast(
      data.duplicate
        ? "This order was already processed; no additional balance was deducted."
        : data.order.status === "FILLED"
          ? `${data.order.side} order filled in the simulator.`
          : `${data.order.side} limit order is open; simulated matching checks will run periodically.`,
    );
    setActiveTab(data.order.status === "OPEN" ? "orders" : "positions");
    try {
      await refreshTerminal();
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        logout();
      } else {
        setError(
          requestError.response?.data?.message ||
            "The order was accepted, but your portfolio could not refresh. Your order will not be submitted again.",
        );
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const cancelOrder = async order => {
    try {
      await tradingApi.delete(`/orders/${order.id}`);
      await refreshTerminal();
      setToast(`${order.reference} cancelled. Reserved virtual funds were released.`);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not cancel this simulated order.",
      );
    }
  };

  const portfolioChart = terminal?.portfolio?.performance || [];
  const canUseLimitOrders = terminal?.entitlements?.limitOrders ?? true;
  const activePlanCode = terminal?.entitlements?.planCode || "NONE";

  if (subscriptionGate) {
    return (
      <section className="trading-terminal" aria-label="Virtual trading terminal">
        <UpgradeGateBanner
          title="Unlock the virtual trading simulator"
          message={subscriptionGate.message}
          requiredPlan={subscriptionGate.requiredPlan || "STARTER"}
          currentPlan={subscriptionGate.currentPlan || "NONE"}
        />
      </section>
    );
  }

  return (
    <section className="trading-terminal" aria-label="Virtual trading terminal">
      <div className="terminal-topbar">
        <div className="terminal-selected-quote">
          <div className="terminal-symbol-mark">
            <CandlestickChart size={18} />
          </div>
          <div className="terminal-quote-title">
            <strong>{selectedAsset?.ticker || "—"}</strong>
            <span>{selectedAsset?.name || "Simulated market"}</span>
          </div>
          <div className="terminal-quote-main">
            <strong>{formatCurrency(selectedAsset?.price)}</strong>
            <span className={selectedAsset?.change >= 0 ? "terminal-up" : "terminal-down"}>
              {selectedAsset?.change >= 0 ? "+" : ""}
              {formatCurrency(selectedAsset?.change)} (
              {selectedAsset?.percentChange || 0}%)
            </span>
          </div>
        </div>
        <div className="terminal-market-stats">
          <div><span>24H HIGH</span><strong>{formatCurrency(selectedAsset?.high)}</strong></div>
          <div><span>24H LOW</span><strong>{formatCurrency(selectedAsset?.low)}</strong></div>
          <div><span>VOLUME</span><strong>{Number(selectedAsset?.volume || 0).toLocaleString()}</strong></div>
          <div className="terminal-market-status">
            <span>MARKET</span><strong><i /> SIMULATED</strong>
          </div>
        </div>
        <div className="terminal-cash-summary">
          <Wallet size={15} />
          <div><span>AVAILABLE VIRTUAL CASH</span><strong>{formatCurrency(account?.availableCash)}</strong></div>
        </div>
      </div>

      <div className="terminal-data-disclosure">
        <InfoIcon />
        Demo mode · Prices, candles, and market depth are generated examples. No live market feed, broker, or real-money trading.
      </div>

      {error && (
        <div className="terminal-error" role="alert">
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Dismiss error" type="button"><X size={15} /></button>
        </div>
      )}

      <div className="terminal-workspace">
        <aside className="terminal-panel terminal-watchlist">
          <div className="terminal-panel-heading">
            <div><span className="terminal-kicker">MARKETS</span><h2>Watchlist</h2></div>
            <button
              className={`terminal-icon-button ${favoritesOnly ? "active" : ""}`}
              onClick={() => setFavoritesOnly(value => !value)}
              type="button"
              title="Show favorites"
              aria-label={favoritesOnly ? "Show all assets" : "Show favorites"}
            >
              <Bookmark size={15} />
            </button>
          </div>
          <label className="terminal-search">
            <Search size={14} />
            <input
              aria-label="Search assets"
              placeholder="Search symbol or name"
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </label>
          <div className="terminal-category-filters" aria-label="Asset category">
            {categories.map(item => (
              <button
                key={item}
                type="button"
                className={category === item ? "active" : ""}
                onClick={() => setCategory(item)}
              >{item === "ALL" ? "All" : item === "EQUITY" ? "Stocks" : item}</button>
            ))}
          </div>
          <div className="terminal-watchlist-columns">
            <span>ASSET</span><span>PRICE / CHANGE</span>
          </div>
          <div className="terminal-asset-list">
            {filteredAssets.map(asset => (
              <div
                key={asset.ticker}
                className={`terminal-asset-row ${selectedTicker === asset.ticker ? "selected" : ""}`}
              >
                <button
                  type="button"
                  className="terminal-asset-select"
                  onClick={() => selectAsset(asset.ticker)}
                  aria-pressed={selectedTicker === asset.ticker}
                >
                  <span className="terminal-asset-name">
                    <strong>{asset.ticker}</strong><small>{asset.name}</small>
                  </span>
                  <MiniSparkline asset={asset} />
                  <span className="terminal-asset-price">
                    <strong>{formatCurrency(asset.price)}</strong>
                    <small className={asset.percentChange >= 0 ? "terminal-up" : "terminal-down"}>
                      {asset.percentChange >= 0 ? "+" : ""}{asset.percentChange}%
                    </small>
                  </span>
                </button>
                <button
                  className={`terminal-favorite ${favorites.includes(asset.ticker) ? "saved" : ""}`}
                  onClick={() => toggleFavorite(asset.ticker)}
                  type="button"
                  aria-label={`${favorites.includes(asset.ticker) ? "Remove" : "Add"} ${asset.ticker} ${favorites.includes(asset.ticker) ? "from" : "to"} favorites`}
                  aria-pressed={favorites.includes(asset.ticker)}
                ><Star size={13} fill={favorites.includes(asset.ticker) ? "currentColor" : "none"} /></button>
              </div>
            ))}
            {filteredAssets.length === 0 && (
              <div className="terminal-empty-small">No assets match your search.</div>
            )}
          </div>
          <div className="terminal-watchlist-foot"><span className="terminal-status-dot" /> Demo market universe · {assets.length} assets</div>
        </aside>

        <div className="terminal-center">
          <section className="terminal-panel terminal-chart-panel">
            <div className="terminal-chart-header">
              <div className="terminal-chart-title"><Activity size={15} /><strong>Price chart</strong><span>OHLCV</span></div>
              <div className="terminal-timeframes" aria-label="Chart timeframe">
                {timeframes.map(item => (
                  <button
                    key={item}
                    type="button"
                    className={timeframe === item ? "active" : ""}
                    onClick={() => selectTimeframe(item)}
                    aria-pressed={timeframe === item}
                  >{item}</button>
                ))}
              </div>
              <div className="terminal-chart-options">
                <label><input type="checkbox" checked={showVolume} onChange={event => setShowVolume(event.target.checked)} /> Volume</label>
                <details className="terminal-indicator-menu">
                  <summary>Indicators <ChevronDown size={13} /></summary>
                  <div className="terminal-indicator-options">
                    {[
                      ["sma", "Moving average (20)"],
                      ["ema", "Exponential average (20)"],
                      ["rsi", "RSI (14)"],
                      ["macd", "MACD (12, 26, 9)"],
                    ].map(([key, label]) => (
                      <label key={key}>
                        <input
                          type="checkbox"
                          checked={indicators[key]}
                          onChange={event => setIndicators(current => ({ ...current, [key]: event.target.checked }))}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </details>
              </div>
            </div>
            <CandleChart
              candles={candles}
              loading={chartLoading}
              indicators={indicators}
              showVolume={showVolume}
              timeframe={timeframe}
            />
            <TechnicalIndicatorPanel candles={candles} activeIndicators={indicators} />
            <div className="terminal-chart-caption"><span><i className="candle-up" /> Bullish</span><span><i className="candle-down" /> Bearish</span><span>Generated demo OHLCV · Crosshair and wheel zoom enabled</span></div>
          </section>

          <div className="terminal-lower-panels">
            <section className="terminal-panel terminal-depth-panel">
              <div className="terminal-panel-heading compact">
                <div><span className="terminal-kicker">ILLUSTRATIVE</span><h2>Order book</h2></div>
                <span className="terminal-simulated-tag">SIMULATED DEPTH</span>
              </div>
              <SimulatedOrderBook book={book} />
            </section>
            <section className="terminal-panel terminal-activity-panel">
              <div className="terminal-panel-heading compact">
                <div><span className="terminal-kicker">YOUR ACCOUNT</span><h2>Recent activity</h2></div>
                <Clock3 size={15} />
              </div>
              {terminal?.tradeHistory?.length ? (
                <div className="terminal-recent-trades">
                  {terminal.tradeHistory.slice(0, 5).map(trade => (
                    <div className="terminal-recent-row" key={trade.id}>
                      <span className={`terminal-activity-icon ${trade.side.toLowerCase()}`}>
                        {trade.side === "BUY" ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}
                      </span>
                      <span><strong>{trade.side} {trade.ticker}</strong><small>{formatDate(trade.timestamp)}</small></span>
                      <strong>{formatCurrency(trade.total)}</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="terminal-empty-small">Your completed simulated trades will appear here.</div>
              )}
            </section>
          </div>
        </div>

        <aside className="terminal-panel terminal-order-panel">
          <div className="terminal-panel-heading">
            <div><span className="terminal-kicker">VIRTUAL ORDER</span><h2>Order entry</h2></div>
            <span className="terminal-simulated-tag">PAPER</span>
          </div>
          <div className="terminal-order-symbol">
            <span>{selectedAsset?.ticker || "—"}</span>
            <strong>{formatCurrency(selectedAsset?.price)}</strong>
          </div>
          <div className="terminal-side-toggle" role="group" aria-label="Order side">
            <button type="button" className={side === "BUY" ? "buy active" : "buy"} onClick={() => setSide("BUY")}>Buy</button>
            <button type="button" className={side === "SELL" ? "sell active" : "sell"} onClick={() => setSide("SELL")}>Sell</button>
          </div>
          <div className="terminal-order-type" role="group" aria-label="Order type">
            {["MARKET", "LIMIT"].map(item => {
              const limitLocked = item === "LIMIT" && !canUseLimitOrders;
              return (
                <button
                  type="button"
                  key={item}
                  className={orderType === item ? "active" : ""}
                  onClick={() => {
                    if (limitLocked) {
                      setError("Limit orders require an Intermediate ($5/month) or Advanced ($10/month) plan.");
                      return;
                    }
                    setOrderType(item);
                    setLimitPrice(selectedAsset?.price?.toFixed(2) || "");
                  }}
                >
                  {item === "MARKET" ? "Market" : limitLocked ? "Limit (Intermediate+)" : "Limit"}
                </button>
              );
            })}
          </div>
          <form onSubmit={reviewOrder} className="terminal-order-form">
            <div className="terminal-field">
              <label htmlFor="terminal-asset">Asset</label>
              <select id="terminal-asset" value={selectedTicker} onChange={event => selectAsset(event.target.value)}>
                {assets.map(asset => <option value={asset.ticker} key={asset.ticker}>{asset.ticker} · {asset.name}</option>)}
              </select>
            </div>
            {orderType === "LIMIT" && (
              <div className="terminal-field">
                <label htmlFor="terminal-limit-price">Limit price (USD)</label>
                <input id="terminal-limit-price" type="number" step="0.0001" min="0.0001" value={limitPrice} onChange={event => setLimitPrice(event.target.value)} required />
              </div>
            )}
            <div className="terminal-field">
              <label htmlFor="terminal-quantity">Quantity</label>
              <div className="terminal-quantity-control">
                <button type="button" onClick={() => setQuantity(String(Math.max(0, enteredQuantity - 1)))} aria-label="Decrease quantity"><Minus size={13} /></button>
                <input id="terminal-quantity" type="number" min="0.000001" step="0.000001" value={quantity} onChange={event => setQuantity(event.target.value)} required />
                <button type="button" onClick={() => setQuantity(String((enteredQuantity || 0) + 1))} aria-label="Increase quantity"><Plus size={13} /></button>
              </div>
            </div>
            <div className="terminal-order-metrics">
              <div><span>Available cash</span><strong>{formatCurrency(account?.availableCash)}</strong></div>
              <div><span>Est. order value</span><strong>{formatCurrency(estimatedValue)}</strong></div>
              <div><span>Estimated fees</span><strong>{formatCurrency(0)}</strong></div>
              {orderType === "LIMIT" && side === "BUY" && (
                <div><span>Cash reserved if open</span><strong>{formatCurrency(estimatedValue)}</strong></div>
              )}
            </div>
            <button className={`terminal-submit-order ${side.toLowerCase()}`} disabled={busy || submitting || !selectedAsset} type="submit">
              {submitting ? <LoaderCircle className="terminal-spinner" size={15} /> : null}
              Review {side.toLowerCase()} order
            </button>
          </form>
          <div className="terminal-order-note"><CircleHelp size={13} /><span>Trades are simulated at demo prices. No real funds or brokerage orders are involved.</span></div>
        </aside>
      </div>

      <section className="terminal-panel terminal-portfolio-panel">
        <div className="terminal-portfolio-heading">
          <div><span className="terminal-kicker">ACCOUNT WORKSPACE</span><h2>Portfolio &amp; orders</h2></div>
          <div className="terminal-account-summary">
            <span>{numberOfPositions} open position{numberOfPositions === 1 ? "" : "s"}</span>
            <strong>{formatCurrency(account?.totalValue)}</strong>
            <small className={(account?.totalPnl || 0) >= 0 ? "terminal-up" : "terminal-down"}>
              {(account?.totalPnl || 0) >= 0 ? "+" : ""}{formatCurrency(account?.totalPnl)} overall
            </small>
          </div>
        </div>
        <div className="terminal-tabs" role="tablist" aria-label="Portfolio views">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={activeTab === key}
              className={activeTab === key ? "active" : ""}
              onClick={() => setActiveTab(key)}
            >{label}{key === "orders" && terminal?.openOrders?.length > 0 ? <span>{terminal.openOrders.length}</span> : null}</button>
          ))}
        </div>
        <div className="terminal-tab-content">
          {activeTab === "positions" && (
            <DataTable
              empty="No open positions yet. Select an asset and place a virtual buy order to practice."
              rows={terminal?.positions || []}
              columns={[
                { label: "Asset", render: row => <><strong>{row.asset.ticker}</strong><small className="terminal-cell-sub">{row.asset.name}</small></> },
                { label: "Quantity", render: row => formatQuantity(row.quantity) },
                { label: "Avg. entry", render: row => formatCurrency(row.averageEntryPrice) },
                { label: "Market price", render: row => formatCurrency(row.currentPrice) },
                { label: "Market value", render: row => formatCurrency(row.marketValue) },
                { label: "Unrealized P/L", render: row => <span className={row.unrealizedPnl >= 0 ? "terminal-up" : "terminal-down"}>{row.unrealizedPnl >= 0 ? "+" : ""}{formatCurrency(row.unrealizedPnl)} ({row.pnlPercent}%)</span> },
              ]}
            />
          )}
          {activeTab === "orders" && (
            <DataTable
              empty="No open orders. Limit orders that have not reached their simulated price appear here."
              rows={terminal?.openOrders || []}
              columns={[
                { label: "Reference", render: row => row.reference },
                { label: "Asset", render: row => row.ticker },
                { label: "Type", render: row => row.type },
                { label: "Side", render: row => <span className={row.side === "BUY" ? "terminal-up" : "terminal-down"}>{row.side}</span> },
                { label: "Limit price", render: row => formatCurrency(row.limitPrice) },
                { label: "Quantity", render: row => formatQuantity(row.quantity) },
                { label: "Status", render: row => <span className="terminal-status-pill">{row.status}</span> },
                { label: "Action", render: row => <button className="terminal-cancel-button" type="button" onClick={() => cancelOrder(row)}>Cancel</button> },
              ]}
            />
          )}
          {activeTab === "orderHistory" && (
            <DataTable
              empty="Completed and cancelled simulated orders will be listed here."
              rows={terminal?.orderHistory || []}
              columns={[
                { label: "Reference", render: row => row.reference },
                { label: "Asset", render: row => row.ticker },
                { label: "Type", render: row => row.type },
                { label: "Side", render: row => row.side },
                { label: "Price", render: row => formatCurrency(row.executionPrice || row.limitPrice) },
                { label: "Quantity", render: row => formatQuantity(row.filledQuantity || row.quantity) },
                { label: "Status", render: row => <span className={`terminal-status-pill ${row.status.toLowerCase()}`}>{row.status}</span> },
                { label: "Time", render: row => formatDate(row.filledAt || row.cancelledAt || row.createdAt) },
              ]}
            />
          )}
          {activeTab === "tradeHistory" && (
            <DataTable
              empty="Each simulated fill will be recorded here with its realized P/L."
              rows={terminal?.tradeHistory || []}
              columns={[
                { label: "Reference", render: row => row.reference },
                { label: "Asset", render: row => row.ticker },
                { label: "Side", render: row => <span className={row.side === "BUY" ? "terminal-up" : "terminal-down"}>{row.side}</span> },
                { label: "Quantity", render: row => formatQuantity(row.quantity) },
                { label: "Execution price", render: row => formatCurrency(row.price) },
                { label: "Value", render: row => formatCurrency(row.total) },
                { label: "Realized P/L", render: row => <span className={row.realizedPnl >= 0 ? "terminal-up" : "terminal-down"}>{row.realizedPnl >= 0 ? "+" : ""}{formatCurrency(row.realizedPnl)}</span> },
                { label: "Time", render: row => formatDate(row.timestamp) },
              ]}
            />
          )}
          {activeTab === "portfolio" && (
            <div className="terminal-portfolio-view">
              <div className="terminal-portfolio-metrics">
                <div><span>Starting virtual balance</span><strong>{formatCurrency(account?.startingBalance)}</strong></div>
                <div><span>Available cash</span><strong>{formatCurrency(account?.availableCash)}</strong></div>
                <div><span>Invested value</span><strong>{formatCurrency(account?.investedValue)}</strong></div>
                <div><span>Realized P/L</span><strong className={(account?.realizedPnl || 0) >= 0 ? "terminal-up" : "terminal-down"}>{formatCurrency(account?.realizedPnl)}</strong></div>
                <div><span>Unrealized P/L</span><strong className={(account?.unrealizedPnl || 0) >= 0 ? "terminal-up" : "terminal-down"}>{formatCurrency(account?.unrealizedPnl)}</strong></div>
                <div><span>Total virtual P/L</span><strong className={(account?.totalPnl || 0) >= 0 ? "terminal-up" : "terminal-down"}>{formatCurrency(account?.totalPnl)}</strong></div>
              </div>
              {portfolioChart.length > 1 ? (
                <div className="terminal-performance-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={portfolioChart}>
                      <defs><linearGradient id="portfolioTerminalFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#19e69a" stopOpacity={0.2} /><stop offset="100%" stopColor="#19e69a" stopOpacity={0} /></linearGradient></defs>
                      <CartesianGrid stroke="rgba(148, 163, 184, 0.08)" vertical={false} />
                      <XAxis dataKey="time" tickFormatter={value => new Date(value).toLocaleDateString()} />
                      <YAxis domain={["auto", "auto"]} tickFormatter={value => `$${Number(value).toLocaleString()}`} width={76} />
                      <Tooltip labelFormatter={value => formatDate(value)} formatter={value => [formatCurrency(value), "Portfolio value"]} contentStyle={{ background: "#102039", borderColor: "#24364d" }} />
                      <Area type="monotone" dataKey="value" stroke="#19e69a" fill="url(#portfolioTerminalFill)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="terminal-table-empty">Portfolio performance will build as your virtual orders fill. No historical performance is fabricated.</div>
              )}
            </div>
          )}
        </div>
      </section>

      <TradingAdvancedPanels activePlanCode={activePlanCode} assets={assets} />

      <details className="terminal-education">
        <summary><CircleHelp size={15} /> Trading concepts &amp; simulation help <ChevronDown size={14} /></summary>
        <div className="terminal-education-grid">
          <p><strong>Market order</strong> attempts an immediate simulated fill at the current demo quote. The final execution may differ from a displayed historical candle.</p>
          <p><strong>Limit order</strong> waits for the configured demo quote to reach your limit. Buy limits match at or below the limit; sell limits match at or above it. Matching is simulated.</p>
          <p><strong>Candlesticks &amp; volume</strong> show generated demo open, high, low, close, and volume values. They are educational illustrations, not live exchange data or forecasts.</p>
          <p><strong>Unrealized vs realized P/L</strong> unrealized P/L changes with the simulated mark while you hold an asset; realized P/L is recorded when a sell order fills. Neither represents real financial returns.</p>
          <p><strong>Indicators</strong> are calculations from the displayed sample candles. No technical indicator or chart pattern guarantees future price movement.</p>
          <p><strong>Fees</strong> are set to zero in this paper-trading exercise. Virtual funds cannot be deposited, withdrawn, or converted to real currency.</p>
        </div>
      </details>

      {busy && (
        <div className="terminal-initial-loading" aria-live="polite">
          <LoaderCircle className="terminal-spinner" size={16} /> Connecting virtual account…
        </div>
      )}
      {toast && (
        <div className="terminal-toast" role="status">
          <Check size={16} /> {toast}
          <button type="button" onClick={() => setToast("")} aria-label="Dismiss notification"><X size={14} /></button>
        </div>
      )}
      {confirmationOpen && pendingOrder && (
        <div className="terminal-dialog-backdrop" onMouseDown={event => {
          if (event.target === event.currentTarget && !submitting) setConfirmationOpen(false);
        }}>
          <section
            className="terminal-confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="terminal-confirm-title"
          >
            <div className="terminal-dialog-heading">
              <div><span className="terminal-kicker">SIMULATION ONLY</span><h2 id="terminal-confirm-title">Confirm {pendingOrder.side.toLowerCase()} order</h2></div>
              <button type="button" onClick={() => setConfirmationOpen(false)} disabled={submitting} aria-label="Close confirmation"><X size={17} /></button>
            </div>
            <p>This creates a virtual order only. It will not contact a broker or move real money.</p>
            <div className="terminal-confirm-details">
              <div><span>Asset</span><strong>{pendingOrder.ticker} · {selectedAsset?.name}</strong></div>
              <div><span>Side / type</span><strong>{pendingOrder.side} · {pendingOrder.type}</strong></div>
              <div><span>Quantity</span><strong>{formatQuantity(pendingOrder.quantity)}</strong></div>
              {pendingOrder.type === "LIMIT" && <div><span>Limit price</span><strong>{formatCurrency(pendingOrder.limitPrice)}</strong></div>}
              <div><span>Estimated value</span><strong>{formatCurrency(pendingOrder.quantity * (pendingOrder.limitPrice || selectedAsset?.price))}</strong></div>
              <div><span>Estimated fees</span><strong>{formatCurrency(0)}</strong></div>
            </div>
            <div className="terminal-dialog-actions">
              <button type="button" className="terminal-dialog-cancel" onClick={() => setConfirmationOpen(false)} disabled={submitting}>Go back</button>
              <button type="button" className={`terminal-submit-order ${pendingOrder.side.toLowerCase()}`} onClick={placeOrder} disabled={submitting}>
                {submitting ? <LoaderCircle className="terminal-spinner" size={15} /> : null}
                Confirm virtual order
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}

function InfoIcon() {
  return <CircleHelp size={13} aria-hidden="true" />;
}
