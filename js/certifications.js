import { escapeHtml, isHttpUrl, isSafeAssetPath, safeDate } from './lib/util.js';

export function certDetails(cert, { skills = [] } = {}) {
  const parts = [];
  if (cert.status) parts.push(`<small>Status: ${escapeHtml(cert.status)}</small>`);
  if (cert.issuer) parts.push(`<small>Issuer: ${escapeHtml(cert.issuer)}</small>`);
  if (cert.issueDate) parts.push(`<small>Issued ${escapeHtml(safeDate(cert.issueDate))}</small>`);
  if (cert.expiryDate) parts.push(`<small>Expires ${escapeHtml(safeDate(cert.expiryDate))}</small>`);
  if (cert.examDate) parts.push(`<small>Exam ${escapeHtml(safeDate(cert.examDate))}</small>`);
  if (Number.isFinite(cert.progress)) parts.push(`<div class="langRow"><span>Progress</span><div class="bar"><i style="width:${Math.min(100, Math.max(0, cert.progress))}%"></i></div><b>${cert.progress}%</b></div>`);
  if (cert.credentialId) parts.push(`<small>Credential ID: ${escapeHtml(cert.credentialId)}</small>`);
  if (cert.description) parts.push(`<p>${escapeHtml(cert.description)}</p>`);
  if (cert.relatedSkills?.length) {
    const found = cert.relatedSkills.map((id) => skills.find((s) => s.id === id)?.name || id);
    parts.push(`<h3>Related skills</h3><div class="tags">${found.map((n) => `<span>${escapeHtml(n)}</span>`).join('')}</div>`);
  }
  const image = (cert.image || cert.artwork || '').trim();
  const pdf = (cert.pdf || cert.certificatePdf || '').trim();
  if (image && (isSafeAssetPath(image) || isHttpUrl(image))) {
    parts.push(`<div class="certViewer"><div class="certStage"><img loading="lazy" alt="${escapeHtml(cert.title || cert.name || 'Certificate')}" src="${escapeHtml(image)}"></div><div class="certControls"><button type="button" data-zoom="-1" aria-label="Zoom out">−</button><button type="button" data-zoom="1" aria-label="Zoom in">+</button><button type="button" data-zoom="0" aria-label="Reset zoom">Reset</button></div></div>`);
  }
  if (pdf && (isSafeAssetPath(pdf) || isHttpUrl(pdf))) {
    parts.push(`<iframe class="certPdf" loading="lazy" title="${escapeHtml(cert.title || cert.name || 'Certificate')}" src="${escapeHtml(pdf)}"></iframe>`);
  }
  if (isHttpUrl(cert.credentialUrl)) parts.push(`<a href="${escapeHtml(cert.credentialUrl)}" target="_blank" rel="noopener noreferrer">Verify credential ↗</a>`);
  if (cert.allowDownload && (image || pdf)) parts.push(`<a href="${escapeHtml(pdf || image)}" download>Download certificate</a>`);
  if (cert.privateDocument) parts.push('<small>Private document — confirm before publishing publicly.</small>');
  return parts.join('');
}

export function bindCertViewer(root) {
  const stage = root.querySelector('.certStage img');
  if (!stage) return;
  let scale = 1;
  root.querySelectorAll('[data-zoom]').forEach((btn) => {
    btn.onclick = () => {
      const d = Number(btn.dataset.zoom);
      scale = d === 0 ? 1 : Math.min(3, Math.max(.6, scale + d * .25));
      stage.style.transform = `scale(${scale})`;
    };
  });
}
