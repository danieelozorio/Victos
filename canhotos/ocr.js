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
    const w0 = img.width, h0 = img.height, f = Math.min(1, maior / Math.max(w0, h0));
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
  function extrair(texto) {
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
    return achados;
  }

  let trabalhador = null;
  async function obterTrabalhador(progresso) {
    await carregarScript();
    if (!trabalhador) {
      trabalhador = await window.Tesseract.createWorker('eng', 1, {
        workerPath: URLS.workerPath, corePath: URLS.corePath, langPath: URLS.langPath,
        logger: (m) => { if (progresso && m && typeof m.progress === 'number') progresso(m.status, m.progress); }
      });
      await trabalhador.setParameters({ tessedit_pageseg_mode: '11', preserve_interword_spaces: '1' });
    }
    return trabalhador;
  }

  // Lê a foto e devolve { numeros: ['12345', ...], texto }
  async function ler(arquivo, progresso) {
    const w = await obterTrabalhador(progresso);
    const c = cinza(await preparar(arquivo, 2600));
    const { data } = await w.recognize(c);
    return { numeros: extrair(data.text), texto: data.text };
  }

  // Versão menor da foto para guardar (JPEG ~1600 px)
  async function reduzir(arquivo, maior = 1800, qualidade = 0.72) {
    const c = await preparar(arquivo, maior);
    return new Promise((ok) => c.toBlob(ok, 'image/jpeg', qualidade));
  }

  window.LerCanhotos = { ler, extrair, reduzir, URLS };
})();
