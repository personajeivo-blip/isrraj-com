
/* Isrraj.com — complemento de carga de videojuegos ZIP */
(() => {
  "use strict";

  const SUPABASE_URL = "https://iakssukbzelvaidoplyd.supabase.co";
  const SUPABASE_KEY = "sb_publishable_55jp8NepnFmyF4hOPI3dRQ_Ihgad2M7";
  const BUCKET = "game-files";

  const MAX_ZIP_BYTES = 30 * 1024 * 1024;
  const MAX_TOTAL_BYTES = 120 * 1024 * 1024;
  const MAX_FILE_BYTES = 50 * 1024 * 1024;
  const MAX_FILES = 180;

  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const $ = id => document.getElementById(id);

  function mimeType(path) {
    const ext = path.split(".").pop().toLowerCase();
    const types = {
      html: "text/html",
      htm: "text/html",
      css: "text/css",
      js: "application/javascript",
      mjs: "application/javascript",
      json: "application/json",
      txt: "text/plain",
      xml: "application/xml",
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      webp: "image/webp",
      gif: "image/gif",
      svg: "image/svg+xml",
      mp3: "audio/mpeg",
      ogg: "audio/ogg",
      wav: "audio/wav",
      mp4: "video/mp4",
      webm: "video/webm",
      woff: "font/woff",
      woff2: "font/woff2",
      ttf: "font/ttf",
      wasm: "application/wasm",
      ico: "image/x-icon"
    };

    return types[ext] || "application/octet-stream";
  }

  function addStyle() {
    if ($("isrraj-game-upload-style")) return;

    const style = document.createElement("style");
    style.id = "isrraj-game-upload-style";
    style.textContent = `
      .ig-upload {
        margin:16px 0;
        padding:16px;
        border:1px dashed #55e5d0;
        border-radius:14px;
        background:#0b1525;
      }
      .ig-upload label {
        display:block;
        margin-bottom:8px;
        color:#dce8fa;
        font-weight:750;
        font-size:13px;
      }
      .ig-upload input {
        display:block;
        width:100%;
        max-width:100%;
        color:#dce8fa;
      }
      .ig-upload small {
        display:block;
        color:#9caac5;
        line-height:1.5;
        margin-top:8px;
      }
      .ig-progress {
        height:8px;
        border-radius:99px;
        background:#26334f;
        overflow:hidden;
        margin-top:12px;
      }
      .ig-progress>span {
        display:block;
        width:0;
        height:100%;
        background:#55e5d0;
        transition:width .2s;
      }
      .ig-status {
        font-size:12px;
        color:#9caac5;
        margin-top:8px;
        overflow-wrap:anywhere;
      }
      .ig-status.error { color:#ff9db1; }
      .ig-status.success { color:#8af0d7; }
    `;
    document.head.appendChild(style);
  }

  function loadJSZip() {
    if (window.JSZip) return Promise.resolve();
    if (window.__isrrajZipPromise) return window.__isrrajZipPromise;

    window.__isrrajZipPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src =
        "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";
      script.onload = resolve;
      script.onerror = () =>
        reject(new Error("No se pudo cargar el lector ZIP. Comprueba tu conexión y recarga el panel."));
      document.head.appendChild(script);
    });

    return window.__isrrajZipPromise;
  }

  function validSlug(value) {
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) &&
      value.length <= 60;
  }

  function safePath(path) {
    const normalized = String(path).replace(/\\/g, "/");

    if (
      !normalized ||
      normalized.startsWith("/") ||
      /^[a-z]:/i.test(normalized)
    ) return false;

    return !normalized.split("/").some(part =>
      part === ".." || part === ""
    );
  }

  function setStatus(status, message, percent) {
    if (!status) return;

    status.className =
      "ig-status" + (percent === 100 ? " success" : "");

    status.textContent = message;

    const bar = status.parentElement.querySelector(
      ".ig-progress span"
    );

    if (bar && Number.isFinite(percent)) {
      bar.style.width = `${percent}%`;
    }
  }

  async function prepareAndUpload(file, slug, status) {
    if (!file) {
      throw new Error("Selecciona un archivo ZIP.");
    }

    if (!validSlug(slug)) {
      throw new Error(
        "Completa el identificador con minúsculas, números y guiones. Ejemplo: isrraj-run."
      );
    }

    if (file.size > MAX_ZIP_BYTES) {
      throw new Error("El ZIP supera el límite de 30 MB.");
    }

    await loadJSZip();

    setStatus(status, "Revisando el paquete ZIP…", 0);

    const zip = await window.JSZip.loadAsync(file, {
      checkCRC32: true
    });

    const allFiles = Object.values(zip.files).filter(
      entry => !entry.dir
    );

    if (!allFiles.length || allFiles.length > MAX_FILES) {
      throw new Error(
        `El ZIP debe contener entre 1 y ${MAX_FILES} archivos.`
      );
    }

    for (const entry of allFiles) {
      if (!safePath(entry.name)) {
        throw new Error(
          "El ZIP contiene una ruta de archivo no permitida."
        );
      }

      if (
        entry.unixPermissions &&
        (entry.unixPermissions & 0xF000) === 0xA000
      ) {
        throw new Error(
          "El ZIP contiene un enlace simbólico no permitido."
        );
      }
    }

    let prefix = "";

    const hasRootIndex = allFiles.some(entry =>
      entry.name.replace(/\\/g, "/").toLowerCase() === "index.html"
    );

    if (!hasRootIndex) {
      const candidates = allFiles.filter(entry =>
        /^[^/]+\/index\.html$/i.test(
          entry.name.replace(/\\/g, "/")
        )
      );

      if (candidates.length !== 1) {
        throw new Error(
          "El ZIP debe incluir index.html en la raíz o dentro de una única carpeta principal."
        );
      }

      prefix =
        candidates[0].name.replace(/\\/g, "/").split("/")[0] + "/";
    }

    const files = allFiles
      .map(entry => ({
        entry,
        path: entry.name.replace(/\\/g, "/").slice(prefix.length)
      }))
      .filter(item =>
        item.path &&
        !item.path.startsWith("__MACOSX/") &&
        !item.path.endsWith(".DS_Store")
      );

    if (!files.some(item =>
      item.path.toLowerCase() === "index.html"
    )) {
      throw new Error(
        "No se encontró index.html en el nivel principal del juego."
      );
    }

    let total = 0;
    const prepared = [];

    for (const item of files) {
      const originalBlob = await item.entry.async("blob");

      if (originalBlob.size > MAX_FILE_BYTES) {
        throw new Error(
          `El archivo ${item.path} supera 50 MB.`
        );
      }

      total += originalBlob.size;

      if (total > MAX_TOTAL_BYTES) {
        throw new Error(
          "El juego descomprimido supera el límite de 120 MB."
        );
      }

      const contentType = mimeType(item.path);

      // Asignamos explícitamente el tipo MIME al archivo.
      const typedBlob = new Blob([originalBlob], {
        type: contentType
      });

      prepared.push({
        path: item.path,
        blob: typedBlob,
        contentType
      });
    }

    const {
      data: { session },
      error: sessionError
    } = await client.auth.getSession();

    if (sessionError || !session) {
      throw new Error(
        "Tu sesión expiró. Inicia sesión nuevamente en el panel."
      );
    }

    const {
      data: profile,
      error: profileError
    } = await client
      .from("profiles")
      .select("role")
      .eq("id", session.user.id)
      .single();

    if (profileError || profile?.role !== "admin") {
      throw new Error(
        "No se pudo verificar el rol de administrador."
      );
    }

    let uploaded = 0;

    for (const item of prepared) {
      const objectPath = `${slug}/${item.path}`;

      const { error } = await client.storage
        .from(BUCKET)
        .upload(objectPath, item.blob, {
          contentType: item.contentType,
          cacheControl: "60",
          upsert: true
        });

      if (error) {
        throw new Error(
          `No se pudo subir ${item.path}: ${error.message}`
        );
      }

      uploaded++;

      setStatus(
        status,
        `Subiendo archivos: ${uploaded} de ${prepared.length}`,
        Math.round(uploaded / prepared.length * 100)
      );
    }

    const { data } = client.storage
      .from(BUCKET)
      .getPublicUrl(`${slug}/index.html`);

    if (!data?.publicUrl) {
      throw new Error(
        "No se pudo obtener la dirección pública del juego."
      );
    }

    return data.publicUrl;
  }

  function enhanceGameEditor() {
    const form = $("editForm");

    if (!form || $("igGameZip")) return;

    const title = $("modalTitle")?.textContent || "";

    if (!/juegos/i.test(title)) return;

    const slugInput = form.querySelector('[name="slug"]');
    const urlInput = form.querySelector('[name="game_url"]');

    if (!slugInput || !urlInput) return;

    const field = document.createElement("div");
    field.className = "ig-upload wide";

    field.innerHTML = `
      <label for="igGameZip">
        📦 Archivo del videojuego (ZIP)
      </label>

      <input
        id="igGameZip"
        type="file"
        accept=".zip,application/zip"
      >

      <small>
        El ZIP debe incluir index.html y sus archivos CSS,
        JavaScript, imágenes y sonidos.
        Máximo 30 MB comprimido y 120 MB descomprimido.
      </small>

      <div class="ig-progress">
        <span></span>
      </div>

      <div class="ig-status" id="igGameZipStatus">
        Si no seleccionas un ZIP, puedes conservar la URL externa.
      </div>
    `;

    const fields = form.querySelector(".formgrid") || form;
    fields.appendChild(field);

    urlInput.placeholder =
      "Se completará automáticamente al subir el ZIP";

    urlInput.removeAttribute("required");

    const originalSubmit = form.onsubmit;

    if (typeof originalSubmit !== "function") {
      setStatus(
        $("igGameZipStatus"),
        "No se encontró el guardado original del formulario.",
        0
      );
      return;
    }

    form.onsubmit = async function(event) {
      const zipFile = $("igGameZip")?.files?.[0];

      if (!zipFile) {
        return originalSubmit.call(this, event);
      }

      event.preventDefault();
      event.stopImmediatePropagation();

      const submitButton = form.querySelector(
        'button[type="submit"],button:not([type])'
      );

      if (submitButton) submitButton.disabled = true;

      try {
        const slug = slugInput.value.trim();

        setStatus(
          $("igGameZipStatus"),
          "Preparando subida…",
          0
        );

        const publicUrl = await prepareAndUpload(
          zipFile,
          slug,
          $("igGameZipStatus")
        );

        urlInput.value = publicUrl;

        setStatus(
          $("igGameZipStatus"),
          "Archivos subidos. Guardando los datos del juego…",
          100
        );

        await originalSubmit.call(this, event);

      } catch (error) {
        setStatus(
          $("igGameZipStatus"),
          error.message || String(error),
          0
        );

        $("igGameZipStatus").classList.add("error");

        if (submitButton) {
          submitButton.disabled = false;
        }
      }
    };
  }

  function install() {
    addStyle();

    if (typeof window.openEditor !== "function") {
      setTimeout(install, 300);
      return;
    }

    if (window.openEditor.__isrrajZipWrapped) return;

    const originalOpenEditor = window.openEditor;

    const wrapped = function(key, id) {
      const result = originalOpenEditor.apply(this, arguments);

      if (key === "games") {
        setTimeout(enhanceGameEditor, 0);
      }

      return result;
    };

    wrapped.__isrrajZipWrapped = true;
    window.openEditor = wrapped;
  }

  install();
})();
