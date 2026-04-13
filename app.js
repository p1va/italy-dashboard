const stackTintPalette = [
  "rgba(255, 255, 255, 0.2)",
  "rgba(255, 255, 255, 0.18)",
  "rgba(255, 255, 255, 0.16)",
  "rgba(255, 255, 255, 0.22)",
  "rgba(255, 255, 255, 0.19)",
  "rgba(255, 255, 255, 0.17)"
];

const sankeyTintPalette = [
  {
    fill: "rgba(16, 185, 129, 0.24)",
    stroke: "rgba(5, 150, 105, 0.88)",
    link: "rgba(16, 185, 129, 0.48)"
  },
  {
    fill: "rgba(59, 130, 246, 0.22)",
    stroke: "rgba(37, 99, 235, 0.88)",
    link: "rgba(59, 130, 246, 0.46)"
  },
  {
    fill: "rgba(249, 115, 22, 0.22)",
    stroke: "rgba(234, 88, 12, 0.88)",
    link: "rgba(249, 115, 22, 0.44)"
  },
  {
    fill: "rgba(244, 63, 94, 0.2)",
    stroke: "rgba(225, 29, 72, 0.86)",
    link: "rgba(244, 63, 94, 0.42)"
  },
  {
    fill: "rgba(20, 184, 166, 0.22)",
    stroke: "rgba(13, 148, 136, 0.88)",
    link: "rgba(20, 184, 166, 0.44)"
  },
  {
    fill: "rgba(234, 179, 8, 0.22)",
    stroke: "rgba(202, 138, 4, 0.88)",
    link: "rgba(234, 179, 8, 0.42)"
  }
];

const formatNumberWithSpaces = (value, maximumFractionDigits = 0) =>
  new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits
  })
    .format(value)
    .replace(/\u202f|\u00a0/g, " ");

const formatBn = (value, maximumFractionDigits = 0) =>
  Number.isFinite(value) ? `${formatNumberWithSpaces(value, maximumFractionDigits)} €` : "n.d.";

const formatBnWithUnit = (value, maximumFractionDigits = 1) =>
  Number.isFinite(value) ? `${formatNumberWithSpaces(value, maximumFractionDigits)} mld €` : "n.d.";

const formatPct = (value) =>
  Number.isFinite(value)
    ? `${new Intl.NumberFormat("it-IT", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1
      }).format(value * 100)}%`
    : "n.d.";

const formatDateLabel = (value) => {
  if (!value) return null;

  const isYearMonth = /^\d{4}-\d{2}$/.test(value);
  const isoDate = isYearMonth ? `${value}-01` : value;
  const date = new Date(`${isoDate}T00:00:00Z`);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("it-IT", {
    ...(isYearMonth
      ? {
          month: "long",
          year: "numeric"
        }
      : {
          day: "numeric",
          month: "short",
          year: "numeric"
        }),
    timeZone: "UTC"
  }).format(date);
};

const formatSourceKind = (value) =>
  String(value || "")
    .replace(/_/g, " ")
    .replace(/^\w/, (char) => char.toUpperCase());

const getSankeyPaint = (index) => sankeyTintPalette[index % sankeyTintPalette.length];

const truncateText = (value, maxLength = 18) => {
  const text = String(value || "").trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1).trimEnd()}…` : text;
};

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
  const detailLines =
    Array.isArray(entry.detailLines) && entry.detailLines.length ? entry.detailLines : [`${valueText} · ${shareText}`];

  el.innerHTML = `
    <p class="tooltip-icon">${emoji}</p>
    <p class="tooltip-name">${name || entry.label || "Dato"}</p>
    ${detailLines
      .map(
        (line, index) => `<p class="${index === 0 ? "tooltip-value" : "tooltip-detail"}">${line}</p>`
      )
      .join("")}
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
  const hasEmoji = emoji !== "•";

  if (entry.preferTextOnWide) {
    const minShareForText = Number.isFinite(entry.minShareForText) ? entry.minShareForText : 0.06;
    const minShareForEmoji = Number.isFinite(entry.minShareForEmoji) ? entry.minShareForEmoji : 0.04;
    content.textContent = share >= minShareForText ? plainLabel || emoji : hasEmoji && share >= minShareForEmoji ? emoji : "";
    segment.appendChild(content);
    bindTooltipHandlers(segment, entry);
    return segment;
  }

  if (entry.forceEmoji || !Number.isFinite(entry.valueBn)) {
    content.textContent = emoji;
  } else if (share >= 0.22) {
    content.textContent = plainLabel ? `${plainLabel} ${formatBn(entry.valueBn)}` : `${emoji} ${formatBn(entry.valueBn)}`;
  } else if (share >= 0.08) {
    content.textContent = plainLabel || (hasEmoji ? emoji : "");
  } else {
    content.textContent = hasEmoji ? emoji : "";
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

function buildSankeyTooltipEntry(label, valueBn, spendingTotalBn, nominalGdpBn) {
  const spendingShare =
    Number.isFinite(valueBn) && Number.isFinite(spendingTotalBn) && spendingTotalBn > 0
      ? valueBn / spendingTotalBn
      : null;
  const gdpShare =
    Number.isFinite(valueBn) && Number.isFinite(nominalGdpBn) && nominalGdpBn > 0
      ? valueBn / nominalGdpBn
      : null;

  return {
    label,
    valueBn,
    share: spendingShare,
    detailLines: [
      formatBnWithUnit(valueBn, 1),
      Number.isFinite(gdpShare) ? `${formatPct(gdpShare)} del PIL` : null,
      Number.isFinite(spendingShare) ? `${formatPct(spendingShare)} della spesa totale` : null
    ].filter(Boolean)
  };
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

function buildDatasetNote(data) {
  const parts = [];
  const economicYear = getEconomicView(data)?.time?.year;
  const functionalYear = getFunctionalView(data)?.time?.year;
  const gdpBreakdownYear = getGdpContext(data)?.origin_breakdown?.year;
  const shadowYear = getGdpContext(data)?.shadow_economy_latest?.year;
  const regionalYear = getGdpContext(data)?.regional_breakdown?.year;
  const debtAsOf = getDebtStock(data)?.time?.as_of;

  if (Number.isFinite(economicYear)) parts.push(`finanza pubblica ${economicYear}`);
  if (Number.isFinite(functionalYear)) parts.push(`COFOG ${functionalYear}`);
  if (Number.isFinite(gdpBreakdownYear)) parts.push(`origine del PIL ${gdpBreakdownYear}`);
  if (Number.isFinite(shadowYear)) parts.push(`PIL sommerso ${shadowYear}`);
  if (Number.isFinite(regionalYear)) parts.push(`macro-aree ${regionalYear}`);
  if (debtAsOf) parts.push(`debito e detentori a ${formatDateLabel(debtAsOf)}`);

  if (!parts.length) {
    return "Il dataset combina fonti ufficiali con anni diversi; confronta prima le definizioni e poi i valori.";
  }

  return `Il dataset combina ${parts.join(", ")}. I confronti sono coerenti sul perimetro, ma non sempre sullo stesso anno statistico.`;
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

function renderFinanceSankey(container, leftNodes, middleNode, rightNodes, nominalGdp) {
  container.innerHTML = "";

  const width = 1120;
  const height = 460;
  const top = 72;
  const bottom = 28;
  const gap = 10;
  const nodeWidth = 24;
  const minThickness = 6;
  const chartHeight = height - top - bottom;
  const maxNodes = Math.max(leftNodes.length, rightNodes.length, 1);
  const scale = (chartHeight - gap * (maxNodes - 1)) / middleNode.value;

  const leftX = 190;
  const midX = Math.round(width * 0.5) - Math.round(nodeWidth / 2);
  const rightX = width - 190 - nodeWidth;

  const layoutColumn = (nodes, x) => {
    let y = top;
    return nodes.map((node) => {
      const h = Math.max(minThickness, node.value * scale);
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
    h: Math.max(minThickness, middleNode.value * scale),
    color: middleNode.color || getSankeyPaint(1).fill,
    strokeColor: middleNode.strokeColor || getSankeyPaint(1).stroke,
    linkColor: middleNode.linkColor || getSankeyPaint(1).link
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
    const thickness = Math.max(minThickness - 1, value * scale);
    const sy = middle.y + midOutOffset + thickness / 2;
    const ty = target.y + thickness / 2;
    midOutOffset += thickness;

    const path = createSvgEl("path", {
      class: "sankey-link",
      d: `M ${middle.x + nodeWidth} ${sy} C ${middle.x + 180} ${sy}, ${target.x - 150} ${ty}, ${target.x} ${ty}`,
      stroke: target.linkColor || target.strokeColor || target.color || middle.linkColor,
      "stroke-width": thickness
    });

    bindTooltipHandlers(path, {
      ...buildSankeyTooltipEntry(`${middle.label} → ${target.label}`, value, middleNode.value, nominalGdp)
    });

    svg.appendChild(path);
  });

  let midInOffset = 0;
  left.forEach((source) => {
    const value = source.value;
    const thickness = Math.max(minThickness - 1, value * scale);
    const sy = source.y + thickness / 2;
    const ty = middle.y + midInOffset + thickness / 2;
    midInOffset += thickness;

    const path = createSvgEl("path", {
      class: "sankey-link",
      d: `M ${source.x + nodeWidth} ${sy} C ${source.x + 160} ${sy}, ${middle.x - 150} ${ty}, ${middle.x} ${ty}`,
      stroke: source.linkColor || source.strokeColor || source.color || middle.linkColor,
      "stroke-width": thickness
    });

    bindTooltipHandlers(path, {
      ...buildSankeyTooltipEntry(`${source.label} → ${middle.label}`, value, middleNode.value, nominalGdp)
    });

    svg.appendChild(path);
  });

  const drawNode = (node, side) => {
    const group = createSvgEl("g", { class: "sankey-node" });

    const rect = createSvgEl("rect", {
      x: node.x,
      y: node.y,
      width: nodeWidth,
      height: node.h,
      rx: 4,
      ry: 4,
      fill: node.color || getSankeyPaint(0).fill,
      stroke: node.strokeColor || node.color || getSankeyPaint(0).stroke
    });

    group.appendChild(rect);

    const emoji = extractEmoji(node.label);
    const plainLabel = cleanLabel(node.label).replace(
      /^(\p{Extended_Pictographic}|\p{Emoji_Presentation}|\s)+/u,
      ""
    ).trim();

    let textX = node.x + nodeWidth + 14;
    let textY = node.y + node.h / 2;
    let textAnchor = "start";

    if (side === "left") {
      textX = node.x - 14;
      textAnchor = "end";
    } else if (side === "middle") {
      textX = node.x + nodeWidth / 2;
      textY = 34;
      textAnchor = "middle";
    }

    const text = createSvgEl("text", {
      x: textX,
      y: textY,
      class: "sankey-node-label",
      "dominant-baseline": "middle",
      "text-anchor": textAnchor
    });

    if (emoji !== "•") {
      const icon = createSvgEl("tspan", {
        class: "sankey-node-icon"
      });
      icon.textContent = emoji;
      text.appendChild(icon);
    }

    const caption = createSvgEl("tspan", {
      class: "sankey-node-caption",
      dx: emoji !== "•" ? 8 : 0
    });
    caption.textContent = truncateText(plainLabel || node.label, side === "middle" ? 16 : 20);
    text.appendChild(caption);
    group.appendChild(text);

    bindTooltipHandlers(group, {
      ...buildSankeyTooltipEntry(node.label, node.value, middleNode.value, nominalGdp)
    });

    svg.appendChild(group);
  };

  left.forEach((node) => drawNode(node, "left"));
  drawNode(middle, "middle");
  right.forEach((node) => drawNode(node, "right"));

  container.appendChild(svg);
}

function renderGdpCard(data) {
  const nominalGdp = estimateNominalGdp(data);
  const gdpContext = getGdpContext(data);

  document.getElementById("gdp-value").textContent = Number.isFinite(nominalGdp)
    ? formatBn(Math.round(nominalGdp / 100) * 100)
    : "Dato non disponibile";

  const growthCandidates = [
    gdpContext?.growth_rate_year_pct,
    gdpContext?.annual_growth_rate,
    gdpContext?.gdp_growth?.value,
    0.007
  ];
  const growthRaw = growthCandidates.map((value) => Number(value)).find((value) => Number.isFinite(value));
  const growthShare = Number.isFinite(growthRaw) ? (growthRaw > 1 ? growthRaw / 100 : growthRaw) : null;
  document.getElementById("gdp-growth-value").textContent = Number.isFinite(growthShare)
    ? formatPct(growthShare)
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
          minShareForText: 0.06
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
        minShareForText: 0.08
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
  const estimatedGdp = estimateNominalGdp(data);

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
  const revenuePaint = getSankeyPaint(0);
  const deficitPaint = getSankeyPaint(2);
  const spendingPaint = getSankeyPaint(1);
  if (Number.isFinite(revenue) && revenue > 0) {
    leftNodes.push({
      label: "💰 Entrate totali",
      value: revenue,
      color: revenuePaint.fill,
      strokeColor: revenuePaint.stroke,
      linkColor: revenuePaint.link
    });
  }
  if (Number.isFinite(deficit) && deficit > 0) {
    leftNodes.push({
      label: "➕ Deficit",
      value: deficit,
      color: deficitPaint.fill,
      strokeColor: deficitPaint.stroke,
      linkColor: deficitPaint.link
    });
  }

  const middleValue = Number.isFinite(spending)
    ? spending
    : Number.isFinite(revenue)
      ? revenue + (Number(deficit) || 0)
      : 0;

  const middleNode = {
    label: "💳 Spesa totale",
    value: middleValue,
    color: spendingPaint.fill,
    strokeColor: spendingPaint.stroke,
    linkColor: spendingPaint.link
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
            const paint = getSankeyPaint(idx + 1);
            return {
              label: cleanLabel(item?.label),
              value: middleValue * shareOfSpending,
              color: paint.fill,
              strokeColor: paint.stroke,
              linkColor: paint.link
            };
          })
          .filter((node) => node && Number.isFinite(node.value) && node.value > 0)
      : [];

  const rightNodesFromEconomic = (Array.isArray(economic?.items) ? economic.items : [])
    .map((item, idx) => {
      const paint = getSankeyPaint(idx + 1);
      return {
        label: cleanLabel(item?.label),
        value: item?.value?.value,
        color: paint.fill,
        strokeColor: paint.stroke,
        linkColor: paint.link
      };
    })
    .filter((node) => Number.isFinite(node.value) && node.value > 0);

  const useFunctional = rightNodesFromFunctional.length > 0;
  const rightNodes = useFunctional ? rightNodesFromFunctional : rightNodesFromEconomic;

  const sankeyContainer = document.getElementById("finance-sankey");
  if (middleValue > 0 && leftNodes.length && rightNodes.length) {
    renderFinanceSankey(sankeyContainer, leftNodes, middleNode, rightNodes, estimatedGdp);
    document.getElementById("finance-sankey-note").textContent = useFunctional
      ? "Entrate + deficit finanziano la spesa totale; a destra la ripartizione funzionale (COFOG) scalata sulla spesa totale."
      : "Entrate + deficit finanziano la spesa totale; a destra le principali voci di uscita economica.";
  } else {
    sankeyContainer.innerHTML = "";
    document.getElementById("finance-sankey-note").textContent = "Dati Sankey non disponibili.";
  }
}

function renderSourcesCard(data) {
  const perimeterNote =
    data?.meta?.perimeter?.note ||
    "Le viste fanno riferimento allo stesso perimetro pubblico; cambia soltanto la classificazione dei dati.";
  const datasetNote = buildDatasetNote(data);
  const sources = Array.isArray(data?.sources) ? data.sources : [];
  const latestRetrievedAt = sources
    .map((source) => source?.retrieved_at)
    .filter(Boolean)
    .sort()
    .at(-1);

  document.getElementById("perimeter-note").textContent = perimeterNote;
  document.getElementById("dataset-note").textContent = datasetNote;
  document.getElementById("sources-updated").textContent = latestRetrievedAt
    ? `Fonti consultate il ${formatDateLabel(latestRetrievedAt)}`
    : "Fonti non datate";

  const list = document.getElementById("sources-list");
  list.innerHTML = "";

  if (!sources.length) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "source-empty";
    emptyItem.textContent = "Nessuna fonte elencata nel dataset.";
    list.appendChild(emptyItem);
    return;
  }

  sources.forEach((source) => {
    const item = document.createElement("li");
    item.className = "source-item";

    const titleEl = document.createElement(source?.url ? "a" : "span");
    titleEl.className = "source-link";
    titleEl.textContent = source?.title || source?.id || "Fonte";

    if (source?.url) {
      titleEl.href = source.url;
      titleEl.target = "_blank";
      titleEl.rel = "noreferrer";
    }

    const meta = document.createElement("p");
    meta.className = "source-meta";
    meta.textContent = [
      source?.id,
      formatSourceKind(source?.kind),
      source?.retrieved_at ? `consultata il ${formatDateLabel(source.retrieved_at)}` : null
    ]
      .filter(Boolean)
      .join(" · ");

    item.appendChild(titleEl);
    item.appendChild(meta);
    list.appendChild(item);
  });
}

function renderLoadError() {
  [
    "gdp-value",
    "gdp-growth-value",
    "shadow-pct-value",
    "shadow-bn-value",
    "debt-value",
    "debt-to-gdp-value",
    "debt-service-value",
    "debt-rate-value",
    "state-spending-value",
    "state-deficit-value",
    "perimeter-note",
    "dataset-note",
    "sources-updated"
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = "Impossibile caricare i dati";
  });

  const list = document.getElementById("sources-list");
  if (list) {
    list.innerHTML = "";
    const item = document.createElement("li");
    item.className = "source-empty";
    item.textContent = "Impossibile caricare l'elenco delle fonti.";
    list.appendChild(item);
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
    renderSourcesCard(data);
  } catch (error) {
    renderLoadError();
    console.error(error);
  }
}

init();
