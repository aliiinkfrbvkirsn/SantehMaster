const form = document.querySelector("#callback-form");
const message = document.querySelector("#form-message");
if (form && message) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = form.elements.name.value.trim();
    const phone = form.elements.phone.value.trim();
    message.textContent = `Спасибо, ${name}! Заявка подготовлена. Мы свяжемся с вами по номеру ${phone}.`;
    form.reset();
  });
}

const STORAGE_KEY = "santehmaster_products_v1";
const readProducts = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
};
const saveProducts = (items) => localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
const safe = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[char]));
const formatPrice = (value) => new Intl.NumberFormat("ru-RU").format(Number(value) || 0) + " сом";

const revealItems = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries, currentObserver) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        currentObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealItems.forEach((item) => observer.observe(item));
} else revealItems.forEach((item) => item.classList.add("visible"));

const catalogGrid = document.querySelector("#product-grid");
if (catalogGrid) {
  const search = document.querySelector("#catalog-search");
  const category = document.querySelector("#catalog-category");
  const renderCatalog = () => {
    const products = readProducts();
    const term = (search?.value || "").trim().toLowerCase();
    const chosen = category?.value || "";
    const filtered = products.filter((item) =>
      (item.name + " " + item.category + " " + (item.description || "")).toLowerCase().includes(term) &&
      (!chosen || item.category === chosen)
    );
    const categories = [...new Set(products.map((item) => item.category).filter(Boolean))].sort();
    if (category) {
      const current = category.value;
      category.innerHTML = '<option value="">Все категории</option>' + categories.map((item) =>
        '<option value="' + safe(item) + '">' + safe(item) + '</option>'
      ).join("");
      category.value = categories.includes(current) ? current : "";
    }
    catalogGrid.innerHTML = filtered.length ? filtered.map((item) => `
      <article class="product-card">
        ${item.image ? `<img class="product-image" src="${safe(item.image)}" alt="${safe(item.name)}" loading="lazy" onerror="this.outerHTML='<div class=&quot;product-image-placeholder&quot;>🔧</div>'">` : '<div class="product-image-placeholder">🔧</div>'}
        <div class="product-info">
          <span class="product-category">${safe(item.category)}</span>
          <h3>${safe(item.name)}</h3>
          <p class="product-description">${safe(item.description || "Сантехнический товар")}</p>
          <div class="product-bottom"><span class="product-price">${formatPrice(item.price)}</span><span class="product-stock">${Number(item.quantity) > 0 ? "В наличии: " + Number(item.quantity) : "Нет в наличии"}</span></div>
        </div>
      </article>`).join("") : '<div class="empty-state"><h3>Пока товаров нет</h3><p>Когда продавец добавит товары, они появятся здесь.</p></div>';
  };
  search?.addEventListener("input", renderCatalog);
  category?.addEventListener("change", renderCatalog);
  window.addEventListener("storage", renderCatalog);
  renderCatalog();
}

const sellerForm = document.querySelector("#seller-form");
if (sellerForm) {
  const list = document.querySelector("#seller-product-list");
  const status = document.querySelector("#seller-status");
  const submitButton = sellerForm.querySelector('button[type="submit"]');
  const cancelButton = document.querySelector("#cancel-edit");
  let editingId = null;

  const renderSellerList = () => {
    const products = readProducts();
    list.innerHTML = products.length ? products.map((item) => `
      <article class="seller-product">
        ${item.image ? `<img src="${safe(item.image)}" alt="" loading="lazy">` : '<div class="seller-thumb-placeholder">🔧</div>'}
        <div><h3>${safe(item.name)}</h3><p>${safe(item.category)} · ${formatPrice(item.price)} · Остаток: ${Number(item.quantity)}</p></div>
        <div class="seller-product-actions">
          <button class="small-action" type="button" data-edit="${safe(item.id)}">Изменить</button>
          <button class="small-action delete" type="button" data-delete="${safe(item.id)}">Удалить</button>
        </div>
      </article>`).join("") : '<div class="empty-state"><h3>Список пока пуст</h3><p>Добавьте первый товар через форму слева.</p></div>';
  };

  const resetForm = () => {
    editingId = null;
    sellerForm.reset();
    submitButton.textContent = "Добавить товар";
    cancelButton.hidden = true;
  };

  sellerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(sellerForm);
    const products = readProducts();
    const existing = products.find((item) => item.id === editingId);
    const imageFile = sellerForm.elements.imageFile?.files?.[0];
    let image = String(data.get("image") || "").trim() || existing?.image || "";

    if (imageFile) {
      if (!imageFile.type.startsWith("image/")) {
        status.textContent = "Выберите файл изображения.";
        return;
      }
      if (imageFile.size > 1024 * 1024) {
        status.textContent = "Фото слишком большое. Выберите изображение до 1 МБ.";
        return;
      }
      try {
        image = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error("Не удалось прочитать фото"));
          reader.readAsDataURL(imageFile);
        });
      } catch {
        status.textContent = "Не удалось загрузить фотографию. Попробуйте другое фото.";
        return;
      }
    }

    const product = {
      id: editingId || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
      name: String(data.get("name")).trim(),
      category: String(data.get("category")).trim(),
      description: String(data.get("description")).trim(),
      price: Number(data.get("price")),
      quantity: Number(data.get("quantity")),
      image
    };
    const index = products.findIndex((item) => item.id === editingId);
    if (index >= 0) products[index] = product;
    else products.unshift(product);
    try {
      saveProducts(products);
    } catch {
      status.textContent = "Не хватило места в памяти браузера. Уменьшите размер фото и попробуйте снова.";
      return;
    }
    status.textContent = editingId ? "Изменения сохранены." : "Товар добавлен в каталог.";
    resetForm();
    renderSellerList();
  });

  list.addEventListener("click", (event) => {
    const editButton = event.target.closest("[data-edit]");
    const deleteButton = event.target.closest("[data-delete]");
    const products = readProducts();
    if (editButton) {
      const item = products.find((product) => product.id === editButton.dataset.edit);
      if (!item) return;
      editingId = item.id;
      for (const key of ["name","category","description","price","quantity","image"]) {
        sellerForm.elements[key].value = item[key] ?? "";
      }
      submitButton.textContent = "Сохранить изменения";
      cancelButton.hidden = false;
      status.textContent = "Редактирование товара: " + item.name;
      sellerForm.scrollIntoView({behavior:"smooth",block:"start"});
    }
    if (deleteButton) {
      const item = products.find((product) => product.id === deleteButton.dataset.delete);
      if (!item || !window.confirm(`Удалить товар «${item.name}»?`)) return;
      saveProducts(products.filter((product) => product.id !== item.id));
      if (editingId === item.id) resetForm();
      status.textContent = "Товар удалён.";
      renderSellerList();
    }
  });

  cancelButton.addEventListener("click", () => { resetForm(); status.textContent = "Редактирование отменено."; });
  window.addEventListener("storage", renderSellerList);
  renderSellerList();
}
