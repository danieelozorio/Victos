// Leitura dos números das notas numa foto com vários canhotos.
// Roda no próprio celular (Tesseract.js); a foto não sai do aparelho para ser lida.
(function () {
  const CDN = 'https://cdn.jsdelivr.net/npm/';
  const URLS = {
    script: CDN + 'tesseract.js@5.1.1/dist/tesseract.min.js',
    workerPath: CDN + 'tesseract.js@5.1.1/dist/worker.min.js',
    corePath: CDN + 'tesseract.js-core@5.1.1',
    langPath: CDN + '@tesseract.js-data/eng@1.0.0/4.0.0_best_int'
  };

  let carregando = null;
  function carregarScript() {
    if (window.Tesseract) return Promise.resolve();
    if (carregando) return carregando;
    carregando = new Promise((ok, erro) => {
      const s = document.createElement('script'); s.src = URLS.script; s.async = true;
      s.onload = () => ok(); s.onerror = () => { carregando = null; erro(new Error('Não foi possível baixar o leitor de números. Confira a internet.')); };
      document.head.appendChild(s);
    });
    return carregando;
  }

  // Prepara a imagem: tons de cinza, contraste e tamanho bom para leitura.
  async function preparar(arquivo, maior) {
    const bmp = await createImageBitmap(arquivo, { imageOrientation: 'from-image' }).catch(() => null);
    let img = bmp;
    if (!img) img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('Não foi possível abrir a foto.')); i.src = URL.createObjectURL(arquivo); });
    const w0 = img.width, h0 = img.height, f = Math.min(maior / Math.max(w0, h0), 2); // reduz foto grande, amplia foto pequena
    const c = document.createElement('canvas'); c.width = Math.round(w0 * f); c.height = Math.round(h0 * f);
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  function cinza(c) {
    const g = c.getContext('2d', { willReadFrequently: true }), d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      let v = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      v = Math.max(0, Math.min(255, (v - 128) * 1.5 + 140)); // mais contraste, fundo mais claro
      p[i] = p[i + 1] = p[i + 2] = v;
    }
    g.putImageData(d, 0, 0);
    return c;
  }

  // Tira os números das notas do texto lido.
  // forte = só os formatos inconfundíveis (000.012.345 ou "Nº 12345"); sem forte, inclui a linha acima de "SÉRIE".
  function extrair(texto, forte) {
    const t = String(texto || '').replace(/[Oo](?=\d)/g, '0').replace(/(?<=\d)[Oo]/g, '0');
    const achados = [];
    const add = (bruto) => {
      const dig = String(bruto).replace(/\D/g, '').replace(/^0+/, '');
      if (dig.length >= 3 && dig.length <= 9 && !achados.includes(dig)) achados.push(dig);
    };
    // 1) Formato da DANFE: 000.012.345 (aceita vírgula ou espaço no lugar do ponto)
    for (const m of t.matchAll(/(?<![\d/])(\d{3}) ?[.,] ?(\d{3}) ?[.,] ?(\d{3})(?![\d/])/g)) add(m[1] + m[2] + m[3]);
    // 2) Depois de "Nº", "N°", "No", "NF": o número que vem em seguida
    for (const m of t.matchAll(/\bN[ \t]*(?:[º°o0.:]|F(?:-?e)?)?[ \t]*[º°.:]?[ \t]*((?:\d[\d., ]{1,12})?\d)(?![\d/])/gi)) {
      const dig = m[1].replace(/\D/g, '');
      if (dig.length >= 3 && dig.length <= 9) add(dig);
    }
    if (forte) return achados;
    // 3) O número fica logo acima de "SÉRIE": pega a linha anterior (o "Nº" às vezes sai como M, W, | ...)
    const linhas = t.split(/\n/).map((l) => l.trim()).filter(Boolean);
    linhas.forEach((l, i) => {
      if (!/S[EÉ]R[I1l]E/i.test(l)) return;
      for (let k = i - 1; k >= Math.max(0, i - 2); k--) {
        const m = linhas[k].replace(/[Il|](?=\d)/g, '').match(/(\d[\d.]{3,10}\d)\s*$/);
        if (m) { add(m[1]); break; }
      }
    });
    return achados;
  }

  let trabalhador = null, atual = null;
  async function obterTrabalhador(progresso) {
    atual = progresso;
    await carregarScript();
    if (!trabalhador) {
      trabalhador = await window.Tesseract.createWorker('eng', 1, {
        workerPath: URLS.workerPath, corePath: URLS.corePath, langPath: URLS.langPath,
        logger: (m) => { if (atual && m && typeof m.progress === 'number') atual(m.status, m.progress); }
      });
      await trabalhador.setParameters({ tessedit_pageseg_mode: '11', preserve_interword_spaces: '1' });
    }
    return trabalhador;
  }

  // Gira a imagem (90 = horário, 270 = anti-horário)
  function girar(c, graus) {
    if (!graus) return c;
    const r = document.createElement('canvas'); r.width = c.height; r.height = c.width;
    const g = r.getContext('2d', { willReadFrequently: true });
    g.translate(r.width / 2, r.height / 2); g.rotate(graus * Math.PI / 180); g.drawImage(c, -c.width / 2, -c.height / 2);
    return r;
  }

  // Palavras com posição, de todos os blocos que o Tesseract devolve.
  function palavras(data) {
    if (data.words && data.words.length) return data.words;
    const l = [];
    (data.blocks || []).forEach((b) => (b.paragraphs || []).forEach((p) => (p.lines || []).forEach((ln) => (ln.words || []).forEach((w) => l.push(w)))));
    return l;
  }
  function recorte(c, x0, y0, x1, y1, escala) {
    x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0));
    x1 = Math.min(c.width, Math.round(x1)); y1 = Math.min(c.height, Math.round(y1));
    if (x1 - x0 < 8 || y1 - y0 < 8) return null;
    const r = document.createElement('canvas'); r.width = (x1 - x0) * escala; r.height = (y1 - y0) * escala;
    const g = r.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.fillStyle = '#fff'; g.fillRect(0, 0, r.width, r.height);
    g.drawImage(c, x0, y0, x1 - x0, y1 - y0, 0, 0, r.width, r.height);
    return r;
  }
  const PALAVRA_SERIE = /^S[EÉ3][RK][I1lÍ|]?[EÉ]?$/i;
  const PALAVRA_NFE = /^N[FE]-?[EÉ3]$/i;

  // Lê a foto e devolve { numeros: ['12345', ...], texto }.
  // 1) Lê a foto inteira em pé e girada (os canhotos podem estar deitados ou em pé) e acha onde está "SÉRIE".
  // 2) Recorta o pedaço logo acima de cada "SÉRIE" (onde fica o Nº da nota), amplia e lê só os dígitos.
  async function ler(arquivo, progresso, angulos = [0, 90, 270]) {
    const total = angulos.length + 1;
    const etapa = (i) => (status, p) => { if (progresso) progresso(status, /recogniz/i.test(status) ? (i + p) / total : p); };
    const w = await obterTrabalhador(etapa(0));
    const base = cinza(await preparar(arquivo, 2400));
    const numeros = [], textos = [], alvos = [];
    const add = (n) => { if (n && !numeros.includes(n)) numeros.push(n); };
    await w.setParameters({ tessedit_pageseg_mode: '11', tessedit_char_whitelist: '' });
    for (let i = 0; i < angulos.length; i++) {
      atual = etapa(i);
      const img = girar(base, angulos[i]);
      const { data } = await w.recognize(img, {}, { text: true, blocks: true });
      textos.push(data.text);
      extrair(data.text).forEach(add);
      palavras(data).forEach((p) => {
        const txt = String(p.text || '').trim(), b = p.bbox, pw = b.x1 - b.x0, ph = b.y1 - b.y0;
        if (pw < 8 || ph < 4) return;
        // o número fica logo acima de "SÉRIE" e logo abaixo de "NF-E"
        if (PALAVRA_SERIE.test(txt)) alvos.push({ img, x0: b.x0 - 1.2 * pw, x1: b.x0 + 3.2 * pw, y0: b.y0 - 3.4 * ph, y1: b.y0 - 0.05 * ph, sh: ph });
        else if (PALAVRA_NFE.test(txt)) alvos.push({ img, x0: b.x0 - 2.2 * pw, x1: b.x1 + 2.2 * pw, y0: b.y1 + 0.1 * ph, y1: b.y1 + 3.6 * ph, sh: ph });
      });
    }
    // segunda passada: só os recortes, lendo cada um em alguns tamanhos e ficando com o número que mais aparece
    if (alvos.length) {
      const doTexto = numeros.splice(0); // o que veio da leitura geral só entra se nenhum recorte achou nada parecido
      for (let k = 0; k < alvos.length; k++) {
        atual = (status, p) => { if (progresso) progresso(status, (angulos.length + (k + p) / alvos.length) / total); };
        const a = alvos[k], votos = {};
        for (const [alvo, psm] of [[20, '11'], [16, '11'], [26, '11'], [20, '7']]) {
          const r = recorte(a.img, a.x0, a.y0, a.x1, a.y1, Math.min(3, Math.max(0.5, alvo / a.sh)));
          if (!r) break;
          await w.setParameters({ tessedit_pageseg_mode: psm, tessedit_char_whitelist: '' });
          const { data } = await w.recognize(r);
          textos.push('[recorte ' + k + '] ' + data.text);
          (data.text.replace(/[Oo](?=\d)/g, '0').match(/\d[\d.]*\d/g) || []).map((x) => x.replace(/\D/g, '').replace(/^0+/, ''))
            .filter((x) => x.length >= 4 && x.length <= 9).forEach((x) => { votos[x] = (votos[x] || 0) + 1; });
        }
        const melhor = Object.entries(votos).sort((x, y) => y[1] - x[1] || y[0].length - x[0].length)[0];
        // vale com 2 leituras iguais, ou com 1 se a leitura geral também viu esse número
        if (melhor && (melhor[1] >= 2 || doTexto.includes(melhor[0]))) add(melhor[0]);
      }
      if (!numeros.length) doTexto.forEach(add);
      else textos.slice(0, angulos.length).forEach((t) => extrair(t, true).forEach(add));
      await w.setParameters({ tessedit_pageseg_mode: '11', tessedit_char_whitelist: '' });
    }
    return { numeros, texto: textos.join('\n----\n') };
  }

  // Versão menor da foto para guardar (JPEG ~1600 px)
  async function reduzir(arquivo, maior = 1800, qualidade = 0.72) {
    const c = await preparar(arquivo, maior);
    return new Promise((ok) => c.toBlob(ok, 'image/jpeg', qualidade));
  }

  window.LerCanhotos = { ler, extrair, reduzir, URLS };
})();
