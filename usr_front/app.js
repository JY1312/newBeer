// Mellow Brew Frontend Logic - Final Polish

const API_BASE = 'http://127.0.0.1:8000';
const IMG_BASE = 'http://127.0.0.1:8000/images/view-url';

// State
let menuData = {
  drinks: [],
  foods: [],
  sales_tags: [],
  product_tags: [],
  drink_sales_tags: [],
  food_sales_tags: [],
  drink_product_tags: [],
  food_product_tags: []
};

let currentSection = 'drinks'; // 'drinks' | 'foods'
let activeSalesTags = new Set();
let activeProductTags = new Set();

// DOM Elements
const sectionFiltersEl = document.getElementById('sectionFilters');
const categoryFiltersEl = document.getElementById('categoryFilters');
const productStreamEl = document.getElementById('productStream');
const skeletonStreamEl = document.getElementById('skeletonStream');
const detailSheetEl = document.getElementById('detailSheet');
const detailOverlayEl = document.getElementById('detailOverlay');
const closeSheetBtn = document.getElementById('closeSheet');

// Initialize
async function init() {
  try {
    // 1. Render Static Tabs (if not in HTML, but we'll ensure they are)
    renderStaticTabs();

    // 2. Fetch Data
    await fetchMenu();

    // 3. Render Dynamic Filters & Products
    renderDynamicFilters();
    renderProducts();

    // 4. Hide Skeleton & Show Content
    // We use a small delay to ensure the DOM is painted and images start loading.
    setTimeout(() => {
      if (skeletonStreamEl) skeletonStreamEl.style.display = 'none';
      if (productStreamEl) productStreamEl.classList.remove('hidden');
    }, 500);

    setupEventListeners();
  } catch (err) {
    console.error('Init failed:', err);
    if (skeletonStreamEl) {
      skeletonStreamEl.innerHTML = '<p style="text-align:center;padding:40px;">加载失败，请刷新重试</p>';
    }
  }
}

// Fetch Data
async function fetchMenu() {
  const res = await fetch(`${API_BASE}/menu`);
  if (!res.ok) throw new Error('Network error');
  menuData = await res.json();
}

// Render Static Tabs (Immediate)
function renderStaticTabs() {
  // If tabs are already in HTML, we just update active state.
  // If not, we inject them.
  if (!sectionFiltersEl.innerHTML.trim()) {
    sectionFiltersEl.innerHTML = `
      <div class="tab-btn ${currentSection === 'drinks' ? 'active' : ''}" onclick="switchSection('drinks')">饮品 DRINKS</div>
      <div class="tab-btn ${currentSection === 'foods' ? 'active' : ''}" onclick="switchSection('foods')">餐食 FOOD</div>
    `;
  }
}

// Render Dynamic Filters (Tags)
function renderDynamicFilters() {
  let html = '';

  // "All" chip
  const isAll = activeSalesTags.size === 0 && activeProductTags.size === 0;
  html += `<div class="chip ${isAll ? 'active' : ''}" onclick="clearFilters()">全部 ALL</div>`;

  menuData.sales_tags.forEach(tag => {
    const isActive = activeSalesTags.has(tag.id);
    html += `<div class="chip ${isActive ? 'active' : ''}" onclick="toggleSalesTag(${tag.id})">${tag.label_cn}</div>`;
  });

  menuData.product_tags.forEach(tag => {
    const isActive = activeProductTags.has(tag.id);
    html += `<div class="chip ${isActive ? 'active' : ''}" onclick="toggleProductTag(${tag.id})">#${tag.label_cn}</div>`;
  });

  categoryFiltersEl.innerHTML = html;
}

// Actions
window.switchSection = (section) => {
  currentSection = section;

  // Update Tab UI
  const tabs = sectionFiltersEl.querySelectorAll('.tab-btn');
  tabs.forEach(t => {
    // Check onclick attribute or data attribute (since we hardcoded onclick)
    // Simpler: check if the onclick string contains the section name
    const onClickAttr = t.getAttribute('onclick');
    if (onClickAttr && onClickAttr.includes(`'${section}'`)) {
      t.classList.add('active');
    } else {
      t.classList.remove('active');
    }
  });

  renderDynamicFilters();
  renderProducts();
};

// Navigation (SPA)
window.switchPage = (pageId) => {
  // 1. Hide all pages
  document.querySelectorAll('.page').forEach(el => {
    el.classList.add('hidden');
    el.classList.remove('active');
  });

  // 2. Show target page
  const target = document.getElementById(pageId);
  if (target) {
    target.classList.remove('hidden');
    target.classList.add('active');
  }

  // 3. Update Nav State
  document.querySelectorAll('.nav-item').forEach(el => {
    // Check if this nav item corresponds to the pageId
    // We can check the onclick attribute again for simplicity
    const onClick = el.getAttribute('onclick');
    if (onClick && onClick.includes(`'${pageId}'`)) {
      el.classList.add('active');
    } else {
      el.classList.remove('active');
    }
  });

  // Scroll to top
  window.scrollTo(0, 0);
};

window.clearChat = () => {
  const container = document.querySelector('.chat-container');
  // Keep only the first message (Intro) and the spacer
  // Actually, let's just re-inject the intro to be safe
  container.innerHTML = `
    <div class="message ai">
      <img src="../resource/logo_ai.png" alt="AI" class="ai-avatar">
      <div class="bubble">
        嘿！我是麦落 AI。🤖<br>今晚想喝点什么？
      </div>
    </div>
    <div style="height: 80px;"></div>
  `;
};

window.playGame = (gameId) => {
  alert(`"${gameId}" 即将上线！\nComing Soon!`);
};

window.toggleSalesTag = (id) => {
  if (activeSalesTags.has(id)) activeSalesTags.delete(id);
  else activeSalesTags.add(id);
  renderDynamicFilters();
  renderProducts();
};

window.toggleProductTag = (id) => {
  if (activeProductTags.has(id)) activeProductTags.delete(id);
  else activeProductTags.add(id);
  renderDynamicFilters();
  renderProducts();
};

window.clearFilters = () => {
  activeSalesTags.clear();
  activeProductTags.clear();
  renderDynamicFilters();
  renderProducts();
};

// Render Products
function renderProducts() {
  const items = currentSection === 'drinks' ? menuData.drinks : menuData.foods;

  // Filter Logic
  const filtered = items.filter(item => {
    // 1. Check Sales Tags
    if (activeSalesTags.size > 0) {
      const itemSalesTags = getItemSalesTags(item.id, currentSection);
      const hasMatch = itemSalesTags.some(t => activeSalesTags.has(t.id));
      if (!hasMatch) return false;
    }

    // 2. Check Product Tags
    if (activeProductTags.size > 0) {
      const itemProductTags = getItemProductTags(item.id, currentSection);
      const hasMatch = itemProductTags.some(t => activeProductTags.has(t.id));
      if (!hasMatch) return false;
    }

    return true;
  });

  // Render Grid
  productStreamEl.innerHTML = filtered.map(item => createProductCard(item)).join('');

  // Observe new images
  document.querySelectorAll('.product-card').forEach(card => observer.observe(card));
}

function createProductCard(item) {
  const salesTags = getItemSalesTags(item.id, currentSection);
  const firstTag = salesTags.length > 0 ? salesTags[0].label_cn : '';

  // Image Logic
  let imgUrl = 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?q=80&w=800&auto=format&fit=crop'; // Fallback
  if (item.image_key) {
    imgUrl = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; // Transparent placeholder
  }

  return `
    <div class="product-card" onclick="openDetail(${item.id})" data-id="${item.id}" data-key="${item.image_key || ''}">
      <img src="${imgUrl}" alt="${item.cn_name}" loading="lazy" class="card-img">
      <div class="card-overlay">
        ${firstTag ? `<span class="tag">${firstTag}</span>` : ''}
        <div class="card-content">
          <h3 class="card-title">${item.cn_name}</h3>
          <p class="card-meta">¥${item.price}</p>
        </div>
      </div>
    </div>
  `;
}

// Post-Render: Lazy Load Images
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const card = entry.target;
      const key = card.dataset.key;
      const img = card.querySelector('img');

      if (key && img.src.startsWith('data:')) {
        // Fetch real URL
        fetch(`${IMG_BASE}?key=${key}&size=thumb`)
          .then(r => r.json())
          .then(data => {
            if (data.url) img.src = data.url;
          })
          .catch(e => console.warn('Img load failed', e));
      }
      observer.unobserve(card);
    }
  });
}, { rootMargin: '50px' });


// Helpers to get tags
function getItemSalesTags(itemId, section) {
  const map = section === 'drinks' ? menuData.drink_sales_tags : menuData.food_sales_tags;
  const key = section === 'drinks' ? 'drink_id' : 'food_id';
  const relations = map.filter(r => r[key] === itemId);
  return relations.map(r => menuData.sales_tags.find(t => t.id === r.sales_tag_id)).filter(Boolean);
}

function getItemProductTags(itemId, section) {
  const map = section === 'drinks' ? menuData.drink_product_tags : menuData.food_product_tags;
  const key = section === 'drinks' ? 'drink_id' : 'food_id';
  const relations = map.filter(r => r[key] === itemId);
  return relations.map(r => menuData.product_tags.find(t => t.id === r.product_tag_id)).filter(Boolean);
}


// Detail Sheet Logic
window.openDetail = (id) => {
  const items = currentSection === 'drinks' ? menuData.drinks : menuData.foods;
  const item = items.find(i => i.id === id);
  if (!item) return;

  // Populate Data
  document.getElementById('detailName').textContent = item.cn_name;
  document.getElementById('detailPrice').textContent = `¥${item.price}`;
  document.getElementById('detailDesc').textContent = item.summary || '暂无描述';

  // Populate Image
  const detailImg = document.getElementById('detailImg');
  let imgUrl = 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?q=80&w=800&auto=format&fit=crop'; // Fallback
  if (item.image_key) {
    // Check if we have the full URL logic available, or just use the placeholder/fetch logic
    // For simplicity, we'll use the same logic as the card:
    // If we had the real URL stored, we'd use it. 
    // Since we lazy load, we might need to fetch it again or just use the thumb if available.
    // Let's assume we fetch the thumb for now to be fast.
    imgUrl = `${IMG_BASE}?key=${item.image_key}&size=thumb`;
  }
  detailImg.src = imgUrl;

  // Tag next to title
  const salesTags = getItemSalesTags(item.id, currentSection);
  const firstTag = salesTags.length > 0 ? salesTags[0].label_cn : '';
  const titleTagEl = document.getElementById('detailTitleTag');
  titleTagEl.innerHTML = firstTag ? `<span class="tag">${firstTag}</span>` : '';

  // Toggle Specs/Radar based on section
  const splitRow = document.querySelector('.detail-split-row');
  if (currentSection === 'foods') {
    splitRow.style.display = 'none';
  } else {
    splitRow.style.display = 'flex';

    // Specs (Left Column)
    document.getElementById('detailPairing').textContent = item.category || '标准';
    document.getElementById('detailAbv').textContent = item.abv ? `${item.abv}%` : 'N/A';

    // Radar Animation (Right Column)
    const radarChart = document.getElementById('radarChart');
    radarChart.innerHTML = ''; // Clear
    setTimeout(() => {
      radarChart.innerHTML = `
        <div class="radar-bar" style="--w: 80%">甜度 Sweet</div>
        <div class="radar-bar" style="--w: 40%">酸度 Sour</div>
        <div class="radar-bar" style="--w: 60%">苦度 Bitter</div>
      `;
    }, 50);
  }

  // Show
  detailSheetEl.classList.add('open');
  detailOverlayEl.classList.add('visible');
  document.body.style.overflow = 'hidden';
};

function closeSheet() {
  detailSheetEl.classList.remove('open');
  detailOverlayEl.classList.remove('visible');
  document.body.style.overflow = '';
}

closeSheetBtn.addEventListener('click', closeSheet);
detailOverlayEl.addEventListener('click', closeSheet);

// Setup
function setupEventListeners() {
  // Add any global listeners here
}

// Start
init();
