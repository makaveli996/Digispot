const CUTOFF_TIME = "15:00";

const CUSTOM_HOLIDAYS = [
  // "2025-11-25"
];

function getCutoffDateTime(cutoffTime) {
  const [hours, minutes] = cutoffTime.split(":").map(Number);
  const cutoff = new Date();
  cutoff.setHours(hours, minutes, 0, 0);
  return cutoff;
}

function isWeekend(date) {
  const day = date.getDay();
  return day === 0 || day === 6;
}

function isHoliday(date) {
  const dateStr = formatDateISO(date);
  return CUSTOM_HOLIDAYS.includes(dateStr);
}

function isWorkingDay(date) {
  return !isWeekend(date) && !isHoliday(date);
}

function formatDateISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDateShort(date) {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}.${month}`;
}

function getWeekdayName(date) {
  const days = [
    "Niedziela",
    "Poniedziałek",
    "Wtorek",
    "Środa",
    "Czwartek",
    "Piątek",
    "Sobota",
  ];
  return days[date.getDay()];
}

function addWorkingDays(startDate, daysToAdd) {
  let currentDate = new Date(startDate);
  let daysAdded = 0;

  while (daysAdded < daysToAdd) {
    currentDate.setDate(currentDate.getDate() + 1);
    if (isWorkingDay(currentDate)) {
      daysAdded++;
    }
  }

  return currentDate;
}

function calculateDeliveryDate(deliveryDays) {
  const now = new Date();
  const cutoff = getCutoffDateTime(CUTOFF_TIME);

  const isBeforeCutoff = now < cutoff;

  let startDate = new Date();

  if (!isBeforeCutoff) {
    startDate.setDate(startDate.getDate() + 1);
  }

  while (!isWorkingDay(startDate)) {
    startDate.setDate(startDate.getDate() + 1);
  }

  const deliveryDate = addWorkingDays(startDate, deliveryDays);

  return {
    deliveryDate,
    isBeforeCutoff,
    cutoffTime: CUTOFF_TIME,
  };
}

function renderCustomPromotionalPrice(product) {
  if (!product.regularPrice || product.regularPrice <= product.price) {
    return null;
  }

  const formatPrice = (price) => price.toFixed(2).replace(".", ",") + " zł";

  return `
    <div class="custom-promo-price">
      <div class="custom-promo-price__details">
        <p class="price price--promotional">
            ${formatPrice(product.price)}
        </p>
        <p class="price price--regular">
            ${formatPrice(product.regularPrice)}
        </p>
      </div>
        <div class="custom-promo-price__label">Najniższa cena z 30 dni przed obniżką:</div>
          <div class="custom-promo-price__lowest">${formatPrice(
            product.price
          )}</div>
      <span class="price__value price__value_special">Promocja trwa do ${
        product.promotionEndDate
      }</span>
    </div>
  `;
}

function renderDeliveryTimeModule(deliveryDays) {
  const { deliveryDate, isBeforeCutoff, cutoffTime } =
    calculateDeliveryDate(deliveryDays);
  const dateStr = formatDateShort(deliveryDate);
  const weekday = getWeekdayName(deliveryDate);

  let orderText;
  if (isBeforeCutoff) {
    orderText = `do ${cutoffTime}`;
  } else {
    orderText = `teraz`;
  }

  return `
        <div class="delivery-time-module">
            <img src="img/truck-speed.svg" alt="Termin dostawy" class="delivery-icon">
            <div class="delivery-text">
                Zamów <span class="delivery-order">${orderText}</span>, u Ciebie 
                <span class="delivery-date">${dateStr} (${weekday})</span>
            </div>
        </div>
    `;
}

(function () {
  const originalRenderProductPage = window.renderProductPage;

  if (typeof originalRenderProductPage === "function") {
    window.renderProductPage = function (productId) {
      originalRenderProductPage.call(this, productId);

      const productInfo = document.querySelector(".product-info");
      if (productInfo) {
        const product = PRODUCTS.find((p) => p.id === productId);

        if (product && product.regularPrice) {
          const pricesContainer = productInfo.querySelector(".product-prices");
          if (pricesContainer) {
            const customPromoHTML = renderCustomPromotionalPrice(product);
            if (customPromoHTML) {
              pricesContainer.outerHTML = customPromoHTML;
            }
          }
        }

        const deliveryTime = productInfo.getAttribute("data-delivery-time");
        if (deliveryTime) {
          const days = parseInt(deliveryTime);
          if (!isNaN(days)) {
            const pricesContainer =
              productInfo.querySelector(".custom-promo-price") ||
              productInfo.querySelector(".product-prices") ||
              productInfo.querySelector(".price");

            if (pricesContainer) {
              const deliveryModule = renderDeliveryTimeModule(days);
              pricesContainer.insertAdjacentHTML("afterend", deliveryModule);
            }
          }
        }
      }
    };
  }
})();

(function () {
  const originalRenderCartPage = window.renderCartPage;

  if (typeof originalRenderCartPage === "function") {
    window.renderCartPage = function () {
      originalRenderCartPage.call(this);

      const cartSummary = document.querySelector(".cart-summary");
      if (cartSummary) {
        const cart = JSON.parse(localStorage.getItem("cart")) || [];

        if (cart.length > 0) {
          let maxDeliveryDays = 0;

          cart.forEach((item) => {
            const product = PRODUCTS.find((p) => p.id === item.id);
            if (product && product.deliveryTime) {
              const days = parseInt(product.deliveryTime);
              if (!isNaN(days) && days > maxDeliveryDays) {
                maxDeliveryDays = days;
              }
            }
          });

          if (maxDeliveryDays > 0) {
            const deliveryModule = renderDeliveryTimeModule(maxDeliveryDays);
            cartSummary.insertAdjacentHTML("afterend", deliveryModule);
          }
        }
      }

      const mainContent = document.getElementById("main-content");
      if (mainContent) {
        const cart = JSON.parse(localStorage.getItem("cart")) || [];
        const productCount = cart.length;
        const heading = mainContent.querySelector("h1");
        if (heading && heading.textContent === "Koszyk") {
          heading.textContent = `Koszyk (${productCount})`;
        }
      }
    };
  }
})();

(function () {
  function updateCartLink() {
    const cartLink = document.getElementById("cart-link");
    if (cartLink) {
      const cartCount = document.getElementById("cart-count");
      const countValue = cartCount ? parseInt(cartCount.textContent) : 0;

      const countHTML =
        countValue > 0
          ? `<span id="cart-count" class="cart-count">${countValue}</span>`
          : '<span id="cart-count" class="cart-count" style="display:none;">0</span>';

      cartLink.innerHTML = `<img src="img/cart.svg" alt="Koszyk" class="custom-cart-icon">${countHTML}`;
    }
  }

  const originalUpdateCartCount = window.updateCartCount;
  if (typeof originalUpdateCartCount === "function") {
    window.updateCartCount = function () {
      originalUpdateCartCount.call(this);

      const cartLink = document.getElementById("cart-link");
      const cartCountSpan = document.getElementById("cart-count");
      if (cartLink && cartCountSpan) {
        const countValue = parseInt(cartCountSpan.textContent) || 0;
        if (countValue > 0) {
          cartCountSpan.style.display = "";
        } else {
          cartCountSpan.style.display = "none";
        }
      }
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", updateCartLink);
  } else {
    updateCartLink();
  }
})();

(function () {
  const originalShowNotification = window.showNotification;

  if (typeof originalShowNotification === "function") {
    window.showNotification = function (productId, quantity = 1) {
      const product = PRODUCTS.find((p) => p.id === productId);
      if (!product) return;

      const cart = JSON.parse(localStorage.getItem("cart")) || [];
      const cartItem = cart.find((item) => item.id === productId);
      if (!cartItem) return;

      const popup = document.getElementById("notification-popup");
      if (!popup) return;

      const modalBody = popup.querySelector(".modal__body");
      const modalTitle = popup.querySelector(".modal__title");
      const modalFooter = popup.querySelector(".modal__footer");

      if (modalTitle) {
        modalTitle.textContent = "Produkt dodany do koszyka";
      }

      if (modalBody) {
        modalBody.className = "modal__body";
        const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
        const totalValue = cart.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0
        );
        const formatPrice = (price) =>
          price.toFixed(2).replace(".", ",") + " zł";

        modalBody.innerHTML = `
          <div class="custom-popup-layout">
            <div class="custom-popup-product">
              <img src="${product.image}" alt="${
          product.name
        }" class="custom-popup-image">
              <div class="custom-popup-info">
                <h3 class="custom-popup-name">${product.name}</h3>
                <div class="custom-popup-quantity">${
                  cartItem.quantity
                } szt. x ${formatPrice(product.price)}</div>
              </div>
            </div>

            <div class="custom-popup-divider"></div>

            <div class="custom-popup-total">
              <p class="custom-popup-text">Ilość produktów w koszyku: <strong>${totalItems} szt.</strong></p>
              <p class="custom-popup-text">Wartość koszyka: <strong>${formatPrice(
                totalValue
              )}</strong></p>
            </div>
          </div>
        `;
      }

      if (modalFooter) {
        modalFooter.className = "modal__footer";
        modalFooter.innerHTML = `
          <button class="custom-popup-button custom-popup-button--continue" id="popup-continue-browsing">Kontynuuj zakupy</button>
          <a class="custom-popup-button custom-popup-button--cart" href="#" data-page="cart" id="popup-go-to-cart">Idź do koszyka</a>
        `;
      }

      popup.classList.remove("hidden");

      const closePopup = () => {
        popup.classList.add("hidden");
      };

      const closeButton = document.getElementById("close-popup");
      const continueBrowsing = document.getElementById(
        "popup-continue-browsing"
      );
      const goToCart = document.getElementById("popup-go-to-cart");

      if (closeButton) {
        closeButton.onclick = closePopup;
      }

      if (continueBrowsing) {
        continueBrowsing.onclick = closePopup;
      }

      if (goToCart) {
        goToCart.onclick = (e) => {
          e.preventDefault();
          closePopup();
          renderCartPage();
        };
      }

      popup.querySelectorAll('div[tabindex="0"]').forEach((el) => {
        el.onclick = closePopup;
      });

      popup.onclick = (e) => {
        if (e.target === popup) {
          closePopup();
        }
      };

      const modal = popup.querySelector(".modal");
      if (modal) {
        modal.onclick = (e) => {
          e.stopPropagation();
        };
      }
    };
  }
})();
