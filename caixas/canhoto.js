// Canhoto de vasilhames: a mesma peça no app, no link que o fornecedor abre e na imagem para o WhatsApp.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n) => 'Nº ' + String(n).padStart(6, '0');
  const fmtData = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const n = (v) => Number(v || 0).toLocaleString('pt-BR');

  // d = resposta de canhoto_publico (ou o mesmo formato montado no app)
  function html(d, empresa) {
    const ajuste = d.tipo === 'ajuste';
    return `<article class="canhoto${d.cancelado ? ' cancelado' : ''}" aria-label="Canhoto ${esc(num(d.numero))}">
      ${d.cancelado ? `<div class="cn-carimbo" role="note">CANCELADO<small>${esc(d.cancelado_motivo || '')}</small></div>` : ''}
      <header class="cn-cab">
        <div><span class="cn-tit">${ajuste ? 'Ajuste de saldo de vasilhames' : 'Canhoto de vasilhames'}</span>
          <span class="cn-emp">${esc(empresa || '')}</span></div>
        <div class="cn-num"><b class="mono">${esc(num(d.numero))}</b><span>${esc(fmtData(d.data))}</span></div>
      </header>
      <dl class="cn-dados">
        <dt>Fornecedor</dt><dd><b>${esc(d.fornecedor)}</b>${d.fornecedor_doc ? ` <span class="mono">${esc(d.fornecedor_doc)}</span>` : ''}</dd>
        ${d.motorista_nome ? `<dt>Motorista</dt><dd>${esc(d.motorista_nome)}${d.motorista_doc ? ` · doc. <span class="mono">${esc(d.motorista_doc)}</span>` : ''}</dd>` : ''}
        ${d.placa ? `<dt>Placa</dt><dd class="mono">${esc(d.placa)}</dd>` : ''}
      </dl>
      <table class="cn-tab">
        <thead><tr><th>Item</th><th>Devolveu</th><th>Levou</th><th>Ficou com ele</th></tr></thead>
        <tbody>
          <tr><td>Caixas plásticas</td><td>${n(d.caixas_trouxe)}</td><td>${n(d.caixas_levou)}</td><td><b>${n(d.saldo_caixas_apos)}</b></td></tr>
          <tr><td>Paletes</td><td>${n(d.paletes_trouxe)}</td><td>${n(d.paletes_levou)}</td><td><b>${n(d.saldo_paletes_apos)}</b></td></tr>
        </tbody>
      </table>
      <p class="cn-nota">As caixas e paletes são de ${esc(empresa || 'a empresa')}. "Ficou com ele" é quanto ficou com o fornecedor após este canhoto.</p>
      ${d.observacao ? `<p class="cn-obs"><b>Observação:</b> ${esc(d.observacao)}</p>` : ''}
      ${ajuste ? '' : `<div class="cn-ass">
        <figure><div class="cn-ass-img">${d.assinatura_recebedor ? `<img src="${esc(d.assinatura_recebedor)}" alt="Assinatura de quem recebeu">` : ''}</div>
          <figcaption>${esc(d.recebedor_nome || '')}<span>Recebido por ${esc(empresa || '')}</span></figcaption></figure>
        <figure><div class="cn-ass-img">${d.assinatura_fornecedor ? `<img src="${esc(d.assinatura_fornecedor)}" alt="Assinatura do fornecedor ou motorista">` : ''}</div>
          <figcaption>${esc(d.motorista_nome || d.fornecedor)}<span>Fornecedor / motorista</span></figcaption></figure>
      </div>`}
    </article>`;
  }

  function textoWhats(d, link, empresa) {
    const linhas = [
      `*${d.tipo === 'ajuste' ? 'Ajuste de saldo' : 'Canhoto de vasilhames'} ${num(d.numero)}*${empresa ? ' · ' + empresa : ''}`,
      `Fornecedor: ${d.fornecedor}`,
      `Data: ${fmtData(d.data)}`,
      `Caixas plásticas: devolveu ${n(d.caixas_trouxe)}, levou ${n(d.caixas_levou)}`,
      `Paletes: devolveu ${n(d.paletes_trouxe)}, levou ${n(d.paletes_levou)}`,
      `*Ficou com você: ${n(d.saldo_caixas_apos)} caixas e ${n(d.saldo_paletes_apos)} paletes${empresa ? ' de ' + empresa : ''}*`,
      '', `Canhoto assinado: ${link}`
    ];
    if (d.cancelado) linhas.unshift('*CANCELADO*' + (d.cancelado_motivo ? ': ' + d.cancelado_motivo : ''));
    return linhas.join('\n');
  }

  // Imagem do canhoto (PNG) para salvar ou compartilhar no WhatsApp.
  function carregar(src) {
    return new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  }
  async function imagem(d, empresa) {
    const W = 1080, P = 64, c = document.createElement('canvas');
    const ajuste = d.tipo === 'ajuste';
    c.width = W; c.height = 1800; // desenha numa folha alta e recorta no fim
    const g = c.getContext('2d');
    const fonte = (peso, tam) => `${peso} ${tam}px "Open Sans", Arial, sans-serif`;
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, c.height);
    g.fillStyle = '#00782c'; g.fillRect(0, 0, W * 0.18, 16); g.fillStyle = '#c4000e'; g.fillRect(W * 0.18, 0, W, 16);
    let y = 90;
    g.fillStyle = '#1e2a3c'; g.font = fonte('bold', 40); g.fillText(ajuste ? 'Ajuste de saldo de vasilhames' : 'Canhoto de vasilhames', P, y);
    g.textAlign = 'right'; g.font = fonte('bold', 40); g.fillText(num(d.numero), W - P, y); g.textAlign = 'left';
    y += 46; g.fillStyle = '#5a6b85'; g.font = fonte('normal', 28); g.fillText(empresa || '', P, y);
    g.textAlign = 'right'; g.fillText(fmtData(d.data), W - P, y); g.textAlign = 'left';
    y += 34; g.fillStyle = '#dde3ec'; g.fillRect(P, y, W - 2 * P, 2);
    const linha = (rot, val) => { y += 56; g.fillStyle = '#5a6b85'; g.font = fonte('normal', 28); g.fillText(rot, P, y); g.fillStyle = '#1e2a3c'; g.font = fonte('bold', 30); g.fillText(String(val).slice(0, 48), P + 240, y); };
    linha('Fornecedor', d.fornecedor + (d.fornecedor_doc ? '  ' + d.fornecedor_doc : ''));
    if (d.motorista_nome) linha('Motorista', d.motorista_nome + (d.motorista_doc ? ' · doc. ' + d.motorista_doc : ''));
    if (d.placa) linha('Placa', d.placa);
    y += 70;
    const cols = [P, P + 380, P + 560, P + 740];
    g.fillStyle = '#f4f6f9'; g.fillRect(P, y - 44, W - 2 * P, 64);
    g.fillStyle = '#5a6b85'; g.font = fonte('bold', 26);
    ['Item', 'Devolveu', 'Levou', 'Ficou com ele'].forEach((t, i) => g.fillText(t, cols[i] + 16, y));
    [['Caixas plásticas', d.caixas_trouxe, d.caixas_levou, d.saldo_caixas_apos], ['Paletes', d.paletes_trouxe, d.paletes_levou, d.saldo_paletes_apos]].forEach((l) => {
      y += 72; g.fillStyle = '#1e2a3c';
      l.forEach((v, i) => { g.font = fonte(i === 3 ? 'bold' : 'normal', 32); g.fillText(i ? n(v) : v, cols[i] + 16, y); });
      g.fillStyle = '#dde3ec'; g.fillRect(P, y + 26, W - 2 * P, 2);
    });
    if (d.observacao) { y += 80; g.fillStyle = '#1e2a3c'; g.font = fonte('normal', 26); g.fillText(('Obs.: ' + d.observacao).slice(0, 70), P, y); }
    if (!ajuste) {
      y += 90;
      const [a1, a2] = await Promise.all([carregar(d.assinatura_recebedor), carregar(d.assinatura_fornecedor)]);
      const larg = (W - 3 * P) / 2, alt = 220;
      [[a1, d.recebedor_nome || '', 'Recebido por ' + (empresa || '')], [a2, d.motorista_nome || d.fornecedor, 'Fornecedor / motorista']].forEach(([img, nome, papel], i) => {
        const x = P + i * (larg + P);
        if (img) { const f = Math.min(larg / img.width, alt / img.height); const w = img.width * f, h = img.height * f; g.drawImage(img, x + (larg - w) / 2, y + (alt - h) / 2, w, h); }
        g.fillStyle = '#1e2a3c'; g.fillRect(x, y + alt + 6, larg, 2);
        g.font = fonte('bold', 28); g.fillText(nome.slice(0, 30), x, y + alt + 48);
        g.fillStyle = '#5a6b85'; g.font = fonte('normal', 24); g.fillText(papel, x, y + alt + 84);
      });
    }
    if (!ajuste) y += 220 + 84; // altura das assinaturas e os nomes embaixo
    const H = y + 120;
    if (d.cancelado) {
      g.save(); g.translate(W / 2, H / 2); g.rotate(-0.35);
      g.strokeStyle = '#c4000e'; g.lineWidth = 10; g.strokeRect(-330, -80, 660, 160);
      g.fillStyle = '#c4000e'; g.font = fonte('bold', 96); g.textAlign = 'center'; g.fillText('CANCELADO', 0, 34); g.restore();
    }
    g.fillStyle = '#8a97ab'; g.font = fonte('normal', 22); g.textAlign = 'center';
    g.fillText('Gerado pelo app Controle de Caixas', W / 2, H - 34);
    const final = document.createElement('canvas'); final.width = W; final.height = H;
    final.getContext('2d').drawImage(c, 0, 0);
    return new Promise((ok) => final.toBlob(ok, 'image/png'));
  }

  window.Canhoto = { html, textoWhats, imagem, num, fmtData };
})();
