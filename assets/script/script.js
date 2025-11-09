// App state
let cart = JSON.parse(localStorage.getItem('beans_cart') || '[]'); // array of {id, name, basePrice, unitPrice, qty, selections}
let current = JSON.parse(localStorage.getItem('beans_current') || JSON.stringify({ // for customization
  id: null, name:'', basePrice:0, image:'', qty:1,
  selections:{
    temperature:'Cold',
    ice:'Normal Ice',
    coffee:'Standard',
    sweetness:'Regular',
    addons:['No Toppings']
  }
}));

// Order sequence storage key and orders list key
const ORDER_SEQ_KEY = 'beans_order_seq_v1';
const ORDERS_LIST_KEY = 'beans_orders';

// Utility: navigate to page
function navigateTo(page){
  // save state
  localStorage.setItem('beans_cart', JSON.stringify(cart));
  localStorage.setItem('beans_current', JSON.stringify(current));
  window.location.href = page;
}

// Global showAlert helper (uses Bootstrap modal when available)
function showAlert(message, title){
  try{
    // try to find existing modal in DOM
    let modalEl = document.getElementById('globalAlertModal');
    if(!modalEl){
      // create modal once and append to body
      modalEl = document.createElement('div');
      modalEl.id = 'globalAlertModal';
      modalEl.className = 'modal fade';
      modalEl.tabIndex = -1;
      modalEl.innerHTML = `
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content" style="border-radius:12px;">
            <div class="modal-header"><h5 class="modal-title" id="globalAlertModalLabel">${title || 'Notice'}</h5>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body" id="globalAlertModalBody">${message}</div>
            <div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">OK</button></div>
          </div>
        </div>
      `;
      document.body.appendChild(modalEl);
    } else {
      const titleEl = modalEl.querySelector('#globalAlertModalLabel');
      const bodyEl = modalEl.querySelector('#globalAlertModalBody');
      if(titleEl) titleEl.innerText = title || 'Notice';
      if(bodyEl) bodyEl.innerText = message;
    }
    if(window.bootstrap && bootstrap.Modal){
      const modal = new bootstrap.Modal(modalEl, {backdrop:'static'});
      modal.show();
    } else {
      alert(message);
    }
  }catch(e){ try{ alert(message); }catch(err){} }
}

// Animated navigate: fade out then navigate
function animatedNavigate(page){
  try{
    document.body.classList.add('page-fade-out');
    setTimeout(()=>{ window.location.href = page; }, 360);
  }catch(e){ window.location.href = page; }
}

// Utility: show/hide pages (for single page, but we'll adapt)
function showOnly(pageId){
  // since separate pages, this might not be used, but keep for compatibility
  const pages = ['landingPage','loginPage','dntPage','menuPage','customPage','cartPage','paymentPage','successPage'];
  pages.forEach(id => {
    const el = document.getElementById(id);
    if(!el) return;
    el.style.display = (id===pageId ? '' : 'none');
  });
  // ensure layout for menu/custom/cart
  if(pageId==='menuPage') document.getElementById('menuPage').style.display = 'block';
  if(pageId==='customPage') document.getElementById('customPage').style.display = 'block';
  if(pageId==='cartPage') document.getElementById('cartPage').style.display = 'block';
  if(pageId==='paymentPage') document.getElementById('paymentPage').style.display = 'block';
  if(pageId==='successPage') document.getElementById('successPage').style.display = 'flex';
}

/* User / Profile helpers
   - stores `beans_user` in localStorage as { username: '...' } when logged in
   - if missing, user is considered Guest
*/
function getUser(){
  try{ return JSON.parse(localStorage.getItem('beans_user') || 'null'); }catch(e){ return null; }
}
function setUser(obj){
  if(!obj) localStorage.removeItem('beans_user');
  else localStorage.setItem('beans_user', JSON.stringify(obj));
}

function updateUserUI(){
  const user = getUser();
  const greeting = document.getElementById('greeting');
  const profileBtn = document.getElementById('profileBtn');
  if(greeting) greeting.innerText = `Welcome, ${user && user.username ? user.username : 'Guest'}`;
  if(profileBtn) profileBtn.innerText = `${user && user.username ? user.username : 'Guest'} ▾`;
}

function toggleProfileMenu(){
  const menu = document.getElementById('profileMenu');
  const btn = document.getElementById('profileBtn');
  if(!menu || !btn) return;
  const isShown = menu.style.display === 'block';
  menu.style.display = isShown ? 'none' : 'block';
  btn.setAttribute('aria-expanded', String(!isShown));
}

function doLogout(){
  // clear user and remove cart contents on logout
  setUser(null);
  cart = [];
  try{ localStorage.removeItem('beans_cart'); }catch(e){}
  updateUserUI();
  updateCartBadge();
  // redirect to login page
  navigateTo('login.html');
}

/* Landing -> Login */
function toLogin(){
  // play landing open animation then go to login.html
  landingOpenAndGo('login.html');
}

function landingOpenAndGo(targetPage){
  try{
    const landing = document.getElementById('landingPage');
    if(!landing){ navigateTo(targetPage); return; }
    // prevent repeated clicks
    if(landing.classList.contains('landing-opening')) return;
    landing.classList.add('landing-opening');
    // trigger animation class
    landing.classList.add('landing-open');
    // navigate after animation completes (match CSS duration ~520ms)
    setTimeout(()=>{ navigateTo(targetPage); }, 540);
  }catch(e){ navigateTo(targetPage); }
}
function backToLanding(e){
  e && e.stopPropagation && e.stopPropagation();
  navigateTo('index.html');
}

/* Login actions */
function doLogin(){
  // attempt real login: check stored users
  const u = (document.getElementById('username') || {}).value || '';
  const p = (document.getElementById('password') || {}).value || '';
  const users = JSON.parse(localStorage.getItem('beans_users') || '[]');
  if(!users || users.length===0){
    // no users: redirect automatically to register page with a small fade
    animatedNavigate('register.html');
    return;
  }
  const found = users.find(x=> x.username===u && x.password===p);
  if(found){
    // set current user and go to dine/take
    setUser({ username: found.username, phone: found.phone });
    navigateTo('dnt.html');
  } else {
    showAlert('Invalid credentials. If you do not have an account, please register first.', 'Login Failed');
  }
}
function doRegister(){
  // open register page
  navigateTo('register.html');
}

/* Registration & OTP helpers */
function getRegisteredUsers(){
  try{ return JSON.parse(localStorage.getItem('beans_users') || '[]'); }catch(e){ return []; }
}

function saveRegisteredUser(username, password, phone){
  const users = getRegisteredUsers();
  // prevent duplicate username
  if(users.find(u=>u.username===username)){
    showAlert('Username already exists. Please choose another.', 'Registration Error');
    return false;
  }
  users.push({ username, password, phone, createdAt: new Date().toISOString() });
  localStorage.setItem('beans_users', JSON.stringify(users));
  // clear pending registration
  localStorage.removeItem('beans_pending_registration');
  return true;
}

function generateAndStoreOTPForPhone(phone){
  // generate 6-digit code
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const payload = { phone, code, expiresAt: Date.now() + (5*60*1000) }; // 5 minutes
  localStorage.setItem('beans_pending_otp', JSON.stringify(payload));
  return code;
}

function verifyOTP(code){
  try{
    const stored = JSON.parse(localStorage.getItem('beans_pending_otp') || 'null');
    if(!stored) return false;
    if(Date.now() > (stored.expiresAt||0)) { localStorage.removeItem('beans_pending_otp'); return false; }
    const ok = stored.code === String(code).trim();
    if(ok) localStorage.removeItem('beans_pending_otp');
    return ok;
  }catch(e){ return false; }
}

function backToLoginFromDNT(){ navigateTo('login.html'); }

function goToDNT(){ navigateTo('dnt.html'); }

/* DNT -> Menu */
function goToMenu(){ navigateTo('menu.html'); }
function backToDNT(){ navigateTo('dnt.html'); }

/* Menu filters */
function showCoffee(){
  document.getElementById('coffeeMenu').style.display='grid';
  document.getElementById('nonCoffeeMenu').style.display='none';
  document.getElementById('coffeeBtn').classList.add('active');
  document.getElementById('nonCoffeeBtn').classList.remove('active');
}
function showNonCoffee(){
  document.getElementById('coffeeMenu').style.display='none';
  document.getElementById('nonCoffeeMenu').style.display='grid';
  document.getElementById('coffeeBtn').classList.remove('active');
  document.getElementById('nonCoffeeBtn').classList.add('active');
}

/* Customization: open with given drink data */
function showCustomPage(name, basePrice, image){
  current.id = Date.now(); // temporary id
  current.name = name;
  current.basePrice = Number(basePrice);
  current.image = image || '';
  current.qty = 1;
  current.selections = {
    temperature:'Cold',
    ice:'Normal Ice',
    coffee:'Standard',
    sweetness:'Regular',
    addons:['No Toppings']
  };
  // save and navigate
  localStorage.setItem('beans_current', JSON.stringify(current));
  navigateTo('custom.html');
}

function backToMenu(){ navigateTo('menu.html'); }

// attach click handlers for option buttons (call on custom page load)
function wireCustomButtons(){
  // single-select sections
  document.querySelectorAll('.custom-section[data-single="true"]').forEach(section=>{
    section.querySelectorAll('.option-btn').forEach(btn=>{
      btn.onclick = ()=> {
        section.querySelectorAll('.option-btn').forEach(b=>b.classList.remove('active'));
        btn.classList.add('active');
        // set selection
        const group = section.dataset.group;
        const val = btn.dataset.value || btn.innerText.trim();
        if(group==='temperature') current.selections.temperature = val;
        if(group==='ice') current.selections.ice = val;
        if(group==='coffee') current.selections.coffee = val;
        if(group==='sweetness') current.selections.sweetness = val;
        updatePriceDisplay();
      };
    });
  });

  // multi-select addons (max N)
  document.querySelectorAll('.custom-section[data-single="false"]').forEach(section=>{
    const max = parseInt(section.dataset.max || '3');
    section.querySelectorAll('.option-btn').forEach(btn=>{
      btn.onclick = ()=>{
        const val = btn.dataset.value || btn.innerText.trim();
        const activeBtns = [...section.querySelectorAll('.option-btn.active')];
        const isActive = btn.classList.contains('active');

        if(isActive){
          // remove
          btn.classList.remove('active');
        } else {
          // add (but enforce max)
          if(activeBtns.length >= max){
            showAlert('You can select up to ' + max + ' add-ons.', 'Selection Limit');
            return;
          }
          btn.classList.add('active');
        }

        // ensure "No Toppings" logic
        const selected = [...section.querySelectorAll('.option-btn.active')].map(b=>b.dataset.value || b.innerText.trim());
        const noToppingBtn = section.querySelector('.option-btn[data-value="No Toppings"]');
        if(selected.length === 0){
          if(noToppingBtn) noToppingBtn.classList.add('active');
        } else {
          if(noToppingBtn) noToppingBtn.classList.remove('active');
        }

        // update selection array
        const activeVals = [...section.querySelectorAll('.option-btn.active')].map(b=>b.dataset.value || b.innerText.trim());
        current.selections.addons = activeVals.length? activeVals : ['No Toppings'];
        updatePriceDisplay();
      };
    });
  });

  // quantity
  document.getElementById('qtyPlus').onclick = ()=>{
    current.qty++;
    document.getElementById('qtyVal').innerText = current.qty;
    updatePriceDisplay();
  };
  document.getElementById('qtyMinus').onclick = ()=>{
    if(current.qty>1) current.qty--;
    document.getElementById('qtyVal').innerText = current.qty;
    updatePriceDisplay();
  };

  // add to cart button
  document.getElementById('addToCartBtn').onclick = ()=>{
    addCurrentToCart();
  };
}

// compute price: base + coffeeshot + add-ons -> unitPrice, multiplied by qty
function computeUnitPrice(){
  let unit = Number(current.basePrice || 0);
  // extra from active option-btns with data-price (single-select coffee)
  const coffeeActive = document.querySelector('.custom-section[data-group="coffee"] .option-btn.active');
  if(coffeeActive && coffeeActive.dataset.price) unit += Number(coffeeActive.dataset.price);

  // add-ons active with data-price (exclude No Toppings price if 0)
  document.querySelectorAll('.custom-section[data-group="addons"] .option-btn.active').forEach(btn=>{
    const p = Number(btn.dataset.price||0);
    unit += p;
  });
  return unit;
}

function updatePriceDisplay(){
  const unit = computeUnitPrice();
  const total = unit * (current.qty||1);
  document.getElementById('priceDisplay').innerText = `₱${total.toFixed(2)}`;
}

// Add customized item to cart
function addCurrentToCart(){
  const unit = computeUnitPrice();
  const item = {
    id: Date.now(),
    name: current.name,
    basePrice: current.basePrice,
    unitPrice: unit,
    qty: current.qty,
    selections: JSON.parse(JSON.stringify(current.selections))
  };
  cart.push(item);
  // reset current qty to 1 for next customization
  current.qty = 1;
  document.getElementById('qtyVal').innerText='1';
  updateCartBadge();
  // show added-to-cart feedback page then return to menu
  localStorage.setItem('beans_cart', JSON.stringify(cart));
  navigateTo('added.html');
}

/* Cart operations */
function showCart(){
  renderCart();
  // since separate page, already on cart.html
}

function openCart(){ navigateTo('cart.html'); }

function renderCart(){
  const list = document.getElementById('cartItemsList');
  list.innerHTML = '';
  let grand = 0;
  if(cart.length===0){
    list.innerHTML = '<p style="text-align:center; padding:16px; color:#666;">Your cart is empty.</p>';
  } else {
    cart.forEach((it, idx)=>{
      const itemTotal = it.unitPrice * it.qty;
      grand += itemTotal;
      const div = document.createElement('div');
      div.className = 'cart-item';
      div.innerHTML = `
        <div class="meta">
          <div style="font-weight:800">${it.name} <span style="font-weight:600; color:#666; font-size:0.9rem;">(₱${it.unitPrice.toFixed(2)} each)</span></div>
          <div style="font-size:0.9rem; color:#444; margin-top:6px;">
            ${Object.entries(it.selections).map(([k, v])=>{
              if(Array.isArray(v)) return `<span style="font-weight:600">${k}:</span> ${v.join(', ')}`;
              return `<span style="font-weight:600">${k}:</span> ${v}`;
            }).join(' | ')}
          </div>
        </div>
        <div class="actions">
          <div style="display:flex; align-items:center; gap:6px;">
            <button class="small-btn" onclick="decreaseCartQty(${idx})">-</button>
            <div style="min-width:28px; text-align:center; font-weight:700;">${it.qty}</div>
            <button class="small-btn" onclick="increaseCartQty(${idx})">+</button>
          </div>
          <div style="min-width:90px; text-align:right; font-weight:800;">₱${itemTotal.toFixed(2)}</div>
          <button class="remove-btn" onclick="removeCartItem(${idx})">Remove</button>
        </div>
      `;
      list.appendChild(div);
    });
  }
  document.getElementById('grandTotal').innerText = `₱${grand.toFixed(2)}`;
  updateCartBadge();
}

function decreaseCartQty(index){
  if(cart[index].qty>1) cart[index].qty--;
  else { if(!confirm('Remove item from cart?')) return; else cart.splice(index,1); }
  renderCart();
}
function increaseCartQty(index){
  cart[index].qty++;
  renderCart();
}
function removeCartItem(index){
  // use modal confirmation instead of native confirm()
  // store pending delete index on the window so modal handler can access
  window.__pendingDeleteIndex = index;
  const delModalEl = document.getElementById('deleteConfirmModal');
  if(delModalEl){
    const delModal = new bootstrap.Modal(delModalEl);
    delModal.show();
  } else {
    // fallback
    if(confirm('Remove this item?')){ cart.splice(index,1); renderCart(); }
  }
}

// wire confirm button for modal (if present)
document.addEventListener('DOMContentLoaded', function(){
  const confirmBtn = document.getElementById('confirmDeleteBtn');
  if(confirmBtn){
    confirmBtn.addEventListener('click', function(){
      const idx = window.__pendingDeleteIndex;
      if(typeof idx === 'number'){
        // perform deletion
        cart.splice(idx,1);
        // hide confirm modal
        const delModalEl = document.getElementById('deleteConfirmModal');
        const delModal = bootstrap.Modal.getInstance(delModalEl);
        if(delModal) delModal.hide();

        // re-render and show success modal for a brief moment
        renderCart();
        const successEl = document.getElementById('deleteSuccessModal');
        if(successEl){
          const sModal = new bootstrap.Modal(successEl);
          sModal.show();
          setTimeout(()=>{ sModal.hide(); }, 1200);
        }
      }
    });
  }
});

function continueShopping(){ navigateTo('menu.html'); }
function backToMenuFromCart(){ navigateTo('menu.html'); }

/* Checkout -> Payment */
function checkout(){
  if(cart.length===0){ showAlert('Cart is empty. Add items first.', 'Cart Empty'); return; }
  // show upsell page first (offer best-sellers), then proceed to payment
  navigateTo('upsell.html');
}

/* Upsell helpers: allow adding best-seller(s) quickly or skipping to payment */
function addBestSellerToCart(name='Caramel Macchiato', price=99, image=''){
  const item = {
    id: Date.now(),
    name: name,
    basePrice: Number(price),
    unitPrice: Number(price),
    qty: 1,
    selections: { temperature:'Cold', ice:'Normal Ice', coffee:'Standard', sweetness:'Regular', addons:['No Toppings'] }
  };
  cart.push(item);
  localStorage.setItem('beans_cart', JSON.stringify(cart));
  updateCartBadge();
  // after adding, proceed to payment
  navigateTo('payment.html');
}

function skipUpsellToPayment(){
  // Just go to payment without adding
  navigateTo('payment.html');
}

function backToCartFromPayment(){
  navigateTo('cart.html');
}

/* Payment: Cash */
function payCash(){
  const grand = cart.reduce((s,it)=> s + it.unitPrice * it.qty, 0);
  // show bootstrap modal confirmation instead of native confirm
  const modalEl = document.getElementById('cashConfirmModal');
  if(!modalEl){
    // fallback
    if(!confirm(`Pay with cash? Total: ₱${grand.toFixed(2)}\n\nConfirm to place order.`)) return;
    orderSuccess(grand, 'Cash', null);
    return;
  }
  const modal = new bootstrap.Modal(modalEl, {backdrop:'static'});
  // set text
  const txt = document.getElementById('cashConfirmText');
  if(txt) txt.innerText = `Pay with cash? Total: ₱${grand.toFixed(2)}`;

  // wire confirm button (remove previous handlers first)
  const confirmBtn = document.getElementById('confirmCashBtn');
    if(confirmBtn){
      const handler = ()=>{
        // disable button and show processing state
        confirmBtn.disabled = true;
        const prevText = confirmBtn.innerText;
        confirmBtn.innerText = 'Processing...';

        // brief delay to simulate processing, then show toast and complete order
        setTimeout(()=>{
          // show payment toast if present
          try{
            const toastEl = document.getElementById('paymentToast');
            const toastBody = document.getElementById('paymentToastBody');
            if(toastBody) toastBody.innerText = `Order placed — ₱${grand.toFixed(2)}`;
            if(toastEl && window.bootstrap && bootstrap.Toast){
              const t = new bootstrap.Toast(toastEl);
              t.show();
            }
          }catch(e){}

          // hide modal
          try{ bootstrap.Modal.getInstance(modalEl).hide(); }catch(e){}
          // finalize order
          orderSuccess(grand, 'Cash', null);

          // restore button state (in case modal reuse)
          confirmBtn.disabled = false;
          confirmBtn.innerText = prevText;
          confirmBtn.removeEventListener('click', handler);
        }, 900);
      };
      // ensure no duplicate
      confirmBtn.removeEventListener('click', handler);
      confirmBtn.addEventListener('click', handler);
    }
    modal.show();
}

/* Payment: GCash */
function openGcashModal(){
  // open bootstrap modal
  const gcashModal = new bootstrap.Modal(document.getElementById('gcashModal'), {backdrop:'static'});
  // clear fields
  document.getElementById('gcashPayer').value = '';
  document.getElementById('gcashRef').value = '';
  // update QR to include amount (optional) - here we keep placeholder but could include amount text in data
  const grand = cart.reduce((s,it)=> s + it.unitPrice * it.qty, 0);
  const qrImg = document.getElementById('gcashQRImg');
  // we create a placeholder QR with amount embedded (just for uniqueness)
  try{
    const qrData = encodeURIComponent(`beans-coffee-pay|amount:${grand.toFixed(2)}`);
    qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${qrData}`;
  } catch(e){ /* ignore */ }
  gcashModal.show();
}

function confirmGcashPayment(){
  const payer = document.getElementById('gcashPayer').value.trim();
  const ref = document.getElementById('gcashRef').value.trim();
  const grand = cart.reduce((s,it)=> s + it.unitPrice * it.qty, 0);
  if(!payer || !ref){
  showAlert('Please enter payer name and transaction reference.', 'GCash Payment');
    return;
  }
  // Close modal
  const modalEl = document.getElementById('gcashModal');
  const modal = bootstrap.Modal.getInstance(modalEl);
  if(modal) modal.hide();

  // simulate verification and success
  orderSuccess(grand, 'GCash', {payer, ref});
}

/* Order success flow */
function orderSuccess(amount, method, details){
  // snapshot cart items before clearing
  const itemsSnapshot = cart.map(it => ({
    name: it.name,
    unitPrice: it.unitPrice,
    qty: it.qty,
    selections: it.selections
  }));

  // generate order number (persisted in localStorage)
  let seq = Number(localStorage.getItem(ORDER_SEQ_KEY) || 0);
  seq = seq + 1;
  localStorage.setItem(ORDER_SEQ_KEY, String(seq));
  const orderNum = String(seq).padStart(4,'0');

  // build order object to save in localStorage
  const orderObj = {
    orderNumber: orderNum,
    items: itemsSnapshot,
    total: Number(amount).toFixed(2),
    paymentMethod: method,
    paymentDetails: details || null,
    createdAt: new Date().toISOString()
  };

  // save to orders list in localStorage
  try {
    const existing = JSON.parse(localStorage.getItem(ORDERS_LIST_KEY) || '[]');
    existing.push(orderObj);
    localStorage.setItem(ORDERS_LIST_KEY, JSON.stringify(existing));
  } catch(e){
    console.error('Failed saving order to localStorage', e);
  }

  // save success data for success page
  const successData = {
    orderNumber: orderNum,
    paidAmount: Number(amount).toFixed(2),
    paymentMethod: method,
    paymentDetails: details
  };
  localStorage.setItem('beans_success', JSON.stringify(successData));

  // clear cart
  cart = [];
  localStorage.setItem('beans_cart', JSON.stringify(cart));

  // show success page
  navigateTo('success.html');
}

function backToLandingFromSuccess(){
  navigateTo('index.html');
}

/* cart badge */
function updateCartBadge(){
  const badge = document.getElementById('cartBadge');
  if(badge){
    const totalItems = cart.reduce((s,it)=> s + it.qty, 0);
    if(totalItems>0){
      badge.style.display = 'inline-block';
      badge.innerText = totalItems;
    } else {
      badge.style.display = 'none';
    }
  }
}

/* helper: escapeHtml (small) */
function escapeHtml(s){
  if(!s) return '';
  return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
}

/* initialize: show landing initially */
if(window.location.pathname.endsWith('index.html') || window.location.pathname === '/' || window.location.pathname.endsWith('admin.html')){
  showOnly('landingPage');
}

// load sequence into UI or console for debugging (optional)
(function loadInit(){
  const seq = Number(localStorage.getItem(ORDER_SEQ_KEY) || 0);
  console.log('beans_order_seq (current):', seq);
})();

// Attach global click handlers for profile dropdown (if present)
document.addEventListener('click', function(e){
  const profileBtn = document.getElementById('profileBtn');
  const profileMenu = document.getElementById('profileMenu');
  if(!profileBtn) return;
  if(profileBtn.contains(e.target)){
    // toggled by clicking the button
    toggleProfileMenu();
    return;
  }
  // click outside should close menu
  if(profileMenu && !profileMenu.contains(e.target)){
    profileMenu.style.display = 'none';
    profileBtn.setAttribute('aria-expanded','false');
  }
});

// When DOM content loads on menu.html, update the greeting and wire logout
document.addEventListener('DOMContentLoaded', function(){
  try{ updateUserUI(); }catch(e){}
  const logoutBtn = document.getElementById('logoutBtn');
  if(logoutBtn) logoutBtn.onclick = doLogout;
  
  // --- UI animation initializers (cute coffee-shop feel) ---
  try{
    // fade in title and greeting
    const title = document.querySelector('.menu-title');
    const greet = document.querySelector('.greeting');
    if(title) setTimeout(()=> title.classList.add('fade-in-ready'), 120);
    if(greet) setTimeout(()=> greet.classList.add('fade-in-ready'), 160);

    // set a CSS index for each menu item so CSS handles the staggered entrance (no timers)
    const items = Array.from(document.querySelectorAll('.menu-item'));
    items.forEach((it, idx)=>{ it.style.setProperty('--i', String(idx)); });

    // small pop animation for interactive buttons — use a single RAF to add class once
    const btns = Array.from(document.querySelectorAll('.filter-btn, .bottom-btn, .dnt-btn, .profile-btn'));
    if(btns.length){
      requestAnimationFrame(()=>{
        btns.forEach(b=> b.classList.add('btn-pop'));
        // remove pop class after animation ends using a single timer
        setTimeout(()=> btns.forEach(b=> b.classList.remove('btn-pop')), 500);
      });
    }

    // reveal upsell cards if present (non-blocking simple reveal)
    const upsellCards = document.querySelectorAll('.upsell-card');
    upsellCards.forEach((c)=> c.classList.add('pop'));
  }catch(e){ /* non-blocking */ }

  // Animation toggle: read persisted pref and wire button
  try{
    const animBtn = document.getElementById('animToggleBtn');
    const applyAnimPref = (pref)=>{
      if(pref === 'off'){
        document.body.classList.add('animations-disabled');
        if(animBtn){ animBtn.innerText = 'Animations: Off'; animBtn.setAttribute('aria-pressed','true'); }
      } else {
        document.body.classList.remove('animations-disabled');
        if(animBtn){ animBtn.innerText = 'Animations: On'; animBtn.setAttribute('aria-pressed','false'); }
      }
    };
    const saved = localStorage.getItem('beans_animations') || 'on';
    applyAnimPref(saved);
    if(animBtn){
      animBtn.onclick = function(e){
        const cur = document.body.classList.contains('animations-disabled') ? 'off' : 'on';
        const next = cur === 'on' ? 'off' : 'on';
        localStorage.setItem('beans_animations', next);
        applyAnimPref(next);
        // show toast feedback (if present)
        try{
          const toastEl = document.getElementById('animToast');
          const toastBody = document.getElementById('animToastBody');
          if(toastBody) toastBody.innerText = next === 'on' ? 'Animations turned ON' : 'Animations turned OFF';
          if(toastEl && window.bootstrap && bootstrap.Toast){
            const t = new bootstrap.Toast(toastEl);
            t.show();
          }
        }catch(e){ /* ignore */ }
      };
    }
  }catch(e){ /* ignore */ }
});