const API_BASE = "http://127.0.0.1:8000";

const tabs = document.querySelectorAll(".tab");
const panels = document.querySelectorAll(".panel");

const drinkForm = document.getElementById("drinkForm");
const drinkFormTitle = document.getElementById("drinkFormTitle");
const resetDrinkFormBtn = document.getElementById("resetDrinkForm");
const deleteDrinkBtn = document.getElementById("deleteDrinkBtn");
const drinkTableBody = document.querySelector("#drinkTable tbody");
const drinkSearch = document.getElementById("drinkSearch");
const refreshDrinksBtn = document.getElementById("refreshDrinks");

const foodForm = document.getElementById("foodForm");
const foodFormTitle = document.getElementById("foodFormTitle");
const resetFoodFormBtn = document.getElementById("resetFoodForm");
const deleteFoodBtn = document.getElementById("deleteFoodBtn");
const foodTableBody = document.querySelector("#foodTable tbody");
const foodSearch = document.getElementById("foodSearch");
const refreshFoodsBtn = document.getElementById("refreshFoods");
const drinkSalesTagChips = document.getElementById("drinkSalesTagChips");
const drinkProductTagChips = document.getElementById("drinkProductTagChips");
const foodSalesTagChips = document.getElementById("foodSalesTagChips");
const foodProductTagChips = document.getElementById("foodProductTagChips");

const drinkImageKeyInput = document.getElementById("drinkImageKey");
const drinkImageFileInput = document.getElementById("drinkImageFile");
const uploadDrinkImageBtn = document.getElementById("uploadDrinkImageBtn");

const foodImageKeyInput = document.getElementById("foodImageKey");
const foodImageFileInput = document.getElementById("foodImageFile");
const uploadFoodImageBtn = document.getElementById("uploadFoodImageBtn");

const salesTagForm = document.getElementById("salesTagForm");
const productTagForm = document.getElementById("productTagForm");
const salesTagList = document.getElementById("salesTagList");
const productTagList = document.getElementById("productTagList");

let currentDrinkId = null;
let currentFoodId = null;

let allSalesTags = [];
let allProductTags = [];

async function fetchJson(path, options = {}) {
  const res = await fetch(API_BASE + path, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `请求失败：${res.status}`);
  }

  if (res.status === 204) return null;
  return res.json();
}

function setEnvLabel() {
  const el = document.getElementById("envLabel");
  if (!el) return;
  if (API_BASE.includes("127.0.0.1") || API_BASE.includes("localhost")) {
    el.textContent = "本地开发 · " + API_BASE;
  } else {
    el.textContent = "线上环境 · " + API_BASE;
  }
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const panelId = tab.dataset.panel;
    tabs.forEach((t) => t.classList.toggle("active", t === tab));
    panels.forEach((p) =>
      p.classList.toggle("active", p.id === `panel-${panelId}`)
    );
  });
});

function clearSelection(tbody) {
  tbody.querySelectorAll("tr.selected").forEach((row) => {
    row.classList.remove("selected");
  });
}

function resetDrinkForm() {
  currentDrinkId = null;
  drinkFormTitle.textContent = "新增饮品";
  drinkForm.reset();
  deleteDrinkBtn.disabled = true;
  clearSelection(drinkTableBody);
}

function resetFoodForm() {
  currentFoodId = null;
  foodFormTitle.textContent = "新增餐食";
  foodForm.reset();
  deleteFoodBtn.disabled = true;
  clearSelection(foodTableBody);
  if (foodSalesTagChips && foodProductTagChips) {
    renderFoodTagChips(null, [], []);
  }
}

async function loadDrinks(keyword = "") {
  const params = new URLSearchParams();
  if (keyword) params.set("keyword", keyword);

  const data = await fetchJson("/drinks" + (params.toString() ? `?${params}` : ""));

  drinkTableBody.innerHTML = "";

  if (!data.length) {
    const tr = document.createElement("tr");
    tr.className = "placeholder-row";
    const td = document.createElement("td");
    td.colSpan = 5;
    td.textContent = "暂无数据";
    tr.appendChild(td);
    drinkTableBody.appendChild(tr);
    return;
  }

  data.forEach((drink) => {
    const tr = document.createElement("tr");
    tr.dataset.id = drink.id;
    const nameTd = document.createElement("td");
    nameTd.textContent = drink.cn_name;

    const categoryTd = document.createElement("td");
    categoryTd.textContent = drink.category || "-";

    const abvTd = document.createElement("td");
    abvTd.textContent = drink.abv != null ? `${drink.abv}%` : "-";

    const priceTd = document.createElement("td");
    priceTd.textContent = drink.price != null ? `¥${drink.price}` : "-";

    tr.append(nameTd, categoryTd, abvTd, priceTd);

    tr.addEventListener("click", () => {
      clearSelection(drinkTableBody);
      tr.classList.add("selected");
      fillDrinkForm(drink);
    });

    drinkTableBody.appendChild(tr);
  });

  if (!currentDrinkId && data.length) {
    const firstRow = drinkTableBody.querySelector("tr");
    if (firstRow) {
      clearSelection(drinkTableBody);
      firstRow.classList.add("selected");
    }
    fillDrinkForm(data[0]);
  }
}

function fillDrinkForm(drink) {
  currentDrinkId = drink.id;
  drinkFormTitle.textContent = `编辑饮品 #${drink.id}`;
  drinkForm.cn_name.value = drink.cn_name ?? "";
  drinkForm.en_name.value = drink.en_name ?? "";
  drinkForm.summary.value = drink.summary ?? "";
  drinkForm.hidden_summary.value = drink.hidden_summary ?? "";
  drinkForm.category.value = drink.category ?? "";
  drinkForm.abv.value = drink.abv ?? "";
  drinkForm.price.value = drink.price ?? "";
  drinkForm.is_in_stock.value = drink.is_in_stock !== false ? "true" : "false"; // Default true
  drinkForm.image_key.value = drink.image_key ?? "";
  drinkForm.sweetness.value = drink.sweetness ?? "";
  drinkForm.sourness.value = drink.sourness ?? "";
  drinkForm.bitterness.value = drink.bitterness ?? "";
  deleteDrinkBtn.disabled = false;
  // 加载当前饮品的标签关联
  loadDrinkTags(drink.id).catch((err) => {
    console.error("加载饮品标签失败", err);
    if (drinkSalesTagChips && drinkProductTagChips) {
      renderDrinkTagChips(drink.id, [], []);
    }
  });
}

async function submitDrinkForm(event) {
  event.preventDefault();

  const formData = new FormData(drinkForm);
  const payload = {};

  formData.forEach((value, key) => {
    const v = value.toString().trim();
    if (v === "") return;
    if (["price", "abv"].includes(key)) {
      payload[key] = Number(v);
    } else if (["sweetness", "sourness", "bitterness"].includes(key)) {
      payload[key] = Number(v);
    } else if (key === "is_in_stock") {
      payload[key] = v === "true";
    } else {
      payload[key] = v;
    }
  });

  if (currentDrinkId) {
    await fetchJson(`/drinks/${currentDrinkId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  } else {
    await fetchJson("/drinks", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  await loadDrinks(drinkSearch.value.trim());
  resetDrinkForm();

  // Reset Upload Button
  uploadDrinkImageBtn.textContent = "上传图片";
  uploadDrinkImageBtn.style.color = "";
  uploadDrinkImageBtn.style.borderColor = "";

  alert("提交成功！");
}

async function deleteCurrentDrink() {
  if (!currentDrinkId) return;
  if (!confirm("确定要删除当前饮品吗？")) return;
  await fetchJson(`/drinks/${currentDrinkId}`, { method: "DELETE" });
  await loadDrinks(drinkSearch.value.trim());
  resetDrinkForm();
}

async function loadFoods(keyword = "") {
  const params = new URLSearchParams();
  if (keyword) params.set("keyword", keyword);

  const data = await fetchJson("/foods" + (params.toString() ? `?${params}` : ""));

  foodTableBody.innerHTML = "";

  if (!data.length) {
    const tr = document.createElement("tr");
    tr.className = "placeholder-row";
    const td = document.createElement("td");
    td.colSpan = 4;
    td.textContent = "暂无数据";
    tr.appendChild(td);
    foodTableBody.appendChild(tr);
    return;
  }

  data.forEach((food) => {
    const tr = document.createElement("tr");
    tr.dataset.id = food.id;

    const idTd = document.createElement("td");
    idTd.textContent = food.id;
    idTd.className = "id-col";

    const nameTd = document.createElement("td");
    nameTd.textContent = food.cn_name;

    const categoryTd = document.createElement("td");
    categoryTd.textContent = food.category || "-";

    const priceTd = document.createElement("td");
    priceTd.textContent = food.price != null ? `¥${food.price}` : "-";

    tr.append(idTd, nameTd, categoryTd, priceTd);

    tr.addEventListener("click", () => {
      clearSelection(foodTableBody);
      tr.classList.add("selected");
      fillFoodForm(food);
    });

    foodTableBody.appendChild(tr);
  });

  if (!currentFoodId && data.length) {
    const firstRow = foodTableBody.querySelector("tr");
    if (firstRow) {
      clearSelection(foodTableBody);
      firstRow.classList.add("selected");
    }
    fillFoodForm(data[0]);
  }
}

function fillFoodForm(food) {
  currentFoodId = food.id;
  foodFormTitle.textContent = `编辑餐食 #${food.id}`;
  foodForm.cn_name.value = food.cn_name ?? "";
  foodForm.en_name.value = food.en_name ?? "";
  foodForm.summary.value = food.summary ?? "";
  foodForm.hidden_summary.value = food.hidden_summary ?? "";
  foodForm.category.value = food.category ?? "";
  foodForm.price.value = food.price ?? "";
  foodForm.is_in_stock.value = food.is_in_stock !== false ? "true" : "false";
  foodForm.image_key.value = food.image_key ?? "";
  deleteFoodBtn.disabled = false;
  // 加载当前餐食的标签关联
  loadFoodTags(food.id).catch((err) => {
    console.error("加载餐食标签失败", err);
    if (foodSalesTagChips && foodProductTagChips) {
      renderFoodTagChips(food.id, [], []);
    }
  });
}

async function submitFoodForm(event) {
  event.preventDefault();

  const formData = new FormData(foodForm);
  const payload = {};

  formData.forEach((value, key) => {
    const v = value.toString().trim();
    if (v === "") return;
    if (key === "price") {
      payload[key] = Number(v);
    } else if (key === "is_in_stock") {
      payload[key] = v === "true";
    } else {
      payload[key] = v;
    }
  });

  if (currentFoodId) {
    await fetchJson(`/foods/${currentFoodId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  } else {
    await fetchJson("/foods", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  await loadFoods(foodSearch.value.trim());
  resetFoodForm();

  // Reset Upload Button
  uploadFoodImageBtn.textContent = "上传图片";
  uploadFoodImageBtn.style.color = "";
  uploadFoodImageBtn.style.borderColor = "";

  alert("提交成功！");
}

async function deleteCurrentFood() {
  if (!currentFoodId) return;
  if (!confirm("确定要删除当前餐食吗？")) return;
  await fetchJson(`/foods/${currentFoodId}`, { method: "DELETE" });
  await loadFoods(foodSearch.value.trim());
  resetFoodForm();
}

async function uploadImageAndFillKey(fileInput, keyInput, kind) {
  console.log("[manager_front] 点击上传按钮，类型=", kind);
  const file = fileInput.files?.[0];
  if (!file) {
    alert("请先选择一张图片");
    console.warn("[manager_front] 未选择文件，终止上传");
    return;
  }

  let uploadInfo;
  try {
    console.log("[manager_front] 请求 /images/upload-url ...");
    uploadInfo = await fetchJson("/images/upload-url", {
      method: "POST",
      body: JSON.stringify({
        filename: file.name,
        content_type: file.type || undefined,
      }),
    });
    console.log(
      "[manager_front] 获取上传 URL 成功，object_key=",
      uploadInfo.object_key
    );
  } catch (error) {
    console.error("获取上传 URL 失败", error);
    alert("获取上传地址失败，请稍后重试。");
    return;
  }

  try {
    const res = await fetch(uploadInfo.upload_url, {
      method: uploadInfo.method || "PUT",
      headers: {
        "Content-Type": file.type || "application/octet-stream",
      },
      body: file,
    });
    if (!res.ok) {
      throw new Error(`上传失败：${res.status}`);
    }
  } catch (error) {
    console.error("上传 OSS 失败", error);
    alert("上传失败，请检查网络或 OSS CORS 配置。");
    return;
  }

  keyInput.value = uploadInfo.object_key;

  // Feedback Animation
  // Feedback Animation (Persistent)
  const btn = kind === 'drink' ? uploadDrinkImageBtn : uploadFoodImageBtn;
  const originalText = "上传图片"; // Hardcoded original text
  btn.textContent = "✅ 上传成功";
  btn.style.color = "var(--success)";
  btn.style.borderColor = "var(--success)";

  // Reset when user selects a new file
  fileInput.addEventListener('change', () => {
    btn.textContent = originalText;
    btn.style.color = "";
    btn.style.borderColor = "";
  }, { once: true });

  try {
    if (kind === "drink" && currentDrinkId) {
      await fetchJson(`/drinks/${currentDrinkId}`, {
        method: "PUT",
        body: JSON.stringify({ image_key: uploadInfo.object_key }),
      });
    } else if (kind === "food" && currentFoodId) {
      await fetchJson(`/foods/${currentFoodId}`, {
        method: "PUT",
        body: JSON.stringify({ image_key: uploadInfo.object_key }),
      });
    }
  } catch (error) {
    console.error("自动保存 image_key 到数据库失败", error);
    // 不打断流程，用户仍然可以手动点“保存”写入。
  }
}

async function loadDrinkTags(drinkId) {
  if (!drinkId) {
    renderDrinkTagChips(null, [], []);
    return;
  }

  if (!allSalesTags.length) {
    try {
      await loadSalesTags();
    } catch (e) {
      console.error("加载销售标签失败", e);
    }
  }
  if (!allProductTags.length) {
    try {
      await loadProductTags();
    } catch (e) {
      console.error("加载商品标签失败", e);
    }
  }

  const [sales, products] = await Promise.all([
    fetchJson(`/drinks/${drinkId}/sales-tags`),
    fetchJson(`/drinks/${drinkId}/product-tags`),
  ]);

  renderDrinkTagChips(drinkId, sales, products);
}

function renderDrinkTagChips(drinkId, salesTags, productTags) {
  if (!drinkSalesTagChips || !drinkProductTagChips) return;

  const activeSalesIds = new Set((salesTags || []).map((t) => t.id));
  const activeProductIds = new Set((productTags || []).map((t) => t.id));

  drinkSalesTagChips.innerHTML = "";
  drinkProductTagChips.innerHTML = "";

  if (!drinkId) {
    const span1 = document.createElement("span");
    span1.className = "tag-empty";
    span1.textContent = "请选择一条饮品后进行关联。";
    drinkSalesTagChips.appendChild(span1);

    const span2 = document.createElement("span");
    span2.className = "tag-empty";
    span2.textContent = "请选择一条饮品后进行关联。";
    drinkProductTagChips.appendChild(span2);
    return;
  }

  if (!allSalesTags.length) {
    const span = document.createElement("span");
    span.className = "tag-empty";
    span.textContent = "暂无销售标签，可在「标签」页创建。";
    drinkSalesTagChips.appendChild(span);
  } else {
    allSalesTags.forEach((tag) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "tag-chip";
      if (activeSalesIds.has(tag.id)) chip.classList.add("active");
      const label = document.createElement("span");
      label.textContent = tag.label_cn;
      chip.append(label);
      chip.addEventListener("click", () =>
        toggleDrinkSalesTag(drinkId, tag.id, chip)
      );
      drinkSalesTagChips.appendChild(chip);
    });
  }

  if (!allProductTags.length) {
    const span = document.createElement("span");
    span.className = "tag-empty";
    span.textContent = "暂无商品标签，可在「标签」页创建。";
    drinkProductTagChips.appendChild(span);
  } else {
    allProductTags.forEach((tag) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "tag-chip";
      if (activeProductIds.has(tag.id)) chip.classList.add("active");
      const label = document.createElement("span");
      label.textContent = tag.label_cn;
      chip.append(label);
      chip.addEventListener("click", () =>
        toggleDrinkProductTag(drinkId, tag.id, chip)
      );
      drinkProductTagChips.appendChild(chip);
    });
  }
}

async function toggleDrinkSalesTag(drinkId, tagId, chipEl) {
  if (!drinkId) return;
  const isActive = chipEl.classList.contains("active");
  if (isActive) {
    await fetchJson("/drink-sales-tags", {
      method: "DELETE",
      body: JSON.stringify({ drink_id: drinkId, sales_tag_id: tagId }),
    });
    chipEl.classList.remove("active");
  } else {
    await fetchJson("/drink-sales-tags", {
      method: "POST",
      body: JSON.stringify({ drink_id: drinkId, sales_tag_id: tagId }),
    });
    chipEl.classList.add("active");
  }
}

async function toggleDrinkProductTag(drinkId, tagId, chipEl) {
  if (!drinkId) return;
  const isActive = chipEl.classList.contains("active");
  if (isActive) {
    await fetchJson("/drink-product-tags", {
      method: "DELETE",
      body: JSON.stringify({ drink_id: drinkId, product_tag_id: tagId }),
    });
    chipEl.classList.remove("active");
  } else {
    await fetchJson("/drink-product-tags", {
      method: "POST",
      body: JSON.stringify({ drink_id: drinkId, product_tag_id: tagId }),
    });
    chipEl.classList.add("active");
  }
}

async function loadSalesTags() {
  const data = await fetchJson("/sales-tags");
  allSalesTags = data;
  renderTagList();
}

async function loadProductTags() {
  const data = await fetchJson("/product-tags");
  allProductTags = data;
  renderTagList();
}

function renderTagList() {
  if (salesTagList) {
    salesTagList.innerHTML = "";
    if (!allSalesTags.length) {
      const span = document.createElement("span");
      span.className = "tag-empty";
      span.textContent = "暂无销售标签";
      salesTagList.appendChild(span);
    } else {
      allSalesTags.forEach((tag) => {
        const chip = document.createElement("div");
        chip.className = "tag-chip";
        const label = document.createElement("span");
        label.textContent = tag.label_cn;
        chip.append(label);
        salesTagList.appendChild(chip);
      });
    }
  }

  if (productTagList) {
    productTagList.innerHTML = "";
    if (!allProductTags.length) {
      const span = document.createElement("span");
      span.className = "tag-empty";
      span.textContent = "暂无商品标签";
      productTagList.appendChild(span);
    } else {
      allProductTags.forEach((tag) => {
        const chip = document.createElement("div");
        chip.className = "tag-chip";
        const label = document.createElement("span");
        label.textContent = tag.label_cn;
        chip.append(label);
        productTagList.appendChild(chip);
      });
    }
  }
}

async function loadFoodTags(foodId) {
  if (!foodId) {
    renderFoodTagChips(null, [], []);
    return;
  }

  if (!allSalesTags.length) {
    try {
      await loadSalesTags();
    } catch (e) {
      console.error("加载销售标签失败", e);
    }
  }
  if (!allProductTags.length) {
    try {
      await loadProductTags();
    } catch (e) {
      console.error("加载商品标签失败", e);
    }
  }

  const [sales, products] = await Promise.all([
    fetchJson(`/foods/${foodId}/sales-tags`),
    fetchJson(`/foods/${foodId}/product-tags`),
  ]);

  renderFoodTagChips(foodId, sales, products);
}

function renderFoodTagChips(foodId, salesTags, productTags) {
  if (!foodSalesTagChips || !foodProductTagChips) return;

  const activeSalesIds = new Set((salesTags || []).map((t) => t.id));
  const activeProductIds = new Set((productTags || []).map((t) => t.id));

  foodSalesTagChips.innerHTML = "";
  foodProductTagChips.innerHTML = "";

  if (!foodId) {
    const span1 = document.createElement("span");
    span1.className = "tag-empty";
    span1.textContent = "请选择一条餐食后进行关联。";
    foodSalesTagChips.appendChild(span1);

    const span2 = document.createElement("span");
    span2.className = "tag-empty";
    span2.textContent = "请选择一条餐食后进行关联。";
    foodProductTagChips.appendChild(span2);
    return;
  }

  if (!allSalesTags.length) {
    const span = document.createElement("span");
    span.className = "tag-empty";
    span.textContent = "暂无销售标签，可在「标签」页创建。";
    foodSalesTagChips.appendChild(span);
  } else {
    allSalesTags.forEach((tag) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "tag-chip";
      if (activeSalesIds.has(tag.id)) chip.classList.add("active");
      const label = document.createElement("span");
      label.textContent = tag.label_cn;
      chip.append(label);
      chip.addEventListener("click", () =>
        toggleFoodSalesTag(foodId, tag.id, chip)
      );
      foodSalesTagChips.appendChild(chip);
    });
  }

  if (!allProductTags.length) {
    const span = document.createElement("span");
    span.className = "tag-empty";
    span.textContent = "暂无商品标签，可在「标签」页创建。";
    foodProductTagChips.appendChild(span);
  } else {
    allProductTags.forEach((tag) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "tag-chip";
      if (activeProductIds.has(tag.id)) chip.classList.add("active");
      const label = document.createElement("span");
      label.textContent = tag.label_cn;
      chip.append(label);
      chip.addEventListener("click", () =>
        toggleFoodProductTag(foodId, tag.id, chip)
      );
      foodProductTagChips.appendChild(chip);
    });
  }
}

async function toggleFoodSalesTag(foodId, tagId, chipEl) {
  if (!foodId) return;
  const isActive = chipEl.classList.contains("active");
  if (isActive) {
    await fetchJson("/food-sales-tags", {
      method: "DELETE",
      body: JSON.stringify({ food_id: foodId, sales_tag_id: tagId }),
    });
    chipEl.classList.remove("active");
  } else {
    await fetchJson("/food-sales-tags", {
      method: "POST",
      body: JSON.stringify({ food_id: foodId, sales_tag_id: tagId }),
    });
    chipEl.classList.add("active");
  }
}

async function toggleFoodProductTag(foodId, tagId, chipEl) {
  if (!foodId) return;
  const isActive = chipEl.classList.contains("active");
  if (isActive) {
    await fetchJson("/food-product-tags", {
      method: "DELETE",
      body: JSON.stringify({ food_id: foodId, product_tag_id: tagId }),
    });
    chipEl.classList.remove("active");
  } else {
    await fetchJson("/food-product-tags", {
      method: "POST",
      body: JSON.stringify({ food_id: foodId, product_tag_id: tagId }),
    });
    chipEl.classList.add("active");
  }
}

async function submitSalesTagForm(event) {
  event.preventDefault();
  const formData = new FormData(salesTagForm);
  const payload = {};
  formData.forEach((value, key) => {
    const v = value.toString().trim();
    if (v === "") return;
    payload[key] = v;
  });
  await fetchJson("/sales-tags", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  salesTagForm.reset();
  await loadSalesTags();
  if (currentDrinkId) {
    loadDrinkTags(currentDrinkId).catch((err) =>
      console.error("刷新饮品标签失败", err)
    );
  }
  if (currentFoodId) {
    loadFoodTags(currentFoodId).catch((err) =>
      console.error("刷新餐食标签失败", err)
    );
  }
}

async function submitProductTagForm(event) {
  event.preventDefault();
  const formData = new FormData(productTagForm);
  const payload = {};
  formData.forEach((value, key) => {
    const v = value.toString().trim();
    if (v === "") return;
    payload[key] = v;
  });
  await fetchJson("/product-tags", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  productTagForm.reset();
  await loadProductTags();
  if (currentDrinkId) {
    loadDrinkTags(currentDrinkId).catch((err) =>
      console.error("刷新饮品标签失败", err)
    );
  }
  if (currentFoodId) {
    loadFoodTags(currentFoodId).catch((err) =>
      console.error("刷新餐食标签失败", err)
    );
  }
}

drinkForm.addEventListener("submit", submitDrinkForm);
resetDrinkFormBtn.addEventListener("click", resetDrinkForm);
deleteDrinkBtn.addEventListener("click", deleteCurrentDrink);
refreshDrinksBtn.addEventListener("click", () =>
  loadDrinks(drinkSearch.value.trim())
);
drinkSearch.addEventListener("change", () =>
  loadDrinks(drinkSearch.value.trim())
);

foodForm.addEventListener("submit", submitFoodForm);
resetFoodFormBtn.addEventListener("click", resetFoodForm);
deleteFoodBtn.addEventListener("click", deleteCurrentFood);
refreshFoodsBtn.addEventListener("click", () =>
  loadFoods(foodSearch.value.trim())
);
foodSearch.addEventListener("change", () =>
  loadFoods(foodSearch.value.trim())
);

if (uploadDrinkImageBtn && drinkImageFileInput && drinkImageKeyInput) {
  console.log("[manager_front] 绑定饮品上传按钮事件");
  uploadDrinkImageBtn.addEventListener("click", () =>
    uploadImageAndFillKey(drinkImageFileInput, drinkImageKeyInput, "drink")
  );
}

if (uploadFoodImageBtn && foodImageFileInput && foodImageKeyInput) {
  console.log("[manager_front] 绑定餐食上传按钮事件");
  uploadFoodImageBtn.addEventListener("click", () =>
    uploadImageAndFillKey(foodImageFileInput, foodImageKeyInput, "food")
  );
}

setEnvLabel();
loadDrinks();
loadFoods();

if (salesTagForm) {
  salesTagForm.addEventListener("submit", (e) => {
    submitSalesTagForm(e).catch((err) =>
      console.error("创建销售标签失败", err)
    );
  });
}

if (productTagForm) {
  productTagForm.addEventListener("submit", (e) => {
    submitProductTagForm(e).catch((err) =>
      console.error("创建商品标签失败", err)
    );
  });
}

loadSalesTags().catch((err) =>
  console.error("初始化加载销售标签失败", err)
);
loadProductTags().catch((err) =>
  console.error("初始化加载商品标签失败", err)
);
