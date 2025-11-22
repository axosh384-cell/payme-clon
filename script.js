'use strict';

const $ = (sel) => document.querySelector(sel);

// Elements
const accountBtn = $('#btnAccount');
const accountModal = $('#accountModal');
const closeAccount = $('#closeAccount');
const bellBtn = $('#btnBell');
const messagesSection = $('#messagesSection');
const searchBtn = $('#btnSearch');
const searchOverlay = $('#searchOverlay');
const searchInput = $('#searchInput');
const toggleBalanceBtn = $('#btnToggleBalance');
const balanceText = $('#balanceText');
// Quick action buttons
const btnCards = $('#btnCards');
const btnGo = $('#btnGo');
const btnQR = $('#btnQR');
// Quick action sections
const cardsSection = $('#cardsSection');
const goSection = $('#goSection');
const qrSection = $('#qrSection');
// Carousel
const carouselTrack = $('#carouselTrack');

let balanceHidden = false;

function show(el) {
  el.classList.remove('hidden');
}
function hide(el) {
  el.classList.add('hidden');
}

function showOnly(section) {
  const list = [messagesSection, cardsSection, goSection, qrSection];
  list.forEach((el) => el && hide(el));
  section && show(section);
  // scroll to top under fixed header
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Account modal
accountBtn?.addEventListener('click', () => show(accountModal));
closeAccount?.addEventListener('click', () => hide(accountModal));
accountModal?.addEventListener('click', (e) => {
  if (e.target === accountModal) hide(accountModal);
});

// Bell -> Messages section
bellBtn?.addEventListener('click', () => {
  showOnly(messagesSection);
});

// Search overlay
searchBtn?.addEventListener('click', () => {
  show(searchOverlay);
  setTimeout(() => searchInput?.focus(), 50);
});
searchOverlay?.addEventListener('click', (e) => {
  if (e.target === searchOverlay) hide(searchOverlay);
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    hide(searchOverlay);
    hide(accountModal);
  }
});

// Balance eye toggle
const realBalance = '265 621';
const hiddenBalance = '••• •••';

toggleBalanceBtn?.addEventListener('click', () => {
  balanceHidden = !balanceHidden;
  const suffix = " <span class=\"text-white/90 text-xl align-super\">so'm</span>";
  balanceText.innerHTML = (balanceHidden ? hiddenBalance : realBalance) + suffix;
});

// Optional: playful face wiggle intensify on hover
const face = document.querySelector('.animate-wiggle');
face?.addEventListener('mouseenter', () => {
  face.style.animationDuration = '0.9s';
});
face?.addEventListener('mouseleave', () => {
  face.style.animationDuration = '1.6s';
});

// Quick actions routing
btnCards?.addEventListener('click', () => showOnly(cardsSection));
btnGo?.addEventListener('click', () => showOnly(goSection));
btnQR?.addEventListener('click', () => showOnly(qrSection));

// Header scroll effect
if (appHeader && headerBar) {
  const onScroll = () => {
    if (window.scrollY > 8) {
      headerBar.classList.add('bg-slate-950/70','backdrop-blur-sm','shadow-md');
    } else {
      headerBar.classList.remove('bg-slate-950/70','backdrop-blur-sm','shadow-md');
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

// =====================
// Carousel (11 items)
// =====================
let carouselState = {
  images: [], // real images array of {src, alt}
  index: 1,   // start at first real slide (after left-clone)
  intervalId: null,
  gapPx: 12, // updated from computed style
  step: 2,
  delayMs: 10000, // Auto-scroll every 10 seconds
  stride: 0, // card width + gap
  padPx: 0,  // side padding to reveal 1/3 slide
  isDragging: false,
  startPos: 0,
  currentTranslate: 0,
  prevTranslate: 0,
  animationID: null
};

function computeCarouselSizing() {
  if (!carouselTrack) return;
  const container = document.getElementById('carouselContainer');
  if (!container) return;
  const trackStyle = getComputedStyle(carouselTrack);
  const gap = parseFloat(trackStyle.gap || trackStyle.columnGap || '12') || 12;
  carouselState.gapPx = gap;
  const W = container.clientWidth; // inner width (px)
  // We want visible width to equal 2 full slides + 1 gap + 2 * (1/3 slide)
  // => W = (8/3) * card + gap  => card = (W - gap) * 3 / 8
  const cardW = Math.floor(((W - gap) * 3) / 8);
  const cardH = Math.round(cardW * 0.56); // a bit slimmer height to match screenshot
  carouselState.padPx = Math.round(cardW / 3);
  // apply padding to show 1/3 slide on both sides
  container.style.paddingLeft = container.style.paddingRight = `${carouselState.padPx}px`;
  // set sizes on cards
  const cards = carouselTrack.querySelectorAll('.slide-card');
  cards.forEach((c) => {
    c.style.width = `${cardW}px`;
    c.style.height = `${cardH}px`;
  });
  carouselState.stride = cardW + gap;
}

function renderCarousel(images) {
  if (!carouselTrack) return;
  carouselTrack.innerHTML = '';
  if (!images || images.length === 0) return;
  // left clone (last image)
  const leftClone = createSlide(images[images.length - 1], images.length - 1);
  carouselTrack.appendChild(leftClone);
  // real slides
  images.forEach((img, i) => carouselTrack.appendChild(createSlide(img, i)));
  // right clone (first image)
  const rightClone = createSlide(images[0], 0);
  carouselTrack.appendChild(rightClone);
}

function createSlide(img, i) {
  const card = document.createElement('div');
  card.className = 'slide-card rounded-[22px] overflow-hidden bg-gray-200 shrink-0';
  const image = document.createElement('img');
  image.src = img.src;
  image.alt = img.alt || `slide-${i+1}`;
  image.className = 'w-full h-full object-cover';
  // Fallback: if provided extension is wrong, try common alternatives
  const exts = ['.jpg', '.jpeg', '.png', '.webp'];
  let tried = 0;
  image.onerror = () => {
    if (tried > exts.length) return;
    const url = new URL(image.src, window.location.href);
    const pathname = url.pathname;
    const dot = pathname.lastIndexOf('.');
    const base = dot > -1 ? pathname.slice(0, dot) : pathname;
    const nextExt = exts[tried++] || exts[exts.length - 1];
    url.pathname = base + nextExt;
    image.src = url.toString();
  };
  card.appendChild(image);
  return card;
}

function updateCarouselTransform() {
  if (!carouselTrack || !carouselState.images.length) return;
  
  // Handle infinite loop
  const totalSlides = carouselState.images.length;
  if (carouselState.index >= totalSlides + 1) {
    carouselState.index = 1;
    carouselTrack.style.transition = 'none';
    carouselTrack.style.transform = `translateX(${-carouselState.index * carouselState.stride + carouselState.padPx}px)`;
    // Force reflow
    carouselTrack.offsetHeight;
    carouselTrack.style.transition = 'transform 0.3s ease-out';
    return;
  }
  
  const x = -carouselState.index * carouselState.stride + carouselState.padPx;
  carouselTrack.style.transform = `translateX(${x}px)`;
}

function advanceCarousel(by = carouselState.step) {
  const total = carouselState.images.length;
  if (total === 0) return;
  carouselState.index += by;
  updateCarouselTransform();
}

function startCarousel() {
  stopCarousel();
  if (!carouselTrack || !carouselState.images.length) return;
  
  // Set initial position
  updateCarouselTransform();
  
  // Start auto-advance
  carouselState.intervalId = setInterval(() => {
    if (!carouselState.isDragging) {
      carouselState.index++;
      updateCarouselTransform();
    }
  }, carouselState.delayMs);
  
  // Setup drag controls
  setupCarouselDrag();
}

function stopCarousel() {
  if (carouselState.intervalId) {
    clearInterval(carouselState.intervalId);
    carouselState.intervalId = null;
  }
  
  // Remove transition for dragging
  if (carouselTrack) {
    carouselTrack.style.removeProperty('transition');
  }
  
  // Clean up drag event listeners
  if (carouselTrack) {
    carouselTrack.removeEventListener('mousedown', onDragStart);
    carouselTrack.removeEventListener('touchstart', onDragStart);
    window.removeEventListener('mousemove', onDrag);
    window.removeEventListener('touchmove', onDrag);
    window.removeEventListener('mouseup', onDragEnd);
    window.removeEventListener('touchend', onDragEnd);
    window.removeEventListener('mouseleave', onDragEnd);
  }
}

// Public helper: set images from URLs or File objects
window.setCarouselImages = function(list) {
  // list: array of string URLs or File objects
  const images = list.map((item) => {
    if (typeof item === 'string') return { src: item };
    if (item instanceof File) return { src: URL.createObjectURL(item) };
    return { src: String(item) };
  });
  // Ensure exactly 11 items if possible
  carouselState.images = images.slice(0, 11);
  renderCarousel(carouselState.images);
  computeCarouselSizing();
  // start at first real slide (index 1)
  carouselState.index = 1;
  updateCarouselTransform();
  startCarousel();
};

// Touch and mouse drag handling
function setupCarouselDrag() {
  if (!carouselTrack) return;
  
  // Prevent image drag
  const images = carouselTrack.querySelectorAll('img');
  images.forEach(img => {
    img.addEventListener('dragstart', (e) => e.preventDefault());
  });
  
  // Mouse events
  carouselTrack.addEventListener('mousedown', onDragStart);
  carouselTrack.addEventListener('touchstart', onDragStart, { passive: true });
  
  function onDragStart(e) {
    e.preventDefault();
    if (e.type === 'touchstart') {
      carouselState.startPos = e.touches[0].clientX;
    } else {
      carouselState.startPos = e.clientX;
      window.addEventListener('mousemove', onDrag);
      window.addEventListener('mouseup', onDragEnd);
      window.addEventListener('mouseleave', onDragEnd);
    }
    
    carouselState.isDragging = true;
    carouselState.startPos = e.type === 'touchstart' ? e.touches[0].clientX : e.clientX;
    carouselState.prevTranslate = -carouselState.index * carouselState.stride + carouselState.padPx;
    carouselTrack.style.cursor = 'grabbing';
    carouselTrack.style.transition = 'none';
    
    // Stop auto-scroll while dragging
    stopCarousel();
  }
  
  function onDrag(e) {
    if (!carouselState.isDragging) return;
    e.preventDefault();
    
    const currentPosition = e.type === 'touchmove' ? e.touches[0].clientX : e.clientX;
    const diff = currentPosition - carouselState.startPos;
    const newTranslate = carouselState.prevTranslate + diff;
    
    // Apply the translation
    carouselTrack.style.transform = `translateX(${newTranslate}px)`;
  }
  
  function onDragEnd() {
    if (!carouselState.isDragging) return;
    
    // Calculate index based on final position
    const movedBy = -carouselState.prevTranslate + (-carouselState.index * carouselState.stride - carouselState.padPx);
    
    // Determine direction and update index
    if (Math.abs(movedBy) > carouselState.stride * 0.15) { // 15% threshold for easier swiping
      if (movedBy > 0) {
        carouselState.index = Math.max(0, carouselState.index - 1); // Swipe right
      } else {
        carouselState.index = Math.min(carouselState.images.length - 1, carouselState.index + 1); // Swipe left
      }
    }
    
    // Reset and update
    carouselState.isDragging = false;
    carouselTrack.style.cursor = 'grab';
    carouselTrack.style.transition = 'transform 0.3s ease-out';
    updateCarouselTransform();
    
    // Remove event listeners
    window.removeEventListener('mousemove', onDrag);
    window.removeEventListener('mouseup', onDragEnd);
    window.removeEventListener('mouseleave', onDragEnd);
    
    // Restart auto-scroll
    startCarousel();
  }
}

// Initialize carousel from ./images folder (1..11) with extension fallback
if (carouselTrack) {
  const list = Array.from({ length: 11 }, (_, i) => ({
    src: `./images/${i + 1}.jpg`,
    alt: `slide-${i + 1}`
  }));
  
  // Add cursor style and enable smooth scrolling
  carouselTrack.style.cursor = 'grab';
  carouselTrack.style.transition = 'transform 0.5s ease-out';
  
  // Initialize with the first set of images
  window.setCarouselImages(list);
  
  // Start auto-advancing
  startCarousel();
  // Recalculate on resize for precise stride
  window.addEventListener('resize', () => {
    computeCarouselSizing();
    updateCarouselTransform();
  });
  // handle infinite looping with clones
  carouselTrack.addEventListener('transitionend', () => {
    const total = carouselState.images.length;
    if (carouselState.index >= total + 1) {
      // jumped to right clone -> snap back to first real
      carouselTrack.style.transition = 'none';
      carouselState.index = 1;
      updateCarouselTransform();
      // force reflow then restore transition
      void carouselTrack.offsetWidth; 
      carouselTrack.style.transition = '';
    }
  });
  // Upload/drag-drop features intentionally removed per user's request
}
