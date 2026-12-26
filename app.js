/* Clipboard Lab - Vanilla JavaScript */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = {
  captures: [], selectedCapture: null, selectedMime: null, selectedPreview: "rendered",
  payloads: [
    { type: "text/plain", text: "Hello Clipboard Lab!" },
    { type: "text/html", text: "<h2 style=\"color:#2563eb\">Hello Clipboard Lab!</h2><p>複数の MIME 形式を試してみましょう。</p>" }
  ],
  historyEnabled: false, db: null
};
let toastTimer;

function toast(message) {
  const el = $("#toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}
function bytes(text) { return new Blob([text]).size; }
function formatSize(n) { return n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`; }
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function makeId() { return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`; }
function addCapture(items, source) {
  const capture = { id: makeId(), timestamp: Date.now(), source, items };
  state.captures.unshift(capture); state.captures = state.captures.slice(0, 30);
  state.selectedCapture = capture.id;
  renderInspector(); renderCompare(); renderHistory();
  if (state.historyEnabled) saveCapture(capture);
  return capture;
}
// クリップボードの貼り付けイベントからキャプチャを作成(ユーザが能動的にキーボードで貼り付けを実施した場合に呼ばれる)
// Files image/pngなどを取得できる
function captureFromPaste(event) {
  const data = event.clipboardData;
  if (!data) return;
  const item = { types: [...data.types], data: {} };
  for (const type of data.types) {
    try { item.data[type] = data.getData(type); } catch { item.data[type] = ""; }
  }
  for (const file of data.files || []) {
    const type = file.type || "application/octet-stream";
    item.data[type] = file;
    if (!item.types.includes(type)) item.types.push(type);
  }
  addCapture([item], "paste event(event.clipboardData)");
}
// ボタンをクリックしたときに呼ばれる(初回はポップアップでユーザに許可を求める必要がある)
// 🔥text/plainしか取得できなかった
// 🔥JSコード上から呼ぼうとする場合には、documentにフォーカスがある状態で、ユーザがクリックなどの操作を行った直後に呼ぶ必要がある(つまり、ユーザが他のウィンドウを操作しているときは呼べないので、例えば、定期的にクリップボードを監視するようなことはできない)
// > app.js:xxx Uncaught (in promise) NotAllowedError: Failed to execute 'read' on 'Clipboard': Document is not focused.
// 次のようにウィンドウ内をクリックしてフォーカスがあたっている状態で呼ばれるようにしないとエラーとなってしまう(ちなみに、上部のウィンドウバーをクリックしてもフォーカスしていないとみなされるので注意)
/*
```
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

await sleep(2000);
readClipboard();
```
*/
async function readClipboard() {
  if (!navigator.clipboard?.read) throw new Error("このブラウザでは Clipboard.read() が利用できません。ページ上で貼り付けを試してください。");
  const clipboardItems = await navigator.clipboard.read();
  const items = [];
  for (const clipItem of clipboardItems) {
    const item = { types: [...clipItem.types], data: {} };
    for (const type of clipItem.types) {
      try { item.data[type] = await clipItem.getType(type); } catch (e) { item.data[type] = `[読み込み不可: ${e.message}]`; }
    }
    items.push(item);
  }
  addCapture(items, "async-read(await navigator.clipboard.read())");
}
function dataText(value) {
  if (value instanceof Blob) return value.text();
  return Promise.resolve(String(value ?? ""));
}
function selectedItem(capture) { return capture?.items?.[0]; }
function renderInspector() {
  const capture = state.captures.find(c => c.id === state.selectedCapture);
  $("#inspector-empty").classList.toggle("hidden", !!capture);
  $("#inspector-content").classList.toggle("hidden", !capture);
  if (!capture) return;
  const item = selectedItem(capture);
  $("#mime-count").textContent = item.types.length;
  $("#mime-list").innerHTML = item.types.map(type => `<button class="mime-item ${state.selectedMime === type ? "active" : ""}" data-mime="${escapeHtml(type)}"><span><i class="mime-tag"></i>${escapeHtml(type)}</span><small>${formatSize(item.data[type] instanceof Blob ? item.data[type].size : bytes(item.data[type] || ""))}</small></button>`).join("");
  if (!item.types.includes(state.selectedMime)) state.selectedMime = item.types[0];
  $("#mime-list").querySelectorAll("button").forEach(btn => btn.addEventListener("click", () => { state.selectedMime = btn.dataset.mime; renderInspector(); }));
  showMimeDetail(capture, state.selectedMime);
}
async function showMimeDetail(capture, type) {
  const value = selectedItem(capture).data[type];
  $("#selected-mime").textContent = type;
  const isBlob = value instanceof Blob;
  const text = isBlob && value.type.startsWith("image/") ? `[画像データ: ${formatSize(value.size)}]` : await dataText(value);
  $("#detail-meta").textContent = `${capture.source.toUpperCase()}  ·  ${new Date(capture.timestamp).toLocaleString()}  ·  ${isBlob ? formatSize(value.size) : formatSize(bytes(text))}`;
  $("#detail-content").textContent = text;
  const visual = $("#detail-visual"); visual.replaceChildren();
  if (isBlob && value.type.startsWith("image/")) {
    const img = document.createElement("img"); img.src = URL.createObjectURL(value); img.alt = "Clipboard image preview"; visual.append(img);
  } else if (type === "text/html" && text) {
    const frame = document.createElement("iframe"); frame.setAttribute("sandbox", ""); frame.title = "Sanitized HTML preview";
    visual.append(frame);
    frame.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'"><body>${text.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\son\w+\s*=\s*(['"]).*?\1/gi, "")}</body>`;
  }
}
async function copySelected() {
  const capture = state.captures.find(c => c.id === state.selectedCapture);
  if (!capture) return;
  const value = selectedItem(capture).data[state.selectedMime];
  const text = await dataText(value);
  await navigator.clipboard.writeText(text); toast("選択した内容をコピーしました");
}
function renderPayloads() {
  $("#payload-editors").innerHTML = state.payloads.map((p, i) => `<div class="payload-card" data-index="${i}"><div class="payload-head"><input aria-label="MIME type" value="${escapeHtml(p.type)}" spellcheck="false"><button title="削除" aria-label="削除">×</button></div><textarea spellcheck="false" aria-label="${escapeHtml(p.type)} のデータ">${escapeHtml(p.text)}</textarea></div>`).join("");
  $$(".payload-card").forEach(card => {
    const i = Number(card.dataset.index);
    $("input", card).addEventListener("input", e => { state.payloads[i].type = e.target.value.trim(); renderPlayPreview(); });
    $("textarea", card).addEventListener("input", e => { state.payloads[i].text = e.target.value; renderPlayPreview(); });
    $("button", card).addEventListener("click", () => { state.payloads.splice(i, 1); renderPayloads(); });
  });
  $("#payload-summary").textContent = `${state.payloads.length} formats · ${formatSize(state.payloads.reduce((n,p)=>n+bytes(p.text),0))}`;
  renderPlayPreview();
}
function renderPlayPreview() {
  const html = state.payloads.find(p => p.type === "text/html")?.text;
  const plain = state.payloads.find(p => p.type === "text/plain")?.text;
  const json = state.payloads.find(p => p.type === "application/json")?.text;
  $("#play-preview-source").textContent = state.payloads.map(p => `--- ${p.type} ---\n${p.text}`).join("\n\n");
  const rendered = $("#play-preview-rendered"); rendered.replaceChildren();
  if (html) {
    const frame = document.createElement("iframe"); frame.setAttribute("sandbox", ""); frame.title = "HTML preview";
    frame.style.cssText = "width:100%;height:230px;border:0;background:white;border-radius:5px";
    frame.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><body>${html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\son\w+\s*=\s*(['"]).*?\1/gi, "")}</body>`;
    rendered.append(frame);
  } else if (json) {
    const pre = document.createElement("pre"); pre.textContent = (() => { try { return JSON.stringify(JSON.parse(json), null, 2); } catch { return json; } })(); rendered.append(pre);
  } else {
    const pre = document.createElement("pre"); pre.textContent = plain || "プレビューできる形式がありません"; rendered.append(pre);
  }
}
async function writeClipboard() {
  const valid = state.payloads.filter(p => p.type && p.type.includes("/") && !p.type.startsWith("web "));
  if (!valid.length) throw new Error("有効な MIME タイプを1つ以上追加してください。");
  if (!navigator.clipboard?.write || !window.ClipboardItem) throw new Error("このブラウザでは複数形式の書き込みに対応していません。");
  const payload = {};
  for (const p of valid) payload[p.type] = new Blob([p.text], { type: p.type });
  await navigator.clipboard.write([new ClipboardItem(payload)]);
  toast(`${valid.length} 形式をクリップボードへ書き込みました`);
}
async function loadCurrentToPlayground() {
  // クリック時点のクリップボードを読み取り、Inspector のキャプチャにも追加する。
  await readClipboard();

  const capture = state.captures.find(c => c.id === state.selectedCapture);
  const item = selectedItem(capture);
  if (!item) throw new Error("クリップボードに読み込めるデータがありません。");

  const payloads = [];
  const skipped = [];
  for (const type of item.types) {
    const value = item.data[type];
    const isText = type.startsWith("text/") || [
      "application/json", "application/xml", "image/svg+xml"
    ].includes(type);

    if (value instanceof Blob) {
      if (isText) payloads.push({ type, text: await value.text() });
      else skipped.push(type);
    } else if (typeof value === "string") {
      // getType に失敗した際のエラーメッセージは編集データに混ぜない。
      if (value.startsWith("[読み込み不可:")) skipped.push(type);
      else if (isText || !type.includes("/")) payloads.push({ type, text: value });
      else skipped.push(type);
    } else {
      skipped.push(type);
    }
  }

  if (!payloads.length) {
    toast("編集可能なテキスト形式がありません。Inspector で内容を確認できます。");
    return;
  }

  state.payloads = payloads;
  renderPayloads();
  toast(skipped.length
    ? `${payloads.length} 形式を読み込みました（${skipped.length} バイナリ形式は編集欄の対象外）`
    : `${payloads.length} 形式を読み込みました。編集できます`);
}
function renderCompare() {
  const options = state.captures.map((c,i) => `<option value="${c.id}">${i+1}. ${new Date(c.timestamp).toLocaleTimeString()} · ${c.source} · ${c.items[0]?.types.length || 0} formats</option>`).join("");
  $("#compare-a").innerHTML = options; $("#compare-b").innerHTML = options;
  if (state.captures.length > 1) $("#compare-b").selectedIndex = 1;
  updateCompare();
}
async function compareText() {
  const a = state.captures.find(c => c.id === $("#compare-a").value);
  const b = state.captures.find(c => c.id === $("#compare-b").value);
  if (!a || !b) { $("#compare-result").textContent = "比較するキャプチャが不足しています。"; return; }
  const ai = selectedItem(a), bi = selectedItem(b), at = new Set(ai.types), bt = new Set(bi.types);
  const added = [...bt].filter(t => !at.has(t)), removed = [...at].filter(t => !bt.has(t));
  const common = [...at].filter(t => bt.has(t));
  const lines = [];
  added.forEach(t => lines.push(`<div class="diff-added">＋ ${escapeHtml(t)} — B で追加</div>`));
  removed.forEach(t => lines.push(`<div class="diff-removed">－ ${escapeHtml(t)} — B で削除</div>`));
  for (const t of common) {
    const av = await dataText(ai.data[t]), bv = await dataText(bi.data[t]);
    lines.push(`<div>${av === bv ? "＝" : "≠"} ${escapeHtml(t)} — ${av === bv ? "同一" : `内容が異なる (${formatSize(bytes(av))} → ${formatSize(bytes(bv))})`}</div>`);
  }
  $("#compare-content-a").textContent = ai.types.map(t => `--- ${t} ---\n${String(ai.data[t] instanceof Blob ? `[binary ${ai.data[t].size} bytes]` : ai.data[t])}`).join("\n\n");
  $("#compare-content-b").textContent = bi.types.map(t => `--- ${t} ---\n${String(bi.data[t] instanceof Blob ? `[binary ${bi.data[t].size} bytes]` : bi.data[t])}`).join("\n\n");
  $("#compare-result").innerHTML = lines.join("") || "差分はありません。";
}
function updateCompare() { compareText(); }
function renderHistory() {
  const list = $("#history-list");
  if (!state.captures.length) { list.innerHTML = '<div class="empty-state"><strong>履歴はありません</strong><span>Inspector でクリップボードを取得すると、ここに表示されます。</span></div>'; return; }
  list.innerHTML = state.captures.map((c,i) => `<div class="history-row"><div><strong>${String(i+1).padStart(2,"0")} / ${escapeHtml(c.source)}</strong><small>${new Date(c.timestamp).toLocaleString()} · ${c.items[0]?.types.map(escapeHtml).join(", ")}</small></div><button data-id="${c.id}">Inspector で開く</button></div>`).join("");
  $$("button", list).forEach(btn => btn.addEventListener("click", () => { state.selectedCapture = btn.dataset.id; state.selectedMime = null; switchView("inspector"); renderInspector(); }));
}
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("clipboard-lab", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("captures", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
}
async function saveCapture(capture) {
  try {
    state.db ||= await openDB();
    const safe = { ...capture, items: capture.items.map(item => ({ types: item.types, data: Object.fromEntries(Object.entries(item.data).map(([k,v]) => [k, v instanceof Blob ? v : String(v)])) })) };
    const tx = state.db.transaction("captures", "readwrite"); tx.objectStore("captures").put(safe);
  } catch (e) { toast(`履歴を保存できません: ${e.message}`); }
}
async function clearSavedHistory() {
  if (!state.db) state.db = await openDB();
  const tx = state.db.transaction("captures", "readwrite"); tx.objectStore("captures").clear();
}
function switchView(name) {
  $$(".tab").forEach(t => t.classList.toggle("active", t.dataset.view === name));
  $$(".view").forEach(v => v.classList.toggle("active", v.id === `view-${name}`));
}
function setupCapabilities() {
  const secure = window.isSecureContext;
  $("#secure-status").textContent = secure ? "● SECURE CONTEXT" : "○ NOT SECURE";
  $("#secure-status").style.color = secure ? "var(--accent)" : "var(--red)";
  const caps = [`Paste Event: available`, `Async Read: ${navigator.clipboard?.read ? "yes" : "no"}`, `Async Write: ${navigator.clipboard?.write ? "yes" : "no"}`, `ClipboardItem: ${window.ClipboardItem ? "yes" : "no"}`];
  $("#capability-summary").textContent = caps.join("  ·  ");
}
function setupEvents() {
  document.addEventListener("paste", captureFromPaste);
  $$(".tab").forEach(t => t.addEventListener("click", () => switchView(t.dataset.view)));
  $("#paste-read").addEventListener("click", () => readClipboard().catch(e => toast(e.message)));
  $("#clear-inspector").addEventListener("click", () => { state.captures = []; state.selectedCapture = null; renderInspector(); renderCompare(); renderHistory(); });
  $("#copy-selected").addEventListener("click", () => copySelected().catch(e => toast(e.message)));
  $("#add-mime").addEventListener("click", () => { state.payloads.push({ type: "application/x-example", text: "custom payload" }); renderPayloads(); });
  $("#write-clipboard").addEventListener("click", () => writeClipboard().catch(e => toast(e.message)));
  $("#load-current").addEventListener("click", () => loadCurrentToPlayground().catch(e => toast(e.message)));
  $("#add-sample").addEventListener("click", () => { state.payloads = [{type:"text/plain",text:"Hello from Clipboard Lab!"},{type:"text/html",text:"<h1>Clipboard Lab</h1><p><strong>Rich text</strong> clipboard sample.</p>"},{type:"application/json",text:'{\n  "name": "Clipboard Lab",\n  "mime": ["text/plain", "text/html"],\n  "experiment": true\n}'}]; renderPayloads(); });
  $$(".preview-tab").forEach(t => t.addEventListener("click", () => { state.selectedPreview = t.dataset.preview; $$(".preview-tab").forEach(x=>x.classList.toggle("active",x===t)); $("#play-preview-rendered").classList.toggle("hidden",state.selectedPreview!=="rendered"); $("#play-preview-source").classList.toggle("hidden",state.selectedPreview!=="source"); }));
  $("#compare-a").addEventListener("change", updateCompare); $("#compare-b").addEventListener("change", updateCompare);
  $("#history-toggle").addEventListener("click", async () => { state.historyEnabled = !state.historyEnabled; $("#history-toggle").textContent = `履歴保存：${state.historyEnabled ? "ON" : "OFF"}`; $("#history-toggle").classList.toggle("primary", state.historyEnabled); if(state.historyEnabled) { try { state.db ||= await openDB(); toast("これ以降のキャプチャをこのブラウザに保存します"); } catch(e) { state.historyEnabled=false; toast(e.message); } } else toast("永続保存を停止しました"); });
  $("#clear-history").addEventListener("click", () => { state.captures=[]; state.selectedCapture=null; renderInspector(); renderCompare(); renderHistory(); clearSavedHistory().catch(()=>{}); toast("履歴を消去しました"); });
  $("#theme-toggle").addEventListener("click", () => document.body.classList.toggle("light"));
  const dz = $("#dropzone");
  ["dragenter","dragover"].forEach(ev => dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.add("dragover")}));
  ["dragleave","drop"].forEach(ev => dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.remove("dragover")}));
  dz.addEventListener("drop", e => {
    const files = [...e.dataTransfer.files];
    if (files.length) addCapture(files.map(file=>({types:[file.type||"application/octet-stream"],data:{[file.type||"application/octet-stream"]:file}})), "drop");
    else if (e.dataTransfer.types.length) { const item={types:[...e.dataTransfer.types],data:{}}; item.types.forEach(t=>item.data[t]=e.dataTransfer.getData(t)); addCapture([item],"drop"); }
  });
}
function init() { setupCapabilities(); setupEvents(); renderPayloads(); renderInspector(); renderHistory(); renderCompare(); if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(()=>{}); }
init();

// 次の古い手法は今現在ではブラウザのセキュリティ制限により、ユーザが能動的に貼り付け操作を行った場合以外ではクリップボードの内容を取得できないため、実際には使えない
/*
const textarea = document.createElement('textarea');
textarea.style.cssText = 'position:fixed;opacity:0';
document.body.appendChild(textarea);
textarea.focus();
document.execCommand('paste');
const text = textarea.value;
document.body.removeChild(textarea);
*/
// console.log('クリップボードの内容:', text);
