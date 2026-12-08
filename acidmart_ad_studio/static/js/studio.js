(() => {
  const root = document.getElementById("workspace-root");
  const titleEl = document.getElementById("topbar-title");
  const nav = document.getElementById("studio-nav");
  let activeChart = null;

  function escHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  async function api(path, opts = {}) {
    const res = await fetch(path, opts);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data;
  }

  async function renderDashboard() {
    titleEl.textContent = "Overview Dashboard";
    const data = await api("/api/dashboard");
    root.innerHTML = `
      <div class="kpi-grid">
        <div class="panel"><div class="kpi-label">Products</div><div class="kpi-value">${escHtml(data.total_products)}</div></div>
        <div class="panel"><div class="kpi-label">Projects</div><div class="kpi-value">${escHtml(data.total_projects)}</div></div>
        <div class="panel"><div class="kpi-label">Image / Video Ads</div><div class="kpi-value">${escHtml(data.image_ads_generated)} / ${escHtml(data.video_ads_generated)}</div></div>
        <div class="panel"><div class="kpi-label">Campaigns</div><div class="kpi-value">${escHtml(data.campaigns_created)}</div></div>
        <div class="panel"><div class="kpi-label">Impressions</div><div class="kpi-value">${escHtml(Number(data.total_impressions || 0).toLocaleString())}</div></div>
        <div class="panel"><div class="kpi-label">Avg CTR / Conv</div><div class="kpi-value">${escHtml(data.avg_ctr)}% / ${escHtml(data.total_conversions)}</div></div>
      </div>
      <div class="panel">
        <h3 style="margin:0 0 12px 0;font-size:15px;">Performance Trend (Manual / Logged Records)</h3>
        <canvas id="flaskPerfChart" height="90"></canvas>
      </div>
      <div class="panel">
        <h3 style="margin:0 0 12px 0;font-size:15px;">Recent Campaigns</h3>
        <table>
          <thead><tr><th>Campaign</th><th>Platform</th><th>Status</th><th>Origin</th><th class="num">Budget</th></tr></thead>
          <tbody>
            ${data.recent_campaigns.map(c => `<tr><td>${escHtml(c.campaign_name)}</td><td>${escHtml(c.platform)}</td><td>${escHtml(c.status)}</td><td>${escHtml(c.data_origin)}</td><td class="num">$${Number(c.budget).toFixed(2)}</td></tr>`).join("")}
          </tbody>
        </table>
      </div>
    `;
    const ctx = document.getElementById("flaskPerfChart");
    if (ctx && window.Chart) {
      if (activeChart) activeChart.destroy();
      activeChart = new window.Chart(ctx, {
        type: "bar",
        data: {
          labels: data.records.map(r => `${r.recorded_date} · ${r.creative_name}`),
          datasets: [
            { label: "Clicks", data: data.records.map(r => r.clicks), backgroundColor: "#B6FF00" },
            { label: "Purchases", data: data.records.map(r => r.purchases), backgroundColor: "#FFFFFF" },
          ],
        },
        options: {
          plugins: { legend: { labels: { color: "#FFFFFF" } } },
          scales: {
            x: { ticks: { color: "#888888" }, grid: { color: "#262626" } },
            y: { ticks: { color: "#888888" }, grid: { color: "#262626" } },
          },
        },
      });
    }
  }

  async function renderGenericTable(endpoint, heading, columns) {
    titleEl.textContent = heading;
    const rows = await api(endpoint);
    const items = Array.isArray(rows) ? rows : (rows.records || []);
    root.innerHTML = `
      <div class="panel">
        <h3 style="margin:0 0 14px 0;">${escHtml(heading)}</h3>
        <table>
          <thead><tr>${columns.map(c => `<th>${escHtml(c.label)}</th>`).join("")}</tr></thead>
          <tbody>
            ${items.map(r => `<tr>${columns.map(c => `<td>${escHtml(r[c.key] ?? "")}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  async function loadView(view) {
    if (view === "dashboard") return renderDashboard();
    if (view === "products") return renderGenericTable("/api/products", "Product Library", [
      { key: "name", label: "Product" },
      { key: "clothing_type", label: "Type" },
      { key: "selling_price", label: "Price" },
      { key: "production_cost", label: "Cost" },
      { key: "profit_margin", label: "Margin %" },
    ]);
    if (view === "campaigns") return renderGenericTable("/api/campaigns", "Campaign Planner", [
      { key: "campaign_name", label: "Campaign" },
      { key: "platform", label: "Platform" },
      { key: "status", label: "Status" },
      { key: "budget", label: "Budget" },
    ]);
    if (view === "ab-tracker") return renderGenericTable("/api/ab-tracker", "A/B Test Tracker", [
      { key: "creative_name", label: "Creative" },
      { key: "impressions", label: "Impressions" },
      { key: "clicks", label: "Clicks" },
      { key: "purchases", label: "Purchases" },
      { key: "revenue", label: "Revenue" },
    ]);
    if (view === "calendar") return renderGenericTable("/api/calendar", "Campaign Calendar", [
      { key: "scheduled_date", label: "Date" },
      { key: "title", label: "Title" },
      { key: "entry_type", label: "Type" },
      { key: "progress_status", label: "Status" },
    ]);
    if (view === "audiences") return renderGenericTable("/api/audiences", "Audience Intelligence", [
      { key: "persona_name", label: "Persona" },
      { key: "age_range", label: "Age" },
      { key: "geographic_market", label: "Market" },
      { key: "data_origin", label: "Origin" },
    ]);
    if (view === "mockups") return renderGenericTable("/api/mockups", "Mockup Studio Archive", [
      { key: "title", label: "Project" },
      { key: "garment_type", label: "Garment" },
      { key: "scene_style", label: "Scene" },
      { key: "representation_notice", label: "Notice" },
    ]);
    if (view === "seo") return renderGenericTable("/api/seo", "SEO & Keyword Intelligence", [
      { key: "seo_title", label: "SEO Title" },
      { key: "hashtags", label: "Hashtags" },
      { key: "metrics_status", label: "Metrics Status" },
    ]);
    if (view === "retargeting") return renderGenericTable("/api/retargeting", "Retargeting Planner", [
      { key: "campaign_name", label: "Campaign" },
      { key: "audience_segment", label: "Segment" },
      { key: "platform", label: "Platform" },
      { key: "integration_verified", label: "Verified" },
    ]);
    if (view === "trends") return renderGenericTable("/api/trends", "Streetwear Trend Radar", [
      { key: "category", label: "Category" },
      { key: "theme_name", label: "Theme" },
      { key: "acidmart_concept", label: "ACIDMART Concept" },
      { key: "data_origin", label: "Origin" },
    ]);
    if (view === "social-content") return renderGenericTable("/api/social-content", "Social Content Factory", [
      { key: "platform", label: "Platform" },
      { key: "content_type", label: "Format" },
      { key: "headline", label: "Headline" },
      { key: "status", label: "Status" },
    ]);
    if (view === "funnel") return renderGenericTable("/api/funnel", "Sales Funnel Intelligence", [
      { key: "campaign_name", label: "Campaign" },
      { key: "impressions", label: "Impressions" },
      { key: "clicks", label: "Clicks" },
      { key: "add_to_cart", label: "ATC" },
      { key: "purchases", label: "Purchases" },
    ]);
    if (view === "brand-checker") return renderGenericTable("/api/brand-checker", "Brand Consistency Checker", [
      { key: "creative_title", label: "Creative" },
      { key: "total_score", label: "Score /100" },
      { key: "cta_text", label: "CTA" },
      { key: "created_at", label: "Audited" },
    ]);
    if (view === "forecasting") return renderGenericTable("/api/forecasting", "Revenue Forecasting Archive", [
      { key: "forecast_name", label: "Forecast" },
      { key: "selling_price", label: "Price" },
      { key: "production_cost", label: "Cost" },
      { key: "ad_budget", label: "Ad Budget" },
    ]);
    if (view === "strategist") return renderGenericTable("/api/strategist", "ACID Marketing Strategist Log", [
      { key: "question", label: "Question" },
      { key: "answer_summary", label: "Grounded Summary" },
      { key: "created_at", label: "Timestamp" },
    ]);
    if (view === "launch-simulator") return renderGenericTable("/api/launch-simulator", "Launch Simulator Archive", [
      { key: "collection_name", label: "Collection" },
      { key: "product_name", label: "Product" },
      { key: "marketing_budget", label: "Budget" },
      { key: "launch_date", label: "Launch Date" },
    ]);
    if (view === "pricing-lab") return renderGenericTable("/api/pricing-lab", "Offer & Pricing Lab Scenarios", [
      { key: "scenario_name", label: "Scenario" },
      { key: "proposed_selling_price", label: "Price" },
      { key: "discount_pct", label: "Discount %" },
      { key: "bundle_price", label: "Bundle $" },
    ]);
    if (view === "creative-autopilot") return renderGenericTable("/api/autopilot", "Creative Autopilot Packages", [
      { key: "platform", label: "Platform" },
      { key: "tone", label: "Tone" },
      { key: "headline", label: "Headline" },
      { key: "cta_text", label: "CTA" },
    ]);
    if (view === "landing-page") return renderGenericTable("/api/landing-page", "Landing Page Audits", [
      { key: "manual_title", label: "Title" },
      { key: "page_url", label: "URL" },
      { key: "conversion_score", label: "Score" },
      { key: "fetch_status", label: "Fetch Status" },
    ]);
    if (view === "ad-fatigue") {
      titleEl.textContent = "Ad Fatigue Detector";
      const data = await api("/api/fatigue");
      const items = data.report?.creatives || [];
      root.innerHTML = `<div class="panel"><h3>Ad Fatigue Telemetry</h3><table><thead><tr><th>Creative</th><th>Status</th><th>Periods</th><th>Total Impr.</th></tr></thead><tbody>${items.map(c => `<tr><td>${escHtml(c.creative_name)}</td><td>${escHtml(c.status)}</td><td>${escHtml(c.periods_count)}</td><td>${escHtml(c.total_impressions)}</td></tr>`).join("")}</tbody></table></div>`;
      return;
    }
    if (view === "review-intel") return renderGenericTable("/api/reviews", "Customer Review Intelligence", [
      { key: "report_title", label: "Audit Title" },
      { key: "source_type", label: "Source" },
      { key: "review_count", label: "Reviews" },
      { key: "created_at", label: "Date" },
    ]);
    if (view === "influencers") return renderGenericTable("/api/influencers", "Influencer Collaborations", [
      { key: "creator_name", label: "Creator" },
      { key: "platform", label: "Platform" },
      { key: "campaign_status", label: "Stage" },
      { key: "revenue", label: "Revenue" },
      { key: "commission_owed", label: "Commission" },
    ]);
    if (view === "attribution") {
      titleEl.textContent = "Campaign Attribution Intelligence";
      const data = await api("/api/attribution");
      const items = data.records || [];
      root.innerHTML = `<div class="panel"><h3>Attribution Records (${escHtml(items.length)})</h3><table><thead><tr><th>Platform</th><th>Campaign</th><th>Source</th><th>Visits</th><th>Purchases</th><th>Revenue</th></tr></thead><tbody>${items.map(r => `<tr><td>${escHtml(r.platform)}</td><td>${escHtml(r.campaign_name)}</td><td>${escHtml(r.data_source)}</td><td>${escHtml(r.website_visits)}</td><td>${escHtml(r.purchases)}</td><td>$${Number(r.revenue).toFixed(2)}</td></tr>`).join("")}</tbody></table></div>`;
      return;
    }
    if (view === "command-centre") {
      titleEl.textContent = "ACIDMART Business Command Centre";
      const cmd = await api("/api/command-centre");
      root.innerHTML = `<div class="kpi-grid"><div class="panel"><div class="kpi-label">Products</div><div class="kpi-value">${escHtml(cmd.kpis.total_products)}</div></div><div class="panel"><div class="kpi-label">Assets</div><div class="kpi-value">${escHtml(cmd.kpis.total_creative_assets)}</div></div><div class="panel"><div class="kpi-label">Recorded Ad Spend</div><div class="kpi-value">$${escHtml(cmd.kpis.total_ad_expenditure)}</div></div><div class="panel"><div class="kpi-label">Recorded Revenue</div><div class="kpi-value">$${escHtml(cmd.kpis.total_recorded_revenue)}</div></div></div>`;
      return;
    }
    if (view === "orders") return renderGenericTable("/api/orders", "E-Commerce Order Management", [
      { key: "order_number", label: "Order #" },
      { key: "order_date", label: "Date" },
      { key: "customer_name", label: "Customer" },
      { key: "total_amount", label: "Total $" },
      { key: "net_profit", label: "Profit $" },
      { key: "order_status", label: "Order Status" },
      { key: "fulfilment_status", label: "Fulfilment" },
    ]);
    if (view === "crm") return renderGenericTable("/api/customers", "Customer Relationship Management", [
      { key: "customer_name", label: "Name" },
      { key: "email", label: "Email" },
      { key: "segment", label: "Segment" },
      { key: "order_count", label: "Orders" },
      { key: "total_spend", label: "Spend $" },
      { key: "last_purchase_date", label: "Last Order" },
    ]);
    if (view === "retention") return renderGenericTable("/api/retention", "Customer Retention Engine", [
      { key: "campaign_name", label: "Campaign" },
      { key: "campaign_type", label: "Type" },
      { key: "target_segment", label: "Segment" },
      { key: "status", label: "Status" },
      { key: "scheduled_date", label: "Scheduled" },
    ]);
    if (view === "email-studio") {
      titleEl.textContent = "Email Marketing Studio";
      const data = await api("/api/email");
      const items = data.campaigns || [];
      root.innerHTML = `<div class="panel"><h3>Email Campaigns (${escHtml(data.consented_count)} Consented Subscribers)</h3><table><thead><tr><th>Campaign</th><th>Segment</th><th>Subject</th><th>Status</th><th>Scheduled</th></tr></thead><tbody>${items.map(c => `<tr><td>${escHtml(c.campaign_name)}</td><td>${escHtml(c.target_segment)}</td><td>${escHtml(c.subject_line)}</td><td>${escHtml(c.status)}</td><td>${escHtml(c.scheduled_for)}</td></tr>`).join("")}</tbody></table></div>`;
      return;
    }
    if (view === "workflows") {
      titleEl.textContent = "Automated Business Workflows";
      const data = await api("/api/workflows");
      const items = data.workflows || [];
      root.innerHTML = `<div class="panel"><h3>Workflow Rules & Execution Queue (${escHtml((data.executions || []).length)} logs)</h3><table><thead><tr><th>Workflow</th><th>Trigger</th><th>Action</th><th>Approval</th><th>Enabled</th></tr></thead><tbody>${items.map(w => `<tr><td>${escHtml(w.workflow_name)}</td><td>${escHtml(w.trigger_event)}</td><td>${escHtml(w.action_type)}</td><td>${w.requires_approval ? "Manual Gate" : "Auto"}</td><td>${w.is_enabled ? "Active" : "Paused"}</td></tr>`).join("")}</tbody></table></div>`;
      return;
    }
    if (view === "launch-manager") return renderGenericTable("/api/launches", "Collection Launch Manager", [
      { key: "collection_name", label: "Collection" },
      { key: "launch_date", label: "Launch Date" },
      { key: "readiness_score", label: "Readiness %" },
      { key: "actual_units", label: "Units" },
      { key: "actual_revenue", label: "Revenue $" },
      { key: "status", label: "Status" },
    ]);
    if (view === "support-desk") {
      titleEl.textContent = "Customer Support Intelligence";
      const data = await api("/api/support");
      const items = data.tickets || [];
      root.innerHTML = `<div class="panel"><h3>Support Tickets</h3><table><thead><tr><th>Ticket #</th><th>Order #</th><th>Category</th><th>Subject</th><th>Status</th><th>CSAT</th></tr></thead><tbody>${items.map(t => `<tr><td>${escHtml(t.ticket_number)}</td><td>${escHtml(t.order_number)}</td><td>${escHtml(t.category)}</td><td>${escHtml(t.subject)}</td><td>${escHtml(t.resolution_status)}</td><td>${escHtml(t.satisfaction_rating ?? "-")}</td></tr>`).join("")}</tbody></table></div>`;
      return;
    }
    if (view === "growth-intel") {
      titleEl.textContent = "Business Growth Intelligence";
      const g = await api("/api/growth-intel");
      const m = g.actual_metrics || {};
      root.innerHTML = `<div class="kpi-grid"><div class="panel"><div class="kpi-label">Orders</div><div class="kpi-value">${escHtml(m.total_orders)}</div></div><div class="panel"><div class="kpi-label">Order Revenue</div><div class="kpi-value">$${escHtml(m.recorded_order_revenue)}</div></div><div class="panel"><div class="kpi-label">Avg Order Value</div><div class="kpi-value">$${escHtml(m.average_order_value)}</div></div><div class="panel"><div class="kpi-label">Repeat Rate</div><div class="kpi-value">${escHtml(m.repeat_purchase_rate_pct)}%</div></div></div><div class="panel"><h3>Growth Status: ${escHtml(m.growth_status)}</h3><p>${escHtml(g.data_transparency_note)}</p></div>`;
      return;
    }
    if (view === "integrations") {
      titleEl.textContent = "Integrations & Backup Centre";
      const data = await api("/api/integrations");
      const conns = data.connections || [];
      root.innerHTML = `<div class="panel"><h3>Connectors</h3><table><thead><tr><th>Provider</th><th>Status</th><th>Permissions / Scope</th><th>Last Sync</th></tr></thead><tbody>${conns.map(c => `<tr><td>${escHtml(c.provider_name)}</td><td>${escHtml(c.connection_status)}</td><td>${escHtml(c.permissions_scope)}</td><td>${escHtml(c.last_sync_at || "Never")}</td></tr>`).join("")}</tbody></table></div>`;
      return;
    }
    return renderDashboard();
  }

  nav?.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-view]");
    if (!btn) return;
    nav.querySelectorAll("button").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    loadView(btn.dataset.view).catch(err => {
      root.innerHTML = `<div class="panel">${escHtml(err.message)}</div>`;
    });
  });

  document.getElementById("backup-db-btn")?.addEventListener("click", () => {
    window.location.href = "/api/database/backup";
  });
  document.getElementById("quick-refresh-btn")?.addEventListener("click", () => {
    const active = nav.querySelector("button.active");
    loadView(active?.dataset.view || "dashboard");
  });

  loadView("dashboard");
})();
