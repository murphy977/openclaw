import { html, nothing } from "lit";
import type { Tab } from "../navigation.ts";
import { formatPresenceAge, formatPresenceSummary } from "../presenter.ts";
import type { CostUsageSummary, PresenceEntry } from "../types.ts";

export type HubProps = {
  connected: boolean;
  gatewayUrl: string;
  presenceEntries: PresenceEntry[];
  sessionsCount: number | null;
  usageCostSummary: CostUsageSummary | null;
  lastError: string | null;
  onConnect: () => void;
  onNavigate: (tab: Tab) => void;
};

type DeploymentCard = {
  eyebrow: string;
  title: string;
  description: string;
  bullets: string[];
  primaryLabel: string;
  secondaryLabel: string;
  onPrimary: () => void;
  onSecondary: () => void;
};

function formatCompactNumber(value: number | null | undefined): string {
  if (value == null) {
    return "n/a";
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}K`;
  }
  return String(value);
}

function formatCurrency(value: number | null | undefined): string {
  if (value == null) {
    return "Pending";
  }
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value < 10 ? 2 : 0,
  }).format(value);
}

function inferPrimaryHost(gatewayUrl: string): string {
  const raw = gatewayUrl.trim();
  if (!raw) {
    return "Not configured";
  }
  try {
    return new URL(raw.replace(/^ws/i, "http")).host;
  } catch {
    return raw;
  }
}

function renderMetric(label: string, value: string, tone: "default" | "ok" | "warn" = "default") {
  return html`
    <div class="hub-metric">
      <div class="hub-metric__label">${label}</div>
      <div class="hub-metric__value ${tone !== "default" ? `hub-metric__value--${tone}` : ""}">
        ${value}
      </div>
    </div>
  `;
}

function renderDeploymentCard(card: DeploymentCard) {
  return html`
    <article class="hub-deploy-card">
      <div class="hub-deploy-card__eyebrow">${card.eyebrow}</div>
      <div class="hub-deploy-card__title">${card.title}</div>
      <div class="hub-deploy-card__description">${card.description}</div>
      <div class="hub-bullet-list">
        ${card.bullets.map((bullet) => html`<div class="hub-bullet-list__item">${bullet}</div>`)}
      </div>
      <div class="hub-actions">
        <button class="btn primary" @click=${card.onPrimary}>${card.primaryLabel}</button>
        <button class="btn" @click=${card.onSecondary}>${card.secondaryLabel}</button>
      </div>
    </article>
  `;
}

function renderInstanceRow(entry: PresenceEntry) {
  return html`
    <div class="hub-instance">
      <div>
        <div class="hub-instance__title">${entry.host ?? "unknown host"}</div>
        <div class="hub-instance__sub">${formatPresenceSummary(entry)}</div>
      </div>
      <div class="hub-instance__meta">
        <div>${formatPresenceAge(entry)}</div>
        <div class="hub-instance__sub">${entry.reason ?? "healthy"}</div>
      </div>
    </div>
  `;
}

export function renderHub(props: HubProps) {
  const totalTokens = props.usageCostSummary?.totals.totalTokens ?? null;
  const totalCost = props.usageCostSummary?.totals.totalCost ?? null;
  const recentInstances = props.presenceEntries.slice(0, 3);
  const primaryHost = inferPrimaryHost(props.gatewayUrl);

  const deploymentCards: DeploymentCard[] = [
    {
      eyebrow: "Local Deployment",
      title: "Keep OpenClaw close to the operator",
      description:
        "Use local install flows for private data, faster iteration, and direct gateway access on the same machine.",
      bullets: [
        "Best for dev environments and self-hosted personal use",
        "Connects directly to the local gateway and existing Web Control",
        "Use current config and channels without waiting for cloud provisioning",
      ],
      primaryLabel: "Connect Local Gateway",
      secondaryLabel: "Review Access Settings",
      onPrimary: props.connected ? () => props.onNavigate("overview") : props.onConnect,
      onSecondary: () => props.onNavigate("overview"),
    },
    {
      eyebrow: "Cloud Deployment",
      title: "Spin up managed instances for end users",
      description:
        "Provision a dedicated runtime per customer, then keep API billing and operational controls in your own layer.",
      bullets: [
        "Dedicated instance per customer with centralized API charging",
        "Status, restart, and lifecycle actions should live on the instance surface",
        "Embed Web Control inside your app shell instead of rebuilding the console",
      ],
      primaryLabel: "Open Instances",
      secondaryLabel: "Inspect Usage",
      onPrimary: () => props.onNavigate("instances"),
      onSecondary: () => props.onNavigate("usage"),
    },
  ];

  return html`
    <section class="hub-grid">
      <article class="hub-hero">
        <div class="hub-hero__content">
          <div class="hub-hero__eyebrow">OpenClaw Deployment Hub</div>
          <h2 class="hub-hero__title">A front-end shell for deployment, billing, and Web Control.</h2>
          <p class="hub-hero__text">
            This draft keeps OpenClaw's native control surfaces intact and adds the commercial layer
            around them: local install, cloud instance management, and API usage visibility.
          </p>
          <div class="hub-actions">
            <button class="btn primary" @click=${() => props.onNavigate("chat")}>Open Web Control</button>
            <button class="btn" @click=${() => props.onNavigate("usage")}>View API Usage</button>
          </div>
        </div>
        <div class="hub-hero__panel">
          <div class="hub-hero__panel-label">Current target</div>
          <div class="hub-hero__panel-value">${primaryHost}</div>
          <div class="hub-chip-row">
            <span class="pill">
              <span class="statusDot ${props.connected ? "ok" : ""}"></span>
              ${props.connected ? "Gateway connected" : "Gateway offline"}
            </span>
            <span class="pill">${recentInstances.length} active endpoints</span>
            <span class="pill">${formatCompactNumber(props.sessionsCount)} sessions</span>
          </div>
          ${
            props.lastError
              ? html`<div class="callout danger" style="margin-top: 14px;">${props.lastError}</div>`
              : nothing
          }
        </div>
      </article>

      <section class="hub-deploy-grid">
        ${deploymentCards.map((card) => renderDeploymentCard(card))}
      </section>

      <section class="hub-metrics-grid">
        ${renderMetric("Tracked tokens", formatCompactNumber(totalTokens))}
        ${renderMetric("Tracked spend", formatCurrency(totalCost), totalCost ? "warn" : "default")}
        ${renderMetric("Connected instances", String(props.presenceEntries.length), props.connected ? "ok" : "default")}
        ${renderMetric("Gateway mode", props.connected ? "Live" : "Needs connect")}
      </section>

      <section class="hub-split-grid">
        <article class="card hub-panel">
          <div class="card-title">Recent instances</div>
          <div class="card-sub">This should become the user's operating surface for cloud lifecycle actions.</div>
          <div class="hub-instance-list">
            ${
              recentInstances.length > 0
                ? recentInstances.map((entry) => renderInstanceRow(entry))
                : html`
                    <div class="hub-empty">
                      No instances reported yet. For the hosted product, this block should list each customer runtime
                      with restart, suspend, and console actions.
                    </div>
                  `
            }
          </div>
          <div class="hub-actions hub-actions--inline">
            <button class="btn" @click=${() => props.onNavigate("instances")}>Open Instance View</button>
          </div>
        </article>

        <article class="card hub-panel">
          <div class="card-title">Embedded control strategy</div>
          <div class="card-sub">Use your product shell for navigation and billing, then let OpenClaw run the actual control experience.</div>
          <div class="hub-stack">
            <div class="hub-stack__item">
              <div class="hub-stack__step">1</div>
              <div>
                <div class="hub-stack__title">Select environment</div>
                <div class="hub-stack__text">Make "Local" vs "Cloud" visible in the global header at all times.</div>
              </div>
            </div>
            <div class="hub-stack__item">
              <div class="hub-stack__step">2</div>
              <div>
                <div class="hub-stack__title">Open Web Control</div>
                <div class="hub-stack__text">Launch the existing control UI in a webview or iframe with a short-lived signed URL.</div>
              </div>
            </div>
            <div class="hub-stack__item">
              <div class="hub-stack__step">3</div>
              <div>
                <div class="hub-stack__title">Surface spend and health</div>
                <div class="hub-stack__text">Keep balance, instance status, and restart actions in your shell bar above the embedded console.</div>
              </div>
            </div>
          </div>
          <div class="hub-actions hub-actions--inline">
            <button class="btn primary" @click=${() => props.onNavigate("overview")}>Open Gateway Access</button>
            <button class="btn" @click=${() => props.onNavigate("channels")}>Review Channels</button>
          </div>
        </article>
      </section>
    </section>
  `;
}
