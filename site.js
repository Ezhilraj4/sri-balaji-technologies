const names = {
  "ball": "Brass ball valves",
  "check": "Non return valves",
  "cock": "Brass cocks",
  "nipple": "Extension nipples",
  "nrv": "One inch brass NRV",
  "ferrule": "Brass ferrule cock"
};
const cart = new Map();
const dialog = document.querySelector("#quote");
const form = document.querySelector("#order-form");
const items = document.querySelector("#items");
const count = document.querySelector("#cart-count");
const cartMessage = document.querySelector("#cart-message");
const status = document.querySelector("#order-status");
const send = document.querySelector("#send-order");
let pending = false;
let lastBody;
let requestId;

function updateCount() {
  const total = [...cart.values()].reduce((sum, amount) => sum + amount, 0);
  count.textContent = total;
  document.querySelector("#dock-count").textContent = total;
  send.disabled = pending || cart.size === 0;
}

function renderItems() {
  items.replaceChildren();
  if (!cart.size) {
    const link = document.createElement("a");
    link.href = "#products";
    link.textContent = "Choose products to request a quote.";
    link.addEventListener("click", () => dialog.close());
    items.append(link);
  }
  for (const [id, quantity] of cart) {
    const row = document.createElement("div");
    row.className = "order-row";
    const title = document.createElement("strong");
    title.textContent = names[id];
    const controls = document.createElement("div");
    controls.className = "order-controls";
    const label = document.createElement("label");
    label.textContent = "Qty";
    const input = document.createElement("input");
    input.type = "number";
    input.min = "1";
    input.max = "100000";
    input.step = "1";
    input.required = true;
    input.value = quantity;
    input.setAttribute("form", "order-form");
    input.setAttribute("aria-label", "Quantity for " + names[id]);
    input.disabled = pending;
    input.addEventListener("input", () => {
      if (input.validity.valid) {
        cart.set(id, input.valueAsNumber);
        updateCount();
      }
    });
    label.append(input);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "icon-button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Remove " + names[id]);
    remove.disabled = pending;
    remove.addEventListener("click", () => {
      cart.delete(id);
      renderItems();
      updateCount();
      (items.querySelector("button, a") || document.querySelector("#close-quote")).focus();
    });
    controls.append(label, remove);
    row.append(title, controls);
    items.append(row);
  }
}

document.querySelectorAll("[data-product]").forEach((button) => {
  button.addEventListener("click", () => {
    const id = button.dataset.product;
    cart.set(id, Math.min((cart.get(id) || 0) + 1, 100000));
    cartMessage.textContent = names[id] + " · " + cart.get(id) + " in your quote request";
    status.textContent = "";
    updateCount();
  });
});
document.querySelectorAll("[data-open-quote]").forEach((button) => {
  button.addEventListener("click", () => {
    renderItems();
    dialog.showModal();
  });
});
const closeQuote = document.querySelector("#close-quote");
closeQuote.addEventListener("click", () => dialog.close());
dialog.addEventListener("cancel", (event) => {
  if (pending) event.preventDefault();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (pending || cart.size === 0 || !form.reportValidity()) return;

  const payload = {
    ...Object.fromEntries(new FormData(form)),
    items: [...cart].map(([id, quantity]) => ({ id, quantity })),
  };
  const body = JSON.stringify(payload);
  if (body !== lastBody) {
    requestId = crypto.randomUUID();
    lastBody = body;
  }

  pending = true;
  closeQuote.disabled = true;
  updateCount();
  renderItems();
  status.textContent = "Sending your request…";
  form.setAttribute("aria-busy", "true");
  for (const control of form.elements) control.disabled = true;
  try {
    const response = await fetch("/api/order", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Order-Request": requestId },
      body,
    });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      status.textContent = result.error || "Your request couldn’t be sent. Please try again.";
      return;
    }
    status.textContent = "Quote request sent. The team will reply to the email you provided.";
    form.reset();
    cart.clear();
    cartMessage.textContent = "";
    lastBody = undefined;
  } catch {
    status.textContent = "We couldn’t confirm your request. Please try again or contact us directly.";
  } finally {
    pending = false;
    closeQuote.disabled = false;
    form.removeAttribute("aria-busy");
    for (const control of form.elements) control.disabled = false;
    renderItems();
    updateCount();
  }
});
updateCount();
