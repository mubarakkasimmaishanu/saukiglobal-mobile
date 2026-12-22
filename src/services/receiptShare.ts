import { Transaction } from '../types';

export interface ReceiptActionResult {
  ok: boolean;
  cancelled?: boolean;
  message: string;
}

/**
 * Draw a properly closed rounded rectangle on Canvas
 */
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Wrap text into at most `maxLines` lines fitting `maxWidth`
 */
function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const clean = String(text || '').trim();
  if (!clean) return ['—'];
  if (ctx.measureText(clean).width <= maxWidth) return [clean];

  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        // Single long token (e.g. reference ID) — split by character
        let chunk = '';
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width > maxWidth) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      }
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current) lines.push(current);

  if (lines.length > maxLines) {
    lines.length = maxLines;
  }

  // Ellipsize last line if still overflowing
  const lastIdx = lines.length - 1;
  while (
    lines[lastIdx].length > 3 &&
    ctx.measureText(lines[lastIdx]).width > maxWidth
  ) {
    lines[lastIdx] = lines[lastIdx].slice(0, -1);
  }
  return lines;
}

/**
 * Safely load an image with timeout (never blocks receipt generation)
 */
function loadImageSafe(src: string, timeoutMs = 1500): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), timeoutMs);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

/**
 * Resolve brand logo path cleanly across both mobile & /webapp/ portal
 * and cache the decoded image so receipt generation stays instant inside user gestures.
 */
let cachedLogoPromise: Promise<HTMLImageElement | null> | null = null;

function getBrandLogoImage(): Promise<HTMLImageElement | null> {
  if (!cachedLogoPromise && typeof window !== 'undefined') {
    const base = (import.meta as unknown as { env?: { BASE_URL?: string } })?.env?.BASE_URL || '/';
    const cleanBase = base.endsWith('/') ? base : `${base}/`;
    cachedLogoPromise = loadImageSafe(`${cleanBase}saukilogo.png`, 1500);
  }
  return cachedLogoPromise || Promise.resolve(null);
}

// Kick off background preload immediately
if (typeof window !== 'undefined') {
  getBrandLogoImage();
}

/**
 * Render an OPay-style 2x Retina official transaction receipt on Canvas
 */
async function drawReceiptToCanvas(tx: Transaction): Promise<HTMLCanvasElement> {
  const isFailed = tx.status === 'Failed';
  const isPending = tx.status === 'Pending';
  const accent = isFailed ? '#dc2626' : isPending ? '#d97706' : '#059669';
  const accentLight = isFailed ? '#fef2f2' : isPending ? '#fffbeb' : '#ecfdf5';
  const accentBorder = isFailed ? '#fecaca' : isPending ? '#fde68a' : '#a7f3d0';

  const rows: Array<{ label: string; value: string; highlight?: boolean; mono?: boolean }> = [
    { label: 'Service Type', value: tx.type || 'Transaction' },
  ];
  if (tx.recipient) {
    rows.push({ label: 'Recipient', value: tx.recipient });
  }
  if (tx.network) {
    rows.push({ label: 'Network', value: tx.network.toUpperCase() });
  }
  if (tx.details) {
    rows.push({ label: 'Description', value: tx.details });
  }
  if (tx.payment_method) {
    rows.push({ label: 'Payment Method', value: tx.payment_method.toUpperCase() });
  }
  if (tx.cashback_earned && tx.cashback_earned > 0) {
    rows.push({
      label: 'Cashback Earned',
      value: `+₦${tx.cashback_earned.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
      highlight: true,
    });
  }
  rows.push({ label: 'Transaction Date', value: tx.date || '—' });
  rows.push({ label: 'Reference No.', value: tx.id || '—', mono: true });

  const hasSmileCreds = Boolean(tx.raw_response?.phone && tx.raw_response?.password);

  // Logical dimensions (rendered at 2x Retina scale)
  const scale = 2;
  const width = 460;
  const outerPad = 20;
  const cardX = outerPad;
  const cardW = width - outerPad * 2;
  const innerPad = 24;

  // Pre-measure wrapped rows to compute exact dynamic card height
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  const maxValWidth = cardW - innerPad * 2 - 125;
  const wrappedRows = rows.map((row) => {
    if (mCtx) {
      mCtx.font = row.mono ? '600 11px ui-monospace, SFMono-Regular, monospace' : '700 12.5px Inter, system-ui, sans-serif';
    }
    const lines = mCtx ? wrapText(mCtx, row.value, maxValWidth, 2) : [row.value];
    return { ...row, lines };
  });

  const rowsTotalHeight = wrappedRows.reduce((acc, r) => acc + (r.lines.length > 1 ? 48 : 36), 0);
  const smileHeight = hasSmileCreds ? 92 : 0;
  const headerAndHeroHeight = 236;
  const footerHeight = 96;
  const cardH = headerAndHeroHeight + rowsTotalHeight + smileHeight + footerHeight;
  const height = cardH + outerPad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(scale, scale);

  // Soft fintech backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#eaf7f1');
  bgGrad.addColorStop(0.5, '#f4fbf8');
  bgGrad.addColorStop(1, '#e6f4ed');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Main white paper receipt card with soft shadow
  ctx.save();
  ctx.shadowColor = 'rgba(6, 78, 59, 0.12)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, cardX, outerPad, cardW, cardH, 22);
  ctx.fill();
  ctx.restore();

  // Subtle card border
  ctx.strokeStyle = 'rgba(5, 150, 105, 0.14)';
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, cardX, outerPad, cardW, cardH, 22);
  ctx.stroke();

  // Top emerald/status accent strip (clipped to top of card)
  ctx.save();
  drawRoundedRect(ctx, cardX, outerPad, cardW, cardH, 22);
  ctx.clip();
  const topGrad = ctx.createLinearGradient(cardX, outerPad, cardX + cardW, outerPad);
  topGrad.addColorStop(0, isFailed ? '#dc2626' : '#047857');
  topGrad.addColorStop(0.5, accent);
  topGrad.addColorStop(1, isFailed ? '#f87171' : '#34d399');
  ctx.fillStyle = topGrad;
  ctx.fillRect(cardX, outerPad, cardW, 7);

  // Subtle diagonal brand watermark across receipt body
  ctx.save();
  ctx.translate(width / 2, height / 2 + 20);
  ctx.rotate(-Math.PI / 6);
  ctx.fillStyle = 'rgba(5, 150, 105, 0.035)';
  ctx.font = '900 34px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SAUKIGLOBAL', 0, 0);
  ctx.restore();
  ctx.restore();

  // Header Row: Brand Logo + Name | "Transaction Receipt" pill
  const headerY = outerPad + 28;
  const logoImg = await getBrandLogoImage();

  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, cardX + innerPad, headerY, 34, 34, 9);
    ctx.clip();
    ctx.drawImage(logoImg, cardX + innerPad, headerY, 34, 34);
    ctx.restore();
  } else {
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, cardX + innerPad, headerY, 34, 34, 9);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 15px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SG', cardX + innerPad + 17, headerY + 22);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = '#06281e';
  ctx.font = '800 16px Inter, system-ui, sans-serif';
  ctx.fillText('SaukiGlobal', cardX + innerPad + 44, headerY + 15);
  ctx.fillStyle = '#64748b';
  ctx.font = '600 10px Inter, system-ui, sans-serif';
  ctx.fillText('Fast & Reliable Digital Services', cardX + innerPad + 44, headerY + 29);

  // Right Pill
  const pillW = 112;
  const pillH = 24;
  const pillX = cardX + cardW - innerPad - pillW;
  const pillY = headerY + 5;
  ctx.fillStyle = '#f1f5f9';
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 12);
  ctx.fill();
  ctx.fillStyle = '#475569';
  ctx.font = '700 9.5px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TRANSACTION RECEIPT', pillX + pillW / 2, pillY + 15.5);

  // Hero: Amount & Status Pill
  const heroCenterY = outerPad + 115;
  ctx.fillStyle = '#64748b';
  ctx.font = '700 10px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TOTAL AMOUNT', width / 2, heroCenterY - 12);

  ctx.fillStyle = '#06281e';
  ctx.font = '900 36px Inter, system-ui, sans-serif';
  ctx.fillText(
    `₦${Number(tx.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    width / 2,
    heroCenterY + 26
  );

  // Status Pill
  const statusText = isFailed ? '✕  FAILED' : isPending ? '•  PENDING' : '✓  SUCCESSFUL';
  const badgeW = 124;
  const badgeH = 28;
  const badgeX = width / 2 - badgeW / 2;
  const badgeY = heroCenterY + 42;
  ctx.fillStyle = accentLight;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 14);
  ctx.fill();
  ctx.strokeStyle = accentBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = '800 11px Inter, system-ui, sans-serif';
  ctx.fillText(statusText, width / 2, badgeY + 18);
  ctx.textAlign = 'left';

  // OPay-style perforated ticket cutouts + dashed divider
  const dividerY = outerPad + 212;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(cardX + 18, dividerY);
  ctx.lineTo(cardX + cardW - 18, dividerY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Left & Right ticket notches
  ctx.fillStyle = '#eef7f2';
  ctx.beginPath();
  ctx.arc(cardX, dividerY, 10, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cardX + cardW, dividerY, 10, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.fill();

  // Details Table
  let currentY = dividerY + 30;
  const leftX = cardX + innerPad;
  const rightX = cardX + cardW - innerPad;

  wrappedRows.forEach((row, idx) => {
    ctx.fillStyle = '#64748b';
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(row.label, leftX, currentY);

    ctx.fillStyle = row.highlight ? '#059669' : '#0f172a';
    ctx.font = row.mono
      ? '600 11px ui-monospace, SFMono-Regular, monospace'
      : '700 12.5px Inter, system-ui, sans-serif';
    ctx.textAlign = 'right';

    row.lines.forEach((line, lineIdx) => {
      ctx.fillText(line, rightX, currentY + lineIdx * 16);
    });

    const step = row.lines.length > 1 ? 48 : 36;
    if (idx < wrappedRows.length - 1) {
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(leftX, currentY + (row.lines.length > 1 ? 28 : 14));
      ctx.lineTo(rightX, currentY + (row.lines.length > 1 ? 28 : 14));
      ctx.stroke();
    }
    currentY += step;
  });

  // Optional Smile E-SIM Credentials Box
  if (hasSmileCreds && tx.raw_response) {
    const boxY = currentY + 4;
    const boxH = 74;
    ctx.fillStyle = '#ecfdf5';
    drawRoundedRect(ctx, leftX, boxY, cardW - innerPad * 2, boxH, 12);
    ctx.fill();
    ctx.strokeStyle = '#a7f3d0';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#047857';
    ctx.font = '800 9.5px Inter, system-ui, sans-serif';
    ctx.fillText('SMILE E-SIM CREDENTIALS', width / 2, boxY + 18);

    ctx.fillStyle = '#06281e';
    ctx.font = '800 14px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(`Number: ${tx.raw_response.phone}`, width / 2, boxY + 40);
    ctx.font = '700 12px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(`Password: ${tx.raw_response.password}`, width / 2, boxY + 60);
    ctx.textAlign = 'left';
    currentY += smileHeight;
  }

  // Footer Divider + Verification Barcode + Support Info
  const footerDividerY = outerPad + cardH - 82;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(leftX, footerDividerY);
  ctx.lineTo(rightX, footerDividerY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp verification barcode seeded from reference ID
  const seed = String(tx.id || 'SAUKIGLOBAL');
  const barcodeY = footerDividerY + 14;
  let barX = width / 2 - 78;
  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 42; i++) {
    const code = seed.charCodeAt(i % seed.length);
    const barW = (code + i) % 4 === 0 ? 3 : (code + i) % 2 === 0 ? 2 : 1;
    ctx.fillRect(barX, barcodeY, barW, 18);
    barX += barW + 1.8;
    if (barX > width / 2 + 78) break;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748b';
  ctx.font = '700 9.5px Inter, system-ui, sans-serif';
  ctx.fillText('Enjoy fast & secure digital payments with SaukiGlobal', width / 2, footerDividerY + 50);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 8.5px Inter, system-ui, sans-serif';
  ctx.fillText('www.saukiglobal.com  •  Official Transaction Receipt', width / 2, footerDividerY + 65);
  ctx.textAlign = 'left';

  return canvas;
}

/**
 * Convert canvas to PNG Blob reliably (with dataURL fallback)
 */
async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), 'image/png', 1.0);
    } catch {
      resolve(null);
    }
  });
  if (blob) return blob;

  // Fallback via dataURL
  const dataUrl = canvas.toDataURL('image/png');
  const res = await fetch(dataUrl);
  return res.blob();
}

/**
 * Trigger a reliable file download without premature URL revocation
 */
function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Delay revocation so mobile Chrome/Safari/WebView finishes reading the blob
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Share transaction receipt like OPay:
 * 1. Native Share Sheet with PNG image (Android / iOS / supported browsers)
 * 2. Fallback: Copy PNG image to clipboard + save PNG
 * 3. Final fallback: Native text share or direct PNG download
 */
export async function shareReceiptAsImage(tx: Transaction): Promise<ReceiptActionResult> {
  const safeRef = String(tx.id || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `SaukiGlobal_Receipt_${safeRef}.png`;
  const summaryText = `SaukiGlobal Receipt\nAmount: ₦${Number(tx.amount || 0).toLocaleString()}\nService: ${tx.type}\nStatus: ${tx.status}\nReference: ${tx.id}`;

  try {
    const canvas = await drawReceiptToCanvas(tx);
    const blob = await canvasToPngBlob(canvas);
    const file = new File([blob], filename, { type: 'image/png' });

    // 1. Native OS Share Sheet with PNG image (OPay behavior on mobile)
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      const canShareFiles =
        typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });

      if (canShareFiles) {
        await navigator.share({
          files: [file],
          title: 'SaukiGlobal Transaction Receipt',
          text: summaryText,
        });
        return { ok: true, message: 'Receipt Shared!' };
      }
    }

    // 2. Desktop / browsers without file-share: Copy PNG to clipboard + download
    let copiedImage = false;
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.write === 'function' &&
      typeof ClipboardItem !== 'undefined'
    ) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        copiedImage = true;
      } catch {
        copiedImage = false;
      }
    }

    // Also try native text share if image copy wasn't available
    if (!copiedImage && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'SaukiGlobal Transaction Receipt',
          text: summaryText,
        });
        return { ok: true, message: 'Receipt Shared!' };
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') {
          return { ok: false, cancelled: true, message: '' };
        }
      }
    }

    triggerBlobDownload(blob, filename);
    return {
      ok: true,
      message: copiedImage ? 'Image Copied & Saved!' : 'Receipt Saved to Share!',
    };
  } catch (err: unknown) {
    if ((err as { name?: string })?.name === 'AbortError') {
      return { ok: false, cancelled: true, message: '' };
    }
    console.error('Error sharing receipt:', err);
    return { ok: false, message: 'Could not share receipt' };
  }
}

/**
 * Directly save high-res PNG receipt image to device
 */
export async function downloadReceiptImage(tx: Transaction): Promise<ReceiptActionResult> {
  const safeRef = String(tx.id || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `SaukiGlobal_Receipt_${safeRef}.png`;

  try {
    const canvas = await drawReceiptToCanvas(tx);
    const blob = await canvasToPngBlob(canvas);
    triggerBlobDownload(blob, filename);
    return { ok: true, message: 'Receipt Saved!' };
  } catch (err) {
    console.error('Error downloading receipt:', err);
    return { ok: false, message: 'Could not save receipt' };
  }
}
