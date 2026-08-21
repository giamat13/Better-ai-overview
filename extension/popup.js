const els = {
  enabled: document.getElementById("enabled"),
  splitEnabled: document.getElementById("splitEnabled"),
  renameEnabled: document.getElementById("renameEnabled"),
  panelWidth: document.getElementById("panelWidth"),
  resizeMainWindow: document.getElementById("resizeMainWindow"),
  customLabels: document.getElementById("customLabels"),
  status: document.getElementById("status"),
};

function load() {
  chrome.storage.sync.get(DEFAULT_SETTINGS, (settings) => {
    els.enabled.checked = settings.enabled;
    els.splitEnabled.checked = settings.splitEnabled;
    els.renameEnabled.checked = settings.renameEnabled;
    els.panelWidth.value = settings.panelWidth;
    els.resizeMainWindow.checked = settings.resizeMainWindow;
    els.customLabels.value = (settings.customLabels || []).join("\n");
  });
}

let saveTimer = null;
function save() {
  const settings = {
    enabled: els.enabled.checked,
    splitEnabled: els.splitEnabled.checked,
    renameEnabled: els.renameEnabled.checked,
    panelWidth: Math.max(280, Math.min(900, Number(els.panelWidth.value) || DEFAULT_SETTINGS.panelWidth)),
    resizeMainWindow: els.resizeMainWindow.checked,
    customLabels: els.customLabels.value
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
  };
  chrome.storage.sync.set(settings, () => {
    els.status.textContent = "Saved";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => (els.status.textContent = ""), 1200);
  });
}

Object.values(els).forEach((el) => {
  if (el === els.status) return;
  el.addEventListener("change", save);
});
els.customLabels.addEventListener("blur", save);

load();
