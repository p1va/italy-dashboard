const stackTintPalette = [
  "rgba(255, 255, 255, 0.2)",
  "rgba(255, 255, 255, 0.18)",
  "rgba(255, 255, 255, 0.16)",
  "rgba(255, 255, 255, 0.22)",
  "rgba(255, 255, 255, 0.19)",
  "rgba(255, 255, 255, 0.17)"
];

const sankeyTintPalette = [
  "rgba(255, 255, 255, 0.62)",
  "rgba(255, 255, 255, 0.58)",
  "rgba(255, 255, 255, 0.54)",
  "rgba(255, 255, 255, 0.6)",
  "rgba(255, 255, 255, 0.56)",
  "rgba(255, 255, 255, 0.52)"
];

const sankeyMonoStroke = "rgba(255, 255, 255, 0.9)";

const formatNumberWithSpaces = (value, maximumFractionDigits = 0) =>
  new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits
  })
    .format(value)
    .replace(/\u202f|\u00a0/g, " ");

const formatBn = (value, maximumFractionDigits = 0) =>
  Number.isFinite(value) ? `${formatNumberWithSpaces(value, maximumFractionDigits)} €` : "n.d.";

const formatPct = (value) =>
  Number.isFinite(value)
    ? `${new Intl.NumberFormat("it-IT", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1
      }).format(value * 100)}%`
    : "n.d.";

const extractEmoji = (label) => {
  const match = String(label || "").match(/(\p{Extended_Pictographic}|\p{Emoji_Presentation})+/u);
  return match ? match[0] : "•";
};

const cleanLabel = (label) =>
  String(label || "")
    .replace(/^[\s\u2500-\u257f└─]+/, "")
    .trim();

let tooltipEl;

function getTooltipEl() {
  if (tooltipEl) return tooltipEl;
  const el = document.createElement("div");
  el.className = "dashboard-tooltip";
  document.body.appendChild(el);
  tooltipEl = el;
  return tooltipEl;
}

function moveTooltip(event) {
  const el = getTooltipEl();
  const offset = 12;
  const maxLeft = window.innerWidth - el.offsetWidth - 8;
  const maxTop = window.innerHeight - el.offsetHeight - 8;
  const left = Math.max(8, Math.min(maxLeft, event.clientX + offset));
  const top = Math.max(8, Math.min(maxTop, event.clientY + offset));
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
}

function showTooltip(event, entry) {
  const el = getTooltipEl();
  const emoji = extractEmoji(entry.label || "");
  const name = String(entry.label || "")
    .replace(/^(\p{Extended_Pictographic}|\p{Emoji_Presentation}|\s)+/u, "")
    .trim();

  const valueText = Number.isFinite(entry.valueBn)
    ? formatBn(entry.valueBn, entry.valueDigits ?? 0)
    : "n.d.";
  const shareText = Number.isFinite(entry.share) ? formatPct(entry.share) : "n.d.";

  el.innerHTML = `
    <p class="tooltip-icon">${emoji}</p>
    <p class="tooltip-name">${name || entry.label || "Dato"}</p>
    <p class="tooltip-value">${valueText} · ${shareText}</p>
  `;

  el.classList.add("visible");
  moveTooltip(event);
}

function hideTooltip() {
  if (!tooltipEl) return;
  tooltipEl.classList.remove("visible");
}

function bindTooltipHandlers(target, entry) {
  target.addEventListener("mouseenter", (event) => showTooltip(event, entry));
  target.addEventListener("mousemove", moveTooltip);
  target.addEventListener("mouseleave", hideTooltip);
  target.addEventListener("touchstart", (event) => {
    const touch = event.touches?.[0];
    if (!touch) return;
    showTooltip(
      {
        clientX: touch.clientX,
        clientY: touch.clientY
      },
      entry
    );
  });
}

function createSegment(entry) {
  const tooltipText = `${entry.label}: ${formatBn(entry.valueBn)} (${formatPct(entry.share)})`;

  const segment = document.createElement("div");
  segment.className = "stack-segment";
  segment.style.width = `${Math.max(0, (entry.share || 0) * 100)}%`;
  segment.style.background = entry.color || stackTintPalette[0];
  segment.setAttribute("role", "button");
  segment.setAttribute("aria-label", tooltipText);

  const content = document.createElement("span");
  content.className = "segment-content";

  if (entry.barText) {
    content.textContent = entry.barText;
    segment.appendChild(content);
    bindTooltipHandlers(segment, entry);
    return segment;
  }

  const emoji = extractEmoji(entry.label);
  const plainLabel = cleanLabel(entry.label).replace(
    /^(\p{Extended_Pictographic}|\p{Emoji_Presentation}|\s)+/u,
    ""
  ).trim();
  const share = entry.share ?? 0;

  if (entry.preferTextOnWide) {
    const minShareForText = Number.isFinite(entry.minShareForText) ? entry.minShareForText : 0.14;
    content.textContent = share >= minShareForText ? plainLabel || emoji : emoji;
    segment.appendChild(content);
    bindTooltipHandlers(segment, entry);
    return segment;
  }

  if (entry.forceEmoji || !Number.isFinite(entry.valueBn)) {
    content.textContent = emoji;
  } else if (share >= 0.22) {
    content.textContent = `${emoji} ${formatBn(entry.valueBn)}`;
  } else {
    content.textContent = emoji;
  }

  segment.appendChild(content);
  bindTooltipHandlers(segment, entry);
  return segment;
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
  return el;
}

function getEconomicView(data) {
  return data?.views?.economic_spending;
}

function getFunctionalView(data) {
  return data?.views?.functional_spending;
}

function getDebtStock(data) {
  return data?.debt_stock;
}

function getGdpContext(data) {
  return data?.gdp_context;
}

function estimateNominalGdp(data) {
  const explicit = getGdpContext(data)?.nominal_bn;
  if (Number.isFinite(explicit) && explicit > 0) return explicit;

  const spending = getEconomicView(data)?.totals?.spending_total?.value;
  const spendingPct = getFunctionalView(data)?.totals?.spending_total_pct_gdp?.value;

  if (Number.isFinite(spending) && Number.isFinite(spendingPct) && spendingPct > 0) {
    return spending / spendingPct;
  }

  return null;
}

function getEconomicInterestBn(data) {
  const items = getEconomicView(data)?.items;
  if (!Array.isArray(items)) return null;
  const interest = items.find((item) => item?.id === "interest");
  const value = interest?.value?.value;
  return Number.isFinite(value) ? value : null;
}

function pickGdpBreakdown(data) {
  const gdpBreakdown = getGdpContext(data)?.origin_breakdown;
  const originItems = Array.isArray(gdpBreakdown?.items) ? gdpBreakdown.items : [];

  const originValues = originItems
    .map((item, idx) => ({
      label: item?.label,
      share: Number(item?.share),
      color: stackTintPalette[idx % stackTintPalette.length]
    }))
    .filter((item) => Number.isFinite(item.share) && item.share > 0);

  if (originValues.length) {
    const yearTag = Number.isFinite(gdpBreakdown?.year) ? `Anno ${gdpBreakdown.year}. ` : "";
    return {
      values: originValues,
      note: `${yearTag}${gdpBreakdown?.note || ""}`.trim()
    };
  }

  const functional = getFunctionalView(data);
  const functionalItems = Array.isArray(functional?.items) ? functional.items : [];

  const fallbackValues = functionalItems
    .map((item, idx) => ({
      label: item?.label,
      share: item?.value?.unit === "ratio_of_gdp" ? item.value.value : null,
      color: stackTintPalette[idx % stackTintPalette.length]
    }))
    .filter((item) => Number.isFinite(item.share) && item.share > 0);

  const policy = functional?.display_policy;
  const time = functional?.time;
  const yearTag = Number.isFinite(time?.year) ? `Anno ${time.year}. ` : "";
  const mismatch = policy?.year_mismatch_message || "";

  return {
    values: fallbackValues,
    note: `${yearTag}${mismatch}`.trim() || "Ripartizione non disponibile."
  };
}

function pickGdpRegionalBreakdown(data) {
  const regional = getGdpContext(data)?.regional_breakdown;
  const valuesObj = regional?.macro_areas_share_pct;
  const values = valuesObj
    ? Object.entries(valuesObj)
        .map(([label, rawShare], idx) => {
          const share = Number(rawShare);
          return {
            label,
            share: share > 1 ? share / 100 : share,
            color: stackTintPalette[idx % stackTintPalette.length]
          };
        })
        .filter((item) => Number.isFinite(item.share) && item.share > 0)
    : [];

  if (!values.length) {
    return {
      values: [],
      note: "Ripartizione regionale del PIL non presente in questo dataset."
    };
  }

  const year = Number.isFinite(regional?.year) ? `Anno ${regional.year}. ` : "";
  return {
    values,
    note: `${year}${regional?.note || ""}`.trim()
  };
}

function renderFinanceSankey(container, leftNodes, middleNode, rightNodes) {
  container.innerHTML = "";

  const width = 920;
  const height = 320;
  const top = 16;
  const bottom = 16;
  const gap = 8;
  const nodeWidth = 16;
  const chartHeight = height - top - bottom;
  const maxNodes = Math.max(leftNodes.length, rightNodes.length, 1);
  const scale = (chartHeight - gap * (maxNodes - 1)) / middleNode.value;

  const leftX = 30;
  const midX = Math.round(width * 0.5) - Math.round(nodeWidth / 2);
  const rightX = width - 190;

  const layoutColumn = (nodes, x) => {
    let y = top;
    return nodes.map((node) => {
      const h = Math.max(4, node.value * scale);
      const out = { ...node, x, y, h };
      y += h + gap;
      return out;
    });
  };

  const left = layoutColumn(leftNodes, leftX);
  const middle = {
    ...middleNode,
    x: midX,
    y: top,
    h: Math.max(4, middleNode.value * scale),
    color: middleNode.color || sankeyTintPalette[1]
  };
  const right = layoutColumn(rightNodes, rightX);

  const svg = createSvgEl("svg", {
    class: "sankey-svg",
    viewBox: `0 0 ${width} ${height}`,
    preserveAspectRatio: "xMidYMid meet"
  });

  let midOutOffset = 0;
  right.forEach((target) => {
    const value = target.value;
    const thickness = Math.max(3, value * scale);
    const sy = middle.y + midOutOffset + thickness / 2;
    const ty = target.y + thickness / 2;
    midOutOffset += thickness;

    const path = createSvgEl("path", {
      class: "sankey-link",
      d: `M ${middle.x + nodeWidth} ${sy} C ${middle.x + 150} ${sy}, ${target.x - 110} ${ty}, ${target.x} ${ty}`,
      stroke: sankeyMonoStroke,
      "stroke-width": thickness
    });

    bindTooltipHandlers(path, {
      label: `${middle.label} → ${target.label}`,
      valueBn: value,
      share: middleNode.value > 0 ? value / middleNode.value : null,
      valueDigits: 3
    });

    svg.appendChild(path);
  });

  let midInOffset = 0;
  left.forEach((source) => {
    const value = source.value;
    const thickness = Math.max(3, value * scale);
    const sy = source.y + thickness / 2;
    const ty = middle.y + midInOffset + thickness / 2;
    midInOffset += thickness;

    const path = createSvgEl("path", {
      class: "sankey-link",
      d: `M ${source.x + nodeWidth} ${sy} C ${source.x + 140} ${sy}, ${middle.x - 120} ${ty}, ${middle.x} ${ty}`,
      stroke: sankeyMonoStroke,
      "stroke-width": thickness
    });

    bindTooltipHandlers(path, {
      label: `${source.label} → ${middle.label}`,
      valueBn: value,
      share: middleNode.value > 0 ? value / middleNode.value : null,
      valueDigits: 3
    });

    svg.appendChild(path);
  });

  const drawNode = (node, textAnchor = "start") => {
    const group = createSvgEl("g", { class: "sankey-node" });

    const rect = createSvgEl("rect", {
      x: node.x,
      y: node.y,
      width: nodeWidth,
      height: node.h,
      rx: 4,
      ry: 4,
      fill: node.color || sankeyTintPalette[0]
    });

    group.appendChild(rect);

    const textX = textAnchor === "start" ? node.x + nodeWidth + 6 : node.x - 6;
    const text = createSvgEl("text", {
      x: textX,
      y: node.y + node.h / 2,
      "dominant-baseline": "middle",
      "text-anchor": textAnchor
    });
    text.textContent = extractEmoji(node.label);
    group.appendChild(text);

    bindTooltipHandlers(group, {
      label: node.label,
      valueBn: node.value,
      share: middleNode.value > 0 ? node.value / middleNode.value : null,
      valueDigits: 3
    });

    svg.appendChild(group);
  };

  left.forEach((node) => drawNode(node, "start"));
  drawNode(middle, "start");
  right.forEach((node) => drawNode(node, "end"));

  container.appendChild(svg);
}

function renderGdpCard(data) {
  const nominalGdp = estimateNominalGdp(data);
  const gdpContext = getGdpContext(data);

  document.getElementById("gdp-value").textContent = Number.isFinite(nominalGdp)
    ? formatBn(Math.round(nominalGdp / 100) * 100)
    : "Dato non disponibile";

  const shadowData = gdpContext?.shadow_economy_latest;
  const shadowRaw = Number(shadowData?.share_of_gdp_pct);
  const shadowShare = shadowRaw > 1 ? shadowRaw / 100 : shadowRaw;

  if (Number.isFinite(shadowShare) && shadowShare > 0 && shadowShare < 1) {
    const shadowBn = Number.isFinite(shadowData?.non_observed_bn)
      ? Number(shadowData.non_observed_bn)
      : Number.isFinite(nominalGdp)
        ? nominalGdp * shadowShare
        : null;

    document.getElementById("shadow-pct-value").textContent = formatPct(shadowShare);
    document.getElementById("shadow-bn-value").textContent = Number.isFinite(shadowBn)
      ? formatBn(shadowBn)
      : "Dato non disponibile";
  } else {
    document.getElementById("shadow-pct-value").textContent = "Dato non disponibile";
    document.getElementById("shadow-bn-value").textContent = "Dato non disponibile";
  }

  const { values, note } = pickGdpBreakdown(data);
  const gdpBar = document.getElementById("gdp-breakdown");
  gdpBar.innerHTML = "";

  values.forEach((entry) => {
    gdpBar.appendChild(
      createSegment({
        ...entry,
        valueBn: Number.isFinite(nominalGdp) ? nominalGdp * entry.share : null,
        preferTextOnWide: true,
        minShareForText: 0.12
      })
    );
  });

  document.getElementById("gdp-breakdown-note").textContent = note;

  const { values: regionValues, note: regionNote } = pickGdpRegionalBreakdown(data);
  const regionBar = document.getElementById("gdp-region-breakdown");
  regionBar.innerHTML = "";

  if (regionValues.length) {
    regionValues.forEach((entry) => {
      regionBar.appendChild(
        createSegment({
          ...entry,
          label: entry.label,
          barText: entry.label,
          valueBn: Number.isFinite(nominalGdp) ? nominalGdp * entry.share : null
        })
      );
    });
  } else {
    regionBar.appendChild(
      createSegment({
        label: "❔ Dato regionale PIL",
        share: 1,
        valueBn: null,
        color: stackTintPalette[3],
        forceEmoji: true
      })
    );
  }

  document.getElementById("gdp-region-note").textContent = regionNote;
}

function renderDebtCard(data) {
  const debt = getDebtStock(data);
  const debtTotal = debt?.total?.value;
  const interestBn = getEconomicInterestBn(data);
  const estimatedGdp = estimateNominalGdp(data);

  document.getElementById("debt-value").textContent = Number.isFinite(debtTotal)
    ? formatBn(debtTotal)
    : "Dato non disponibile";

  const debtToGdp =
    Number.isFinite(debtTotal) && Number.isFinite(estimatedGdp) && estimatedGdp > 0
      ? debtTotal / estimatedGdp
      : null;

  document.getElementById("debt-to-gdp-value").textContent =
    Number.isFinite(debtToGdp) ? formatPct(debtToGdp) : "Dato non disponibile";

  if (Number.isFinite(interestBn) && Number.isFinite(debtTotal) && debtTotal > 0) {
    document.getElementById("debt-service-value").textContent = formatBn(interestBn);
    document.getElementById("debt-rate-value").textContent = formatPct(interestBn / debtTotal);
  } else {
    document.getElementById("debt-service-value").textContent = "Dato non disponibile";
    document.getElementById("debt-rate-value").textContent = "Dato non disponibile";
  }

  const debtBar = document.getElementById("debt-breakdown");
  debtBar.innerHTML = "";

  const holders = Array.isArray(debt?.holders) ? debt.holders : [];
  holders.forEach((holder, idx) => {
    const share = holder?.share;
    if (!Number.isFinite(share) || share <= 0) return;

    debtBar.appendChild(
      createSegment({
        label: holder.label,
        share,
        valueBn: Number.isFinite(debtTotal) ? debtTotal * share : null,
        color: stackTintPalette[idx % stackTintPalette.length],
        preferTextOnWide: true,
        minShareForText: 0.13
      })
    );
  });

  const asOf = debt?.time?.as_of ? `al ${debt.time.as_of}` : "ultimo dato disponibile";
  document.getElementById("debt-note").textContent = `Composizione detentori ${asOf}.`;
}

function renderFinanceCard(data) {
  const economic = getEconomicView(data);
  const functional = getFunctionalView(data);
  const totals = economic?.totals;

  const spending = totals?.spending_total?.value;
  const revenue = totals?.revenue_total?.value;
  const deficit = totals?.deficit?.value;

  document.getElementById("state-spending-value").textContent = Number.isFinite(spending)
    ? formatBn(spending)
    : "Dato non disponibile";

  document.getElementById("state-deficit-value").textContent = Number.isFinite(deficit)
    ? formatBn(deficit)
    : "Dato non disponibile";

  const leftNodes = [];
  if (Number.isFinite(revenue) && revenue > 0) {
    leftNodes.push({ label: "💰 Entrate totali", value: revenue, color: sankeyTintPalette[0] });
  }
  if (Number.isFinite(deficit) && deficit > 0) {
    leftNodes.push({ label: "➕ Deficit", value: deficit, color: sankeyTintPalette[2] });
  }

  const middleValue = Number.isFinite(spending)
    ? spending
    : Number.isFinite(revenue)
      ? revenue + (Number(deficit) || 0)
      : 0;

  const middleNode = {
    label: "💳 Spesa totale",
    value: middleValue,
    color: sankeyTintPalette[4]
  };

  const functionalItems = Array.isArray(functional?.items) ? functional.items : [];
  const functionalTotalPct = Number(functional?.totals?.spending_total_pct_gdp?.value);

  const rightNodesFromFunctional =
    Number.isFinite(middleValue) && middleValue > 0 && Number.isFinite(functionalTotalPct) && functionalTotalPct > 0
      ? functionalItems
          .map((item, idx) => {
            const ratio = Number(item?.value?.value);
            if (!Number.isFinite(ratio) || ratio <= 0) return null;
            const shareOfSpending = ratio / functionalTotalPct;
            return {
              label: cleanLabel(item?.label),
              value: middleValue * shareOfSpending,
              color: sankeyTintPalette[idx % sankeyTintPalette.length]
            };
          })
          .filter((node) => node && Number.isFinite(node.value) && node.value > 0)
      : [];

  const rightNodesFromEconomic = (Array.isArray(economic?.items) ? economic.items : [])
    .map((item, idx) => ({
      label: cleanLabel(item?.label),
      value: item?.value?.value,
      color: sankeyTintPalette[idx % sankeyTintPalette.length]
    }))
    .filter((node) => Number.isFinite(node.value) && node.value > 0);

  const useFunctional = rightNodesFromFunctional.length > 0;
  const rightNodes = useFunctional ? rightNodesFromFunctional : rightNodesFromEconomic;

  const sankeyContainer = document.getElementById("finance-sankey");
  if (middleValue > 0 && leftNodes.length && rightNodes.length) {
    renderFinanceSankey(sankeyContainer, leftNodes, middleNode, rightNodes);
    document.getElementById("finance-sankey-note").textContent = useFunctional
      ? "Entrate + deficit finanziano la spesa totale; a destra la ripartizione funzionale (COFOG) scalata sulla spesa totale."
      : "Entrate + deficit finanziano la spesa totale; a destra le principali voci di uscita economica.";
  } else {
    sankeyContainer.innerHTML = "";
    document.getElementById("finance-sankey-note").textContent = "Dati Sankey non disponibili.";
  }
}

async function init() {
  try {
    const res = await fetch("./data.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    renderGdpCard(data);
    renderDebtCard(data);
    renderFinanceCard(data);
  } catch (error) {
    document.getElementById("gdp-value").textContent = "Impossibile caricare i dati";
    document.getElementById("shadow-pct-value").textContent = "Impossibile caricare i dati";
    document.getElementById("shadow-bn-value").textContent = "Impossibile caricare i dati";
    document.getElementById("debt-value").textContent = "Impossibile caricare i dati";
    document.getElementById("debt-to-gdp-value").textContent = "Impossibile caricare i dati";
    document.getElementById("debt-service-value").textContent = "Impossibile caricare i dati";
    document.getElementById("debt-rate-value").textContent = "Impossibile caricare i dati";
    document.getElementById("state-spending-value").textContent = "Impossibile caricare i dati";
    document.getElementById("state-deficit-value").textContent = "Impossibile caricare i dati";
    console.error(error);
  }
}

init();
