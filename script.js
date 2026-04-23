const SERVICE_FEE = 25;

const cart = new Map();

const cartItemsContainer = document.getElementById("cart-items");
const cartCount = document.getElementById("cart-count");
const cartSubtotal = document.getElementById("cart-subtotal");
const cartTotal = document.getElementById("cart-total");
const serviceFee = document.getElementById("service-fee");
const statusBanner = document.getElementById("status-banner");
const openCheckoutButton = document.getElementById("open-checkout");
const checkoutModal = document.getElementById("checkout-modal");
const closeCheckoutButton = document.getElementById("close-checkout");
const checkoutItemsContainer = document.getElementById("checkout-items");
const checkoutSubtotal = document.getElementById("checkout-subtotal");
const checkoutTotal = document.getElementById("checkout-total");
const checkoutConfirmation = document.getElementById("checkout-confirmation");
const checkoutForm = document.getElementById("checkout-form");
const placeOrderButton = checkoutForm.querySelector(".place-order");
const orderToast = document.getElementById("order-toast");
const toastTitle = document.getElementById("toast-title");
const toastMessage = document.getElementById("toast-message");
const closeToastButton = document.getElementById("close-toast");
const backToTopButton = document.getElementById("back-to-top");
const navLinks = [...document.querySelectorAll(".nav-links a")];
const trackedNavLinks = navLinks.filter((link) => link.getAttribute("href") !== "#cart-panel");
const observedSections = trackedNavLinks
  .map((link) => document.querySelector(link.getAttribute("href")))
  .filter(Boolean);
let navManualLockUntil = 0;

serviceFee.textContent = formatCurrency(SERVICE_FEE);

document.querySelectorAll(".product-card").forEach((card) => {
  const qtyValue = card.querySelector(".qty-value");

  card.querySelectorAll(".qty-btn").forEach((button) => {
    button.addEventListener("click", () => {
      const current = Number(qtyValue.textContent);
      const next = button.dataset.action === "increase" ? current + 1 : Math.max(1, current - 1);
      qtyValue.textContent = String(next);
    });
  });

  card.querySelector(".add-button").addEventListener("click", () => {
    const item = getProductData(card);
    const quantity = Number(qtyValue.textContent);
    addToCart(item, quantity);
    qtyValue.textContent = "1";
  });
});

openCheckoutButton.addEventListener("click", () => {
  renderCheckout();
  checkoutModal.classList.remove("hidden");
  checkoutModal.setAttribute("aria-hidden", "false");
  statusBanner.textContent = "Checkout opened. Review your quantities and payment option.";
});

closeCheckoutButton.addEventListener("click", closeCheckout);
closeToastButton.addEventListener("click", () => orderToast.classList.add("hidden"));
backToTopButton.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

navLinks.forEach((link) => {
  link.addEventListener("click", () => {
    navManualLockUntil = Date.now() + 1200;
    setActiveNav(link.getAttribute("href"));
  });
});

checkoutModal.addEventListener("click", (event) => {
  if (event.target === checkoutModal) {
    closeCheckout();
  }
});

checkoutForm.addEventListener("change", () => {
  const selectedPayment = checkoutForm.elements.payment.value;
  checkoutConfirmation.textContent = selectedPayment
    ? `Payment selected: ${selectedPayment}. Review your order, then place it when ready.`
    : "Ready to checkout. Please review your order and select a payment method.";
});

checkoutForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (cart.size === 0) {
    checkoutConfirmation.textContent = "Your cart is empty. Add an item before checking out.";
    return;
  }

  const formData = new FormData(checkoutForm);
  const customerName = formData.get("customerName");
  const payment = formData.get("payment");

  checkoutConfirmation.textContent = `Processing order for ${customerName} via ${payment}. Please wait for confirmation.`;
  placeOrderButton.disabled = true;
  placeOrderButton.textContent = "Processing...";

  window.setTimeout(() => {
    statusBanner.textContent = `Order confirmed for ${customerName}. Payment method: ${payment}.`;

    const finalTotal = getSubtotal() + SERVICE_FEE;
    toastTitle.textContent = `Thanks, ${customerName}. Your order is confirmed.`;
    toastMessage.textContent = `We'll prepare ${getItemCount()} item(s). Total due: ${formatCurrency(finalTotal)} via ${payment}.`;
    orderToast.classList.remove("hidden");

    cart.clear();
    renderCart();
    closeCheckout();
    checkoutForm.reset();
    checkoutConfirmation.textContent = "Ready to checkout. Please review your order and select a payment method.";
    placeOrderButton.disabled = false;
    placeOrderButton.textContent = "Place Order";
  }, 900);
});

function getProductData(card) {
  return {
    id: card.dataset.id,
    name: card.dataset.name,
    price: Number(card.dataset.price),
  };
}

function addToCart(item, quantity) {
  const existing = cart.get(item.id);
  if (existing) {
    existing.quantity += quantity;
  } else {
    cart.set(item.id, { ...item, quantity });
  }

  statusBanner.textContent = `${item.name} added to cart. Quantity: ${cart.get(item.id).quantity}.`;
  renderCart();
}

function renderCart() {
  if (cart.size === 0) {
    cartItemsContainer.innerHTML = '<p class="empty-state">Your cart is empty. Add a drink or pastry to continue.</p>';
    cartCount.textContent = "0";
    cartSubtotal.textContent = formatCurrency(0);
    cartTotal.textContent = formatCurrency(0);
    openCheckoutButton.disabled = true;
    return;
  }

  const fragment = document.createDocumentFragment();

  cart.forEach((item) => {
    const wrapper = document.createElement("article");
    wrapper.className = "cart-item";
    wrapper.innerHTML = `
      <div class="cart-item-top">
        <div>
          <h4>${item.name}</h4>
          <p>${formatCurrency(item.price)} each</p>
        </div>
        <strong>${formatCurrency(item.price * item.quantity)}</strong>
      </div>
      <div class="cart-item-controls">
        <div class="checkout-qty" data-id="${item.id}">
          <button type="button" data-action="decrease">-</button>
          <span>${item.quantity}</span>
          <button type="button" data-action="increase">+</button>
        </div>
        <button class="remove-link" type="button" data-remove="${item.id}">Remove</button>
      </div>
    `;
    fragment.appendChild(wrapper);
  });

  cartItemsContainer.innerHTML = "";
  cartItemsContainer.appendChild(fragment);

  cartItemsContainer.querySelectorAll(".checkout-qty button").forEach((button) => {
    button.addEventListener("click", () => updateQuantity(button.parentElement.dataset.id, button.dataset.action));
  });

  cartItemsContainer.querySelectorAll("[data-remove]").forEach((button) => {
    button.addEventListener("click", () => {
      cart.delete(button.dataset.remove);
      statusBanner.textContent = "Item removed from cart.";
      renderCart();
    });
  });

  const subtotal = getSubtotal();
  cartCount.textContent = String(getItemCount());
  cartSubtotal.textContent = formatCurrency(subtotal);
  cartTotal.textContent = formatCurrency(subtotal + SERVICE_FEE);
  openCheckoutButton.disabled = false;
}

function renderCheckout() {
  checkoutItemsContainer.innerHTML = "";

  cart.forEach((item) => {
    const row = document.createElement("article");
    row.className = "checkout-line";
    row.innerHTML = `
      <div>
        <h4>${item.name}</h4>
        <p>${formatCurrency(item.price)} each</p>
      </div>
      <div class="checkout-qty" data-id="${item.id}">
        <button type="button" data-action="decrease">-</button>
        <span>${item.quantity}</span>
        <button type="button" data-action="increase">+</button>
      </div>
    `;
    checkoutItemsContainer.appendChild(row);
  });

  checkoutItemsContainer.querySelectorAll(".checkout-qty button").forEach((button) => {
    button.addEventListener("click", () => {
      updateQuantity(button.parentElement.dataset.id, button.dataset.action);
      renderCheckout();
    });
  });

  const subtotal = getSubtotal();
  checkoutSubtotal.textContent = formatCurrency(subtotal);
  checkoutTotal.textContent = formatCurrency(subtotal + SERVICE_FEE);
}

function updateQuantity(id, action) {
  const item = cart.get(id);
  if (!item) {
    return;
  }

  if (action === "increase") {
    item.quantity += 1;
  } else {
    item.quantity -= 1;
  }

  if (item.quantity <= 0) {
    cart.delete(id);
    statusBanner.textContent = "Item removed from cart.";
  } else {
    statusBanner.textContent = `${item.name} quantity updated to ${item.quantity}.`;
  }

  renderCart();

  if (!checkoutModal.classList.contains("hidden")) {
    if (cart.size === 0) {
      closeCheckout();
    } else {
      renderCheckout();
    }
  }
}

function getSubtotal() {
  let total = 0;
  cart.forEach((item) => {
    total += item.price * item.quantity;
  });
  return total;
}

function getItemCount() {
  let count = 0;
  cart.forEach((item) => {
    count += item.quantity;
  });
  return count;
}

function closeCheckout() {
  checkoutModal.classList.add("hidden");
  checkoutModal.setAttribute("aria-hidden", "true");
}

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 0,
  }).format(amount);
}

function setActiveNav(activeId) {
  navLinks.forEach((link) => {
    const isActive = link.getAttribute("href") === activeId;
    link.classList.toggle("active", isActive);
    if (isActive) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });
}

const navObserver = new IntersectionObserver(
  (entries) => {
    if (Date.now() < navManualLockUntil) {
      return;
    }

    const visibleEntry = entries
      .filter((entry) => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

    if (!visibleEntry) {
      return;
    }

    setActiveNav(`#${visibleEntry.target.id}`);
  },
  {
    rootMargin: "-20% 0px -55% 0px",
    threshold: [0.2, 0.45, 0.7],
  }
);

observedSections.forEach((section) => navObserver.observe(section));
setActiveNav("#home");

window.addEventListener("scroll", () => {
  const shouldShow = window.scrollY > 500;
  backToTopButton.classList.toggle("hidden", !shouldShow);
});

renderCart();
