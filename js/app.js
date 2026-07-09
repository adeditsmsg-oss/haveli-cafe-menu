/* ============================================================
   Haveli Café — Premium Digital Menu
   Main Application Script
   ============================================================ */

// ── Constants ───────────────────────────────────────────────
const SHEET_CSV_URL =
  'https://docs.google.com/spreadsheets/d/1GAYDHu3bFTwbZkWBBIpMcHqikYE7rZo7QeYaXjDq4DQ/gviz/tq?tqx=out:csv&gid=1639844762';

const GOOGLE_REVIEW_URL =
  'https://search.google.com/local/writereview?placeid=ChIJy59wIAxbHToREI5jtFqa6s8';

const GOOGLE_MAPS_URL =
  'https://maps.google.com/?cid=14969818750363111440';

const GOOGLE_MAPS_EMBED =
  'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3685.123!2d88.123!3d22.123!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMjLCsDA3JzIzLjAiTiA4OMKwMDcnMjMuMCJF!5e0!3m2!1sen!2sin!4v1234567890';

const WHATSAPP_NUMBER = '919876543210';
const PHONE_NUMBER = '+91 98765 43210';

const PLACEHOLDER_IMAGE = `data:image/svg+xml,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#1a1a2e"/>
      <stop offset="100%" style="stop-color:#16213e"/>
    </linearGradient>
    <linearGradient id="plate" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#c9a84c"/>
      <stop offset="100%" style="stop-color:#f4d88e"/>
    </linearGradient>
  </defs>
  <rect width="400" height="300" fill="url(#bg)"/>
  <circle cx="200" cy="135" r="60" fill="none" stroke="url(#plate)" stroke-width="3" opacity="0.6"/>
  <circle cx="200" cy="135" r="45" fill="none" stroke="url(#plate)" stroke-width="1.5" opacity="0.3"/>
  <g transform="translate(200,135)" opacity="0.5">
    <path d="M-8,-30 C-8,-35 -3,-40 0,-40 C3,-40 8,-35 8,-30 L8,5 C8,7 6,9 4,9 L-4,9 C-6,9 -8,7 -8,5 Z" fill="#c9a84c"/>
    <rect x="-2" y="9" width="4" height="20" rx="1" fill="#c9a84c"/>
    <path d="M18,-25 L18,5 C18,7 16,9 14,9 L12,9 L12,-30 C12,-30 18,-30 18,-25 Z" fill="#c9a84c"/>
    <rect x="10" y="9" width="4" height="20" rx="1" fill="#c9a84c"/>
    <path d="M-18,-25 L-18,5 C-18,7 -16,9 -14,9 L-12,9 L-12,-30 C-12,-30 -18,-30 -18,-25 Z" fill="#c9a84c" transform="scale(-1,1)"/>
    <rect x="-14" y="9" width="4" height="20" rx="1" fill="#c9a84c"/>
  </g>
  <text x="200" y="215" text-anchor="middle" font-family="Georgia,serif" font-size="14" fill="#c9a84c" opacity="0.7">Haveli Café</text>
  <text x="200" y="237" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" fill="#888" opacity="0.5">Image coming soon</text>
</svg>
`.trim())}`;

// ── Global State ────────────────────────────────────────────
let allMenuItems = [];
let groupedMenu = {};
let categoryOrder = [];
let activeCategory = 'All';
let reviewAutoPlayTimer = null;
let currentReviewIndex = 0;
let feedbackSubmitted = false;
let reviewPopupInterval = null;


/* ============================================================
   1. CSV Parser
   ============================================================ */
function parseCSV(csvText) {
  const lines = csvText.split('\n');
  if (lines.length < 2) return [];

  const items = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const fields = parseCSVLine(line);
    if (fields.length < 5) continue;

    const name = fields[0].trim();
    const category = fields[1].trim().toUpperCase();
    const price = fields[2].trim();
    const image = fields[3].trim();
    const description = fields[4].trim();

    if (category.startsWith('FULL MENU')) continue;
    if (!name || !category) continue;

    items.push({ name, category, price, image, description });
  }

  return items;
}

function parseCSVLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    const next = line[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        fields.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
  }

  fields.push(current);
  return fields;
}


/* ============================================================
   2. Google Drive URL Converter
   ============================================================ */
function convertDriveUrl(driveUrl) {
  if (!driveUrl || typeof driveUrl !== 'string') return '';

  const patterns = [
    /\/file\/d\/([a-zA-Z0-9_-]+)/,
    /id=([a-zA-Z0-9_-]+)/,
    /\/d\/([a-zA-Z0-9_-]+)/
  ];

  for (const pattern of patterns) {
    const match = driveUrl.match(pattern);
    if (match && match[1]) {
      return `https://lh3.googleusercontent.com/d/${match[1]}`;
    }
  }

  if (driveUrl.startsWith('http')) return driveUrl;
  return '';
}


/* ============================================================
   3. Veg / Non-Veg Detection
   ============================================================ */
function isNonVeg(category, name) {
  const cat = (category || '').toUpperCase();
  const itemName = (name || '').toUpperCase();

  if (cat.includes('NON-VEG')) return true;

  const alwaysVeg = [
    'JUICE', 'MOCKTAIL', 'ICE-CREAM', 'MILK SHAKE',
    'LASSI', 'BREAD', 'COFFEE'
  ];
  if (alwaysVeg.includes(cat)) return false;

  if (cat === 'KABAB - VEG' || cat === 'GRAVY - VEG') return false;

  const nonVegKeywords = ['CHICKEN', 'FISH', 'MUTTON', 'EGG', 'PRAWN', 'MEAT', 'KEEMA', 'LAMB'];
  return nonVegKeywords.some(keyword => itemName.includes(keyword));
}


/* ============================================================
   4. Badge Assignment
   ============================================================ */
function getBadge(name) {
  const badges = {
    'Butter Chicken Masala': { type: 'bestseller', text: '🏆 Bestseller' },
    'Haveli Fizz': { type: 'chef', text: '👨‍🍳 Chef\'s Special' },
    'Cold Coffee': { type: 'popular', text: '🔥 Popular' },
    'Chicken Shawarma Wrap': { type: 'popular', text: '🔥 Popular' },
    'Paneer Butter Masala': { type: 'bestseller', text: '🏆 Bestseller' },
    'Virgin Mojito': { type: 'popular', text: '🔥 Popular' },
    'Tandoori Chicken (H/F)': { type: 'bestseller', text: '🏆 Bestseller' },
    'Drums of Heaven (4pcs)': { type: 'popular', text: '🔥 Popular' },
    'French Fry': { type: 'popular', text: '🔥 Popular' }
  };

  return badges[name] || null;
}


/* ============================================================
   5. Category Icon Mapping
   ============================================================ */
function getCategoryIcon(category) {
  const icons = {
    'JUICE': '🧃',
    'MOCKTAIL': '🍹',
    'ICE-CREAM': '🍦',
    'MILK SHAKE': '🥤',
    'LASSI': '🥛',
    'KABAB - VEG': '🥗',
    'KABAB - NON-VEG': '🍢',
    'BREAD': '🫓',
    'GRAVY - VEG': '🍛',
    'GRAVY - NON-VEG': '🍖',
    'COFFEE': '☕',
    'SOUP': '🍲',
    'SNACKS': '🍿',
    'SALAD': '🥙',
    'SHAWARMA': '🌯'
  };

  return icons[category.toUpperCase()] || '🍽️';
}


/* ============================================================
   6. Fetch & Render Menu
   ============================================================ */
async function fetchMenuData() {
  const loader = document.getElementById('loading-screen');

  try {
    const response = await fetch(SHEET_CSV_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const csvText = await response.text();
    allMenuItems = parseCSV(csvText);

    groupedMenu = {};
    categoryOrder = [];

    allMenuItems.forEach(item => {
      if (!groupedMenu[item.category]) {
        groupedMenu[item.category] = [];
        categoryOrder.push(item.category);
      }
      groupedMenu[item.category].push(item);
    });

    renderCategoryNav(categoryOrder);
    renderFeaturedItems(allMenuItems);
    renderMenuSections(groupedMenu);
    initScrollSpy();
    animateCounters();

    if (loader) {
      loader.style.opacity = '0';
      loader.style.transition = 'opacity 0.6s ease';
      setTimeout(() => {
        loader.style.display = 'none';
      }, 600);
    }

    setTimeout(() => initScrollAnimations(), 300);

  } catch (error) {
    console.error('Failed to fetch menu data:', error);
    if (loader) {
      loader.innerHTML = `
        <div style="text-align:center;color:#c9a84c;font-family:Georgia,serif;">
          <p style="font-size:1.4rem;margin-bottom:0.5rem;">Unable to load menu</p>
          <p style="font-size:0.95rem;color:#999;">Please check your connection and try again.</p>
          <button onclick="location.reload()"
            style="margin-top:1.2rem;padding:0.7rem 2rem;background:linear-gradient(135deg,#c9a84c,#f4d88e);
            border:none;border-radius:50px;color:#1a1a2e;font-weight:700;cursor:pointer;font-size:0.95rem;">
            Retry
          </button>
        </div>`;
    }
  }
}


/* ============================================================
   7. Category Navigation Pills
   ============================================================ */
function renderCategoryNav(categories) {
  const container = document.getElementById('category-pills');
  if (!container) return;

  container.innerHTML = '';

  const allPill = document.createElement('button');
  allPill.className = 'category-pill active';
  allPill.textContent = 'All';
  allPill.dataset.category = 'All';
  allPill.addEventListener('click', () => handleCategoryClick('All'));
  container.appendChild(allPill);

  categories.forEach(cat => {
    const pill = document.createElement('button');
    pill.className = 'category-pill';
    pill.dataset.category = cat;
    pill.innerHTML = `${getCategoryIcon(cat)} ${formatCategoryName(cat)}`;
    pill.addEventListener('click', () => handleCategoryClick(cat));
    container.appendChild(pill);
  });
}

function formatCategoryName(category) {
  return category
    .split(' ')
    .map(word => {
      if (word === '-') return '–';
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ')
    .replace(' – ', ' – ');
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}


/* ============================================================
   8. Featured Items
   ============================================================ */
function renderFeaturedItems(items) {
  const container = document.getElementById('featured-grid');
  if (!container) return;

  const featured = items.filter(item => getBadge(item.name) !== null).slice(0, 6);

  if (featured.length === 0) {
    const parent = container.closest('.featured-section');
    if (parent) parent.style.display = 'none';
    return;
  }

  container.innerHTML = featured.map(item => {
    const badge = getBadge(item.name);
    const imgUrl = convertDriveUrl(item.image) || PLACEHOLDER_IMAGE;
    const vegClass = isNonVeg(item.category, item.name) ? 'nonveg' : 'veg';

    return `
      <div class="featured-card animate-on-scroll" style="background-image: url('${imgUrl}');"
           onerror="this.style.backgroundImage='url(${PLACEHOLDER_IMAGE})'">
        <div class="featured-card__overlay">
          ${badge ? `<span class="badge badge--${badge.type}">${badge.text}</span>` : ''}
          <div class="featured-card__content">
            <span class="featured-card__veg-indicator ${vegClass}-badge"><span></span></span>
            <h3 class="featured-card__name">${escapeHtml(item.name)}</h3>
            <span class="featured-card__price">₹${escapeHtml(item.price)}</span>
          </div>
        </div>
      </div>
    `;
  }).join('');
}


/* ============================================================
   9. Menu Sections
   ============================================================ */
function renderMenuSections(grouped) {
  const container = document.getElementById('menu-container');
  if (!container) return;

  container.innerHTML = '';

  categoryOrder.forEach(category => {
    const items = grouped[category];
    if (!items || items.length === 0) return;

    const sectionSlug = slugify(category);
    const section = document.createElement('section');
    section.className = 'menu-section';
    section.id = `category-${sectionSlug}`;
    section.dataset.category = category;

    section.innerHTML = `
      <div class="menu-section__header animate-on-scroll">
        <span class="menu-section__icon">${getCategoryIcon(category)}</span>
        <h2 class="menu-section__title">${formatCategoryName(category)}</h2>
        <span class="menu-section__count">${items.length} item${items.length !== 1 ? 's' : ''}</span>
      </div>
      <div class="menu-grid">
        ${items.map((item, index) => createMenuCard(item, index)).join('')}
      </div>
    `;

    container.appendChild(section);
  });
}

function createMenuCard(item, index) {
  const badge = getBadge(item.name);
  const imgUrl = convertDriveUrl(item.image) || PLACEHOLDER_IMAGE;
  const nonVeg = isNonVeg(item.category, item.name);
  const vegBadgeClass = nonVeg ? 'nonveg-badge' : 'veg-badge';
  const delay = (index % 6) * 0.08;

  return `
    <div class="menu-card animate-on-scroll" style="transition-delay: ${delay}s;">
      <div class="menu-card__image-wrapper">
        <img class="menu-card__image"
             loading="lazy"
             src="${imgUrl}"
             alt="${escapeHtml(item.name)}"
             onerror="handleImageError(this)">
        ${badge ? `<span class="badge badge--${badge.type}">${badge.text}</span>` : ''}
      </div>
      <div class="menu-card__info">
        <div class="menu-card__header">
          <h3 class="menu-card__name">${escapeHtml(item.name)}</h3>
          <span class="${vegBadgeClass}"><span></span></span>
        </div>
        ${item.description
          ? `<p class="menu-card__description">${escapeHtml(item.description)}</p>`
          : ''}
        <div class="menu-card__footer">
          <span class="menu-card__price">₹${escapeHtml(item.price)}</span>
        </div>
      </div>
    </div>
  `;
}

function escapeHtml(text) {
  if (!text) return '';
  const el = document.createElement('span');
  el.textContent = text;
  return el.innerHTML;
}


/* ============================================================
   10. Category Filtering / Scroll
   ============================================================ */
function handleCategoryClick(category) {
  activeCategory = category;

  document.querySelectorAll('.category-pill').forEach(pill => {
    pill.classList.toggle('active', pill.dataset.category === category);
  });

  const activePill = document.querySelector(`.category-pill[data-category="${category}"]`);
  if (activePill) {
    activePill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  if (category === 'All') {
    document.querySelectorAll('.menu-section').forEach(sec => {
      sec.style.display = '';
    });
    const menuAnchor = document.getElementById('menu');
    if (menuAnchor) {
      const offset = getStickyOffset();
      const top = menuAnchor.getBoundingClientRect().top + window.pageYOffset - offset;
      window.scrollTo({ top, behavior: 'smooth' });
    }
    return;
  }

  document.querySelectorAll('.menu-section').forEach(sec => {
    sec.style.display = '';
  });

  const slug = slugify(category);
  const target = document.getElementById(`category-${slug}`);
  if (target) {
    const offset = getStickyOffset();
    const top = target.getBoundingClientRect().top + window.pageYOffset - offset;
    window.scrollTo({ top, behavior: 'smooth' });
  }
}

function getStickyOffset() {
  const header = document.querySelector('.header');
  const catNav = document.querySelector('.category-nav');
  let offset = 20;
  if (header) offset += header.offsetHeight;
  if (catNav) offset += catNav.offsetHeight;
  return offset;
}


/* ============================================================
   11. Scroll Spy
   ============================================================ */
function initScrollSpy() {
  const sections = document.querySelectorAll('.menu-section');
  if (sections.length === 0) return;

  const observerOptions = {
    root: null,
    rootMargin: '-140px 0px -60% 0px',
    threshold: 0
  };

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const cat = entry.target.dataset.category;
        if (cat && cat !== activeCategory) {
          activeCategory = cat;
          document.querySelectorAll('.category-pill').forEach(pill => {
            pill.classList.toggle('active', pill.dataset.category === cat);
          });

          const activePill = document.querySelector(`.category-pill[data-category="${cat}"]`);
          if (activePill) {
            activePill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
          }
        }
      }
    });
  }, observerOptions);

  sections.forEach(sec => observer.observe(sec));
}


/* ============================================================
   12. Review Carousel
   ============================================================ */
function initReviewCarousel() {
  const reviews = [
    {
      name: 'Rahul Sharma', rating: 5,
      text: 'Amazing food and great ambience! The Butter Chicken is absolutely divine. Best café in town!',
      time: '2 weeks ago', avatar: 'RS'
    },
    {
      name: 'Priya Das', rating: 5,
      text: 'Loved the Haveli Fizz and the Paneer Tikka. The staff is very friendly and the café has a beautiful vibe.',
      time: '1 month ago', avatar: 'PD'
    },
    {
      name: 'Amit Roy', rating: 4,
      text: 'Great variety of mocktails and snacks. The Cold Coffee with Ice-cream is a must try! Will definitely visit again.',
      time: '3 weeks ago', avatar: 'AR'
    },
    {
      name: 'Sneha Gupta', rating: 5,
      text: 'The shawarma here is the best I\'ve ever had! Perfectly spiced and generous portions. Highly recommended!',
      time: '1 week ago', avatar: 'SG'
    },
    {
      name: 'Vikram Singh', rating: 5,
      text: 'Excellent quality food at reasonable prices. The Tandoori Chicken is cooked to perfection. A hidden gem!',
      time: '2 months ago', avatar: 'VS'
    },
    {
      name: 'Ananya Bose', rating: 4,
      text: 'Beautiful interiors and Instagram-worthy presentation. The Drums of Heaven are crispy and delicious!',
      time: '3 weeks ago', avatar: 'AB'
    }
  ];

  const track = document.getElementById('review-carousel-track');
  const dotsContainer = document.getElementById('review-dots');
  if (!track) return;

  track.innerHTML = reviews.map(review => `
    <div class="review-card">
      <div class="review-card__header">
        <div class="review-card__avatar">${review.avatar}</div>
        <div class="review-card__author">
          <span class="review-card__name">${escapeHtml(review.name)}</span>
          <span class="review-card__time">${review.time}</span>
        </div>
      </div>
      <div class="review-card__stars">
        ${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}
      </div>
      <p class="review-card__text">${escapeHtml(review.text)}</p>
    </div>
  `).join('');

  if (dotsContainer) {
    dotsContainer.innerHTML = reviews.map((_, i) => `
      <button class="review-dot ${i === 0 ? 'active' : ''}" data-index="${i}" aria-label="Go to review ${i + 1}"></button>
    `).join('');

    dotsContainer.addEventListener('click', e => {
      const dot = e.target.closest('.review-dot');
      if (!dot) return;
      const idx = parseInt(dot.dataset.index, 10);
      goToReview(idx);
      resetAutoPlay();
    });
  }

  function goToReview(index) {
    currentReviewIndex = index;
    const cards = track.querySelectorAll('.review-card');
    if (cards.length === 0) return;

    const card = cards[index];
    const scrollLeft = card.offsetLeft - track.offsetLeft -
      (track.clientWidth / 2 - card.clientWidth / 2);

    track.scrollTo({ left: scrollLeft, behavior: 'smooth' });

    if (dotsContainer) {
      dotsContainer.querySelectorAll('.review-dot').forEach((d, i) => {
        d.classList.toggle('active', i === index);
      });
    }
  }

  function autoAdvance() {
    const cards = track.querySelectorAll('.review-card');
    currentReviewIndex = (currentReviewIndex + 1) % cards.length;
    goToReview(currentReviewIndex);
  }

  function resetAutoPlay() {
    clearInterval(reviewAutoPlayTimer);
    reviewAutoPlayTimer = setInterval(autoAdvance, 4000);
  }

  reviewAutoPlayTimer = setInterval(autoAdvance, 4000);

  track.addEventListener('mouseenter', () => clearInterval(reviewAutoPlayTimer));
  track.addEventListener('mouseleave', () => {
    reviewAutoPlayTimer = setInterval(autoAdvance, 4000);
  });
  track.addEventListener('touchstart', () => clearInterval(reviewAutoPlayTimer), { passive: true });
  track.addEventListener('touchend', () => {
    reviewAutoPlayTimer = setInterval(autoAdvance, 4000);
  });
}


/* ============================================================
   13. Reputation Management — Review Modal
   ============================================================ */
function openReviewModal() {
  let overlay = document.querySelector('.modal-overlay');

  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="review-modal">
        <button class="review-modal__close" aria-label="Close">&times;</button>

        <div class="review-modal__step review-modal__step--stars active" id="review-step-stars">
          <h3 class="review-modal__title">Rate Your Experience</h3>
          <p class="review-modal__subtitle">How was your visit to Haveli Café?</p>
          <div class="review-modal__stars" id="modal-stars">
            ${[1,2,3,4,5].map(n => `
              <button class="review-star" data-value="${n}" aria-label="${n} star${n > 1 ? 's' : ''}">★</button>
            `).join('')}
          </div>
          <p class="review-modal__hint">Tap a star to rate</p>
        </div>

        <div class="review-modal__step review-modal__step--redirect" id="review-step-redirect">
          <div class="review-modal__success-icon">🎉</div>
          <h3 class="review-modal__title">Thank You!</h3>
          <p class="review-modal__subtitle">We're thrilled you enjoyed your experience! Redirecting you to Google to share your review…</p>
          <div class="review-modal__loader"></div>
        </div>

        <div class="review-modal__step review-modal__step--feedback" id="review-step-feedback">
          <h3 class="review-modal__title">We'd Love Your Feedback</h3>
          <p class="review-modal__subtitle">Help us improve — your feedback stays private.</p>
          <form id="feedback-form" class="review-modal__form">
            <div class="form-group">
              <label>What could we improve?</label>
              <div class="feedback-categories">
                ${['Food', 'Service', 'Ambience', 'Delivery', 'Other'].map(cat => `
                  <label class="feedback-chip">
                    <input type="radio" name="feedback-category" value="${cat}">
                    <span>${cat}</span>
                  </label>
                `).join('')}
              </div>
            </div>
            <div class="form-group">
              <label for="feedback-comments">Tell us more</label>
              <textarea id="feedback-comments" name="comments" rows="3" placeholder="Your feedback helps us serve you better…"></textarea>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="feedback-name">Name (optional)</label>
                <input type="text" id="feedback-name" name="name" placeholder="Your name">
              </div>
              <div class="form-group">
                <label for="feedback-phone">Phone (optional)</label>
                <input type="tel" id="feedback-phone" name="phone" placeholder="+91 XXXXX XXXXX">
              </div>
            </div>
            <button type="submit" class="review-modal__submit">Submit Feedback</button>
          </form>
        </div>

        <div class="review-modal__step review-modal__step--thankyou" id="review-step-thankyou">
          <div class="review-modal__success-icon">💛</div>
          <h3 class="review-modal__title">Thank You!</h3>
          <p class="review-modal__subtitle">Your feedback means a lot to us. We'll work to make your next visit even better.</p>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    overlay.querySelector('.review-modal__close').addEventListener('click', closeReviewModal);
    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeReviewModal();
    });

    const starsContainer = document.getElementById('modal-stars');
    starsContainer.addEventListener('click', e => {
      const star = e.target.closest('.review-star');
      if (star) handleStarClick(parseInt(star.dataset.value, 10));
    });

    starsContainer.addEventListener('mouseover', e => {
      const star = e.target.closest('.review-star');
      if (!star) return;
      const val = parseInt(star.dataset.value, 10);
      starsContainer.querySelectorAll('.review-star').forEach((s, i) => {
        s.classList.toggle('hover', i < val);
      });
    });

    starsContainer.addEventListener('mouseleave', () => {
      starsContainer.querySelectorAll('.review-star').forEach(s => {
        s.classList.remove('hover');
      });
    });

    const feedbackForm = document.getElementById('feedback-form');
    feedbackForm.addEventListener('submit', e => {
      e.preventDefault();
      const formData = {
        category: feedbackForm.querySelector('input[name="feedback-category"]:checked')?.value || '',
        comments: feedbackForm.querySelector('#feedback-comments').value,
        name: feedbackForm.querySelector('#feedback-name').value,
        phone: feedbackForm.querySelector('#feedback-phone').value
      };
      submitFeedback(formData);
    });
  }

  overlay.classList.add('active');
  document.body.style.overflow = 'hidden';

  showReviewStep('review-step-stars');
  const starsContainer = document.getElementById('modal-stars');
  if (starsContainer) {
    starsContainer.querySelectorAll('.review-star').forEach(s => {
      s.classList.remove('selected', 'hover');
    });
  }
}

function showReviewStep(stepId) {
  document.querySelectorAll('.review-modal__step').forEach(step => {
    step.classList.toggle('active', step.id === stepId);
  });
}

function handleStarClick(rating) {
  const starsContainer = document.getElementById('modal-stars');
  starsContainer.querySelectorAll('.review-star').forEach((star, i) => {
    star.classList.toggle('selected', i < rating);
  });

  setTimeout(() => {
    if (rating >= 4) {
      feedbackSubmitted = true;
      if (reviewPopupInterval) clearInterval(reviewPopupInterval);
      showReviewStep('review-step-redirect');
      setTimeout(() => {
        window.open(GOOGLE_REVIEW_URL, '_blank');
        setTimeout(closeReviewModal, 1000);
      }, 2000);
    } else {
      showReviewStep('review-step-feedback');
    }
  }, 400);
}

function submitFeedback(formData) {
  console.log('Feedback submitted:', formData);
  feedbackSubmitted = true;
  if (reviewPopupInterval) clearInterval(reviewPopupInterval);
  showReviewStep('review-step-thankyou');
  setTimeout(closeReviewModal, 3000);
}

function closeReviewModal() {
  const overlay = document.querySelector('.modal-overlay');
  if (!overlay) return;

  overlay.classList.remove('active');
  document.body.style.overflow = '';

  setTimeout(() => {
    showReviewStep('review-step-stars');
    const form = document.getElementById('feedback-form');
    if (form) form.reset();
  }, 300);
}


/* ============================================================
   14. Scroll Animations
   ============================================================ */
function initScrollAnimations() {
  const elements = document.querySelectorAll('.animate-on-scroll');
  if (elements.length === 0) return;

  const observerOptions = {
    root: null,
    rootMargin: '0px 0px -60px 0px',
    threshold: 0.1
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, observerOptions);

  elements.forEach(el => observer.observe(el));
}


/* ============================================================
   15. Floating Action Buttons
   ============================================================ */
function initFloatingButtons() {
  const backToTop = document.getElementById('back-to-top');

  if (backToTop) {
    window.addEventListener('scroll', () => {
      backToTop.classList.toggle('visible', window.scrollY > 500);
    }, { passive: true });

    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
}


/* ============================================================
   16. Mobile Menu
   ============================================================ */
function initMobileMenu() {
  const toggle = document.getElementById('mobile-menu-toggle');
  const menu = document.getElementById('mobile-menu');
  const overlay = document.getElementById('mobile-menu-overlay');

  if (!toggle || !menu) return;

  function openMenu() {
    toggle.classList.add('active');
    menu.classList.add('active');
    if (overlay) overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeMenu() {
    toggle.classList.remove('active');
    menu.classList.remove('active');
    if (overlay) overlay.classList.remove('active');
    document.body.style.overflow = '';
  }

  toggle.addEventListener('click', () => {
    if (menu.classList.contains('active')) {
      closeMenu();
    } else {
      openMenu();
    }
  });

  if (overlay) {
    overlay.addEventListener('click', closeMenu);
  }

  menu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      closeMenu();
    });
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.classList.contains('active')) {
      closeMenu();
    }
  });
}


/* ============================================================
   17. Header Scroll Effect
   ============================================================ */
function initHeaderScroll() {
  const header = document.querySelector('.header');
  if (!header) return;

  let ticking = false;

  function updateHeader() {
    if (window.scrollY > 50) {
      header.classList.add('header--scrolled');
    } else {
      header.classList.remove('header--scrolled');
    }
    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(updateHeader);
      ticking = true;
    }
  }, { passive: true });

  updateHeader();
}


/* ============================================================
   18. Image Error Handling
   ============================================================ */
function handleImageError(img) {
  img.onerror = null;
  img.src = PLACEHOLDER_IMAGE;
  img.classList.add('menu-card__image--placeholder');
}


/* ============================================================
   19. Smooth Scroll for Anchor Links
   ============================================================ */
function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#') return;

      const target = document.querySelector(targetId);
      if (!target) return;

      e.preventDefault();

      const offset = getStickyOffset();
      const top = target.getBoundingClientRect().top + window.pageYOffset - offset;

      window.scrollTo({ top, behavior: 'smooth' });
    });
  });
}


/* ============================================================
   20. Counter Animation
   ============================================================ */
function animateCounters() {
  const counters = document.querySelectorAll('[data-count]');
  if (counters.length === 0) return;

  const observerOptions = {
    root: null,
    rootMargin: '0px',
    threshold: 0.3
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const target = parseInt(el.dataset.count, 10);
        const suffix = el.dataset.suffix || '';
        const duration = 2000;
        const start = performance.now();

        function update(now) {
          const elapsed = now - start;
          const progress = Math.min(elapsed / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          const current = Math.floor(eased * target);

          el.textContent = current + suffix;

          if (progress < 1) {
            requestAnimationFrame(update);
          } else {
            el.textContent = target + suffix;
          }
        }

        requestAnimationFrame(update);
        observer.unobserve(el);
      }
    });
  }, observerOptions);

  counters.forEach(counter => observer.observe(counter));
}


/* ============================================================
   22. Call the Waiter Action
   ============================================================ */
function callWaiter() {
  // Check if a toast is already active to prevent duplicates
  if (document.querySelector('.waiter-toast')) return;

  const toast = document.createElement('div');
  toast.className = 'waiter-toast';
  toast.innerHTML = `
    <div class="waiter-toast__content">
      <span class="waiter-toast__icon">🛎️</span>
      <div class="waiter-toast__text">
        <strong>Waiter Called!</strong>
        <span>A staff member will assist you shortly.</span>
      </div>
    </div>
  `;
  document.body.appendChild(toast);
  
  // Trigger animation state
  setTimeout(() => toast.classList.add('active'), 50);
  
  // Auto dismiss after 4 seconds
  setTimeout(() => {
    toast.classList.remove('active');
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}


/* ============================================================
   23. Auto Review Popup
   ============================================================ */
function initAutoReviewPopup() {
  // First popup after 30 seconds of loading
  setTimeout(() => {
    triggerReviewPopup();
  }, 30000);

  // Repeat checks every 30 seconds
  reviewPopupInterval = setInterval(() => {
    triggerReviewPopup();
  }, 30000);
}

function triggerReviewPopup() {
  if (feedbackSubmitted) {
    if (reviewPopupInterval) clearInterval(reviewPopupInterval);
    return;
  }

  const overlay = document.querySelector('.modal-overlay');
  if (overlay && overlay.classList.contains('active')) {
    return; // Already open, don't interrupt
  }

  openReviewModal();
}

document.addEventListener('DOMContentLoaded', () => {
  fetchMenuData();
  initReviewCarousel();
  initScrollAnimations();
  initFloatingButtons();
  initMobileMenu();
  initHeaderScroll();
  initSmoothScroll();
  initAutoReviewPopup();
});
