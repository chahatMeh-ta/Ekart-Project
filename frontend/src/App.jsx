import { useEffect, useRef, useState } from "react";
import { Heart, Mic, Search, ShoppingBag, UserRound, X } from "lucide-react";
import { createPaymentOrder, getProducts, loginUser, saveDeliveryAddress, signupUser } from "./services/api";
import "./App.css";
import "./storefront.css";

const categories = [
  { label: "Home", value: "All" },
  { label: "Women", value: "Women" },
  { label: "Men", value: "Men" },
  { label: "Beauty", value: "Beauty" },
  { label: "Electronics", value: "Electronics" },
  { label: "Home Decor", value: "Home Decor" },
];

const addressFields = ["name", "phone", "street", "city", "state", "pincode"];

function getAddressForUser(user) {
  const savedAddress = user?.deliveryAddress || {};
  return {
    name: savedAddress.name || user?.name || "",
    phone: savedAddress.phone || user?.mobile || "",
    street: savedAddress.street || user?.address || "",
    city: savedAddress.city || "",
    state: savedAddress.state || "",
    pincode: savedAddress.pincode || "",
  };
}

function hasCompleteAddress(address) {
  return Boolean(address && addressFields.every(
    (field) => typeof address[field] === "string" && address[field].trim()
  ));
}

function readStoredValue(key, fallbackValue) {
  try {
    if (typeof window === "undefined") {
      return fallbackValue;
    }

    const storedValue = window.localStorage.getItem(key);
    return storedValue === null ? fallbackValue : JSON.parse(storedValue);
  } catch {
    return fallbackValue;
  }
}

function writeStoredValue(key, value) {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Ignore unavailable storage writes.
  }
}

function getDiscountedTotal(subtotal) {
  return subtotal >= 6000 ? (subtotal * 10) / 100 : 0;
}

function App() {
  const [showAuth, setShowAuth] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [recentSearches, setRecentSearches] = useState(["kurti", "shirt", "saree"]);
  const [cart, setCart] = useState([]);
  const [activePanel, setActivePanel] = useState("");
  const [wishlist, setWishlist] = useState(() => readStoredValue("shopWishlist", []));
  const [currentUser, setCurrentUser] = useState(() => readStoredValue("shopUser", null));
  const [isListening, setIsListening] = useState(false);
  const [isCheckout, setIsCheckout] = useState(false);
  const [address, setAddress] = useState(() => getAddressForUser(currentUser));
  const [isEditingAddress, setIsEditingAddress] = useState(() => !hasCompleteAddress(currentUser?.deliveryAddress));
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const [paymentDone, setPaymentDone] = useState(false);
  const [showRazorpay, setShowRazorpay] = useState(false);
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedSize, setSelectedSize] = useState("");
  const [sizeError, setSizeError] = useState("");
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [authError, setAuthError] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [searchError, setSearchError] = useState("");
  const productListRef = useRef(null);

  useEffect(() => {
    const loadProducts = async () => {
      try {
        setLoadingProducts(true);
        const apiCategory = selectedCategory === "Home Decor" ? "Home" : selectedCategory;
        const data = await getProducts(apiCategory, submittedSearch);
        setProducts(data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoadingProducts(false);
      }
    };

    loadProducts();
  }, [selectedCategory, submittedSearch]);

  const submitSearch = (value) => {
    const trimmed = value.trim();
    setSubmittedSearch(trimmed);
    if (!trimmed) return;

    setRecentSearches((prev) => {
      const updated = [trimmed.toLowerCase(), ...prev.filter((item) => item !== trimmed.toLowerCase())];
      return updated.slice(0, 6);
    });
  };

  const handleSearch = () => {
    submitSearch(searchTerm);
    productListRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleVoiceSearch = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSearchError("Voice search is not supported by this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => {
      setIsListening(false);
      setSearchError("Could not hear that. Please try again.");
    };
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (!transcript) {
        setSearchError("Could not hear that. Please try again.");
        return;
      }

      setSearchTerm(transcript);
      submitSearch(transcript);
      setSearchError("");
    };
    recognition.start();
  };

  const filteredProducts = products;

  const toggleWishlist = (product) => {
    setWishlist((current) => {
      const updated = current.some((item) => item.id === product.id)
        ? current.filter((item) => item.id !== product.id)
        : [...current, product];
      writeStoredValue("shopWishlist", updated);
      return updated;
    });
  };

  const openProductDetails = (product) => {
    setSelectedProduct(product);
    setSelectedSize(product.sizes?.length === 1 ? product.sizes[0] : "");
    setSizeError("");
  };

  const closeProductDetails = () => {
    setSelectedProduct(null);
    setSelectedSize("");
    setSizeError("");
  };

  const openCategory = (category) => {
    setSelectedCategory(category);
    setSearchTerm("");
    setSubmittedSearch("");
    setActivePanel("");
    requestAnimationFrame(() => productListRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const addToCart = (product, size) => {
    const selectedSize = size || (product.sizes?.length === 1 ? product.sizes[0] : "");

    setCart((prevCart) => {
      const existing = prevCart.find((item) => item.id === product.id && (item.size || "") === selectedSize);

      if (existing) {
        return prevCart.map((item) =>
          item.id === product.id && (item.size || "") === selectedSize
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...prevCart, { ...product, ...(selectedSize ? { size: selectedSize } : {}), quantity: 1 }];
    });
    closeProductDetails();
  };

  const updateQuantity = (id, size, change) => {
    setCart((prevCart) =>
      prevCart
        .map((item) =>
          item.id === id && item.size === size
            ? { ...item, quantity: Math.max(0, item.quantity + change) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const updateCartItemSize = (id, currentSize, nextSize) => {
    setCart((prevCart) => {
      const currentIndex = prevCart.findIndex(
        (item) => item.id === id && (item.size || "") === currentSize
      );
      if (currentIndex === -1) return prevCart;

      const currentItem = prevCart[currentIndex];
      const matchingIndex = prevCart.findIndex(
        (item, index) => index !== currentIndex && item.id === id && (item.size || "") === nextSize
      );
      if (matchingIndex === -1) {
        return prevCart.map((item, index) =>
          index === currentIndex ? { ...item, size: nextSize } : item
        );
      }

      return prevCart.flatMap((item, index) => {
        if (index === currentIndex) return [];
        return index === matchingIndex
          ? [{ ...item, quantity: item.quantity + currentItem.quantity }]
          : [item];
      });
    });
  };

  const subtotal = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const discount = getDiscountedTotal(subtotal);
  const finalTotal = subtotal - discount;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");

    try {
      const formData = new FormData(e.target);
      const payload = {
        email: formData.get("email"),
        password: formData.get("password"),
      };

      if (!isLogin) {
        payload.name = formData.get("name");
        payload.mobile = formData.get("mobile");
        payload.address = formData.get("address");
      }

      let authenticatedUser;
      if (isLogin) {
        const result = await loginUser(payload);
        writeStoredValue("shopUser", result.user);
        writeStoredValue("shopToken", result.token);
        setCurrentUser(result.user);
        authenticatedUser = result.user;
      } else {
        const result = await signupUser(payload);
        writeStoredValue("shopUser", result.user);
        writeStoredValue("shopToken", result.token);
        setCurrentUser(result.user);
        authenticatedUser = result.user;
      }

      setAddress(getAddressForUser(authenticatedUser));
      setIsEditingAddress(!hasCompleteAddress(authenticatedUser.deliveryAddress));
      setShowAuth(false);
      setActivePanel("account");
    } catch (error) {
      setAuthError(error.message);
    }
  };

  const handleCheckout = () => {
    setCheckoutError("");
    setIsCheckout(true);
    setActivePanel("cart");
  };

  const handleSaveAddress = async () => {
    if (!hasCompleteAddress(address)) {
      setCheckoutError("Please complete your delivery details first.");
      return;
    }

    setCheckoutError("");
    if (!currentUser) {
      setIsEditingAddress(false);
      return;
    }

    const token = readStoredValue("shopToken", "");
    if (typeof token !== "string" || !token) {
      setCheckoutError("Your sign-in session has expired. Please sign in again to save your address.");
      return;
    }

    setIsSavingAddress(true);
    try {
      const deliveryAddress = await saveDeliveryAddress(address, token);
      const updatedUser = { ...currentUser, deliveryAddress };
      writeStoredValue("shopUser", updatedUser);
      setCurrentUser(updatedUser);
      setAddress(getAddressForUser(updatedUser));
      setIsEditingAddress(false);
    } catch (error) {
      setCheckoutError(error.message);
    } finally {
      setIsSavingAddress(false);
    }
  };

  const cancelAddressEdit = () => {
    setAddress(getAddressForUser(currentUser));
    setCheckoutError("");
    setIsEditingAddress(false);
  };

  const handleBuyNow = (product, size) => {
    const selectedSize = size || (product.sizes?.length === 1 ? product.sizes[0] : "");

    setCart([{ ...product, ...(selectedSize ? { size: selectedSize } : {}), quantity: 1 }]);
    setIsCheckout(true);
    setActivePanel("cart");
    closeProductDetails();
  };

  const handleSelectedProductAction = (action) => {
    if (selectedProduct.sizes?.length && !selectedSize) {
      setSizeError("Please select a size first.");
      return;
    }

    if (action === "buy") {
      handleBuyNow(selectedProduct, selectedSize);
      return;
    }

    addToCart(selectedProduct, selectedSize);
  };

  const handlePayment = async () => {
    if (cart.length === 0) {
      setCheckoutError("Your cart is empty. Add a product before checkout.");
      return;
    }

    if (cart.some((item) => item.sizes?.length && !item.size)) {
      setCheckoutError("Please select a size for each clothing item before payment.");
      return;
    }

    if (isEditingAddress) {
      setCheckoutError("Please save your delivery address before payment.");
      return;
    }

    if (Object.values(address).some((value) => !value.trim())) {
      setCheckoutError("Please complete your delivery details first.");
      return;
    }

    try {
      setCheckoutError("");
      await createPaymentOrder(finalTotal.toFixed(0));
      setShowRazorpay(true);
    } catch (error) {
      setCheckoutError(error.message);
    }
  };

  const confirmPayment = () => {
    setShowRazorpay(false);
    setPaymentDone(true);
    setCart([]);
    setIsCheckout(false);
  };

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  const renderCartSizeSelector = (item) => item.sizes?.length > 0 && (
    <label className="cart-size-selector">
      <span>Size</span>
      <select
        aria-label={`Size for ${item.name}`}
        value={item.size || ""}
        onChange={(event) => updateCartItemSize(item.id, item.size || "", event.target.value)}
      >
        <option value="">Choose size</option>
        {item.sizes.map((size) => <option key={size} value={size}>{size}</option>)}
      </select>
    </label>
  );

  const renderDeliveryAddress = () => (
    <section className="delivery-address-section">
      <h3>Delivery address</h3>
      {isEditingAddress ? (
        <>
          <div className="address-form">
            <input type="text" placeholder="Full name" value={address.name} onChange={(event) => setAddress({ ...address, name: event.target.value })} />
            <input type="tel" placeholder="Phone number" value={address.phone} onChange={(event) => setAddress({ ...address, phone: event.target.value })} />
            <input type="text" placeholder="Street address" value={address.street} onChange={(event) => setAddress({ ...address, street: event.target.value })} />
            <div className="two-col">
              <input type="text" placeholder="City" value={address.city} onChange={(event) => setAddress({ ...address, city: event.target.value })} />
              <input type="text" placeholder="State" value={address.state} onChange={(event) => setAddress({ ...address, state: event.target.value })} />
            </div>
            <input type="text" inputMode="numeric" placeholder="Pincode" value={address.pincode} onChange={(event) => setAddress({ ...address, pincode: event.target.value })} />
          </div>
          <div className="address-actions">
            <button className="checkout-btn" onClick={handleSaveAddress} disabled={isSavingAddress}>
              {isSavingAddress ? "Saving address..." : currentUser ? "Save address" : "Use this address"}
            </button>
            {hasCompleteAddress(currentUser?.deliveryAddress) && (
              <button className="secondary-action" onClick={cancelAddressEdit} disabled={isSavingAddress}>Cancel</button>
            )}
          </div>
        </>
      ) : (
        <div className="saved-address">
          <div>
            <strong>{address.name}</strong>
            <span>{address.phone}</span>
            <p>{[address.street, address.city, address.state, address.pincode].filter(Boolean).join(", ")}</p>
          </div>
          <button
            className="secondary-action"
            onClick={() => {
              setCheckoutError("");
              setIsEditingAddress(true);
            }}
          >
            Change address
          </button>
        </div>
      )}
    </section>
  );

  const productCard = (product) => (
    <article key={product.id} className="product-card">
      <button
        className={`wishlist-toggle ${wishlist.some((item) => item.id === product.id) ? "selected" : ""}`}
        onClick={() => toggleWishlist(product)}
        aria-label={`Add ${product.name} to wishlist`}
        title="Add to wishlist"
      >
        <Heart size={18} />
      </button>
      <button
        type="button"
        className="product-image-button"
        onClick={() => openProductDetails(product)}
        aria-label={`View details for ${product.name}`}
      >
        <img src={product.image} alt="" />
      </button>
      <span className="product-category">{product.category === "Home" ? "Home Decor" : product.category}</span>
      <h3>{product.name}</h3>
      <div className="price-row">
        <span className="new-price">₹{product.price}</span>
        {product.oldPrice && <span className="old-price">₹{product.oldPrice}</span>}
        {product.discount > 0 && <span className="discount-badge">{product.discount}% OFF</span>}
      </div>
      <button className="details-btn" onClick={() => openProductDetails(product)}>View details</button>
      <div className="product-actions">
        <button className="add-btn" onClick={() => addToCart(product)}>Add to Cart</button>
        <button className="buy-btn" onClick={() => handleBuyNow(product)}>Buy Now</button>
      </div>
    </article>
  );

  return (
    <div className="app-shell">
      <div className="topbar">
        <span>🚚 Free Shipping on Orders Over ₹499</span>
        <span>↩️ 30-Day Easy Returns</span>
        <span>🔒 Secure Payments</span>
      </div>

      <header className="header">
        <button className="logo-box" onClick={() => openCategory("All")} aria-label="Go to home">
          <img className="brand-logo-image" src="/desire-logo.png" alt="" />
          <span>DESIRE</span>
        </button>

        <form className="search-box" onSubmit={(event) => { event.preventDefault(); handleSearch(); }}>
          <input
            type="text"
            value={searchTerm}
            onChange={(event) => { setSearchTerm(event.target.value); setSearchError(""); }}
            placeholder="Search kurtas, skincare, home..."
            aria-label="Search products"
          />
          <button className={`icon-button mic-btn ${isListening ? "listening" : ""}`} type="button" onClick={handleVoiceSearch} aria-label="Voice search" title="Voice search">
            <Mic size={19} />
          </button>
          <button className="icon-button search-btn" type="submit" aria-label="Search" title="Search">
            <Search size={20} />
          </button>
        </form>

        <div className="header-actions">
          <button className="header-action" onClick={() => currentUser ? setActivePanel("account") : setShowAuth(true)} title={currentUser ? `${currentUser.name} account` : "Account"} aria-label={currentUser ? `${currentUser.name} account` : "Account"}>
            {currentUser?.name ? <span className="account-initial">{currentUser.name.trim().charAt(0).toUpperCase()}</span> : <UserRound size={21} />}
          </button>
          <button className="header-action" onClick={() => setActivePanel("wishlist")} title="Wishlist" aria-label="Wishlist">
            <Heart size={20} />
          </button>
          <button className="header-action cart-action" onClick={() => setActivePanel("cart")} title="Cart" aria-label={`Cart, ${cartCount} items`}>
            <ShoppingBag size={20} />
            <b>{cartCount}</b>
          </button>
        </div>
      </header>

      <nav className="category-tabs">
        {categories.map((category) => (
          <button
            key={category.value}
            className={selectedCategory === category.value ? "active" : ""}
            onClick={() => openCategory(category.value)}
          >
            {category.label}
          </button>
        ))}
      </nav>

      <main className="main-content">
        <section className="hero">
          <div className="hero-text">
            <span className="hero-eyebrow">MADE FOR WHAT YOU DESIRE</span>
            <h1>Wear what you <em>desire.</em></h1>
            <p>“Find the look you love. Feel like yourself in every moment.”</p>
            <button onClick={() => openCategory("Women")}>Explore new styles <span aria-hidden="true">→</span></button>
          </div>

          <img className="hero-visual" src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=85" alt="A neutral clothing collection on display" />
        </section>

        {searchError && <p className="search-message" role="status">{searchError}</p>}

        <section className="search-history">
          <h3>Recent</h3>
          <div className="chips">
            {recentSearches.map((item, idx) => (
              <button
                key={idx}
                className="chip"
                onClick={() => { setSearchTerm(item); submitSearch(item); productListRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
              >
                {item}
              </button>
            ))}
          </div>
        </section>

        <section className="products-section" ref={productListRef}>
          <div className="section-heading">
            <div>
              <span className="section-kicker">THE EDIT</span>
              <h2>{submittedSearch ? `Recommended for “${submittedSearch}”` : categories.find((category) => category.value === selectedCategory)?.label || "Home"}</h2>
            </div>
            <span className="result-count">{loadingProducts ? "Loading..." : `${filteredProducts.length} finds`}</span>
          </div>
          <div className="product-grid">
            {loadingProducts ? (
              <p className="empty-state">Finding your picks...</p>
            ) : filteredProducts.length === 0 ? (
              <p className="empty-state">No products found. Try another search or category.</p>
            ) : (
              filteredProducts.map(productCard)
            )}
          </div>
        </section>

        <section className="promo-row">
          <div className="promo-card cream">
            <h3>Fresh Styles Just In</h3>
            <button>Shop Now</button>
          </div>
          <div className="promo-card peach">
            <h3>Make Your Space Better</h3>
            <button>Shop Now</button>
          </div>
        </section>

        <section className="cart-box">
          <h3>Your Cart</h3>

          {cart.length === 0 ? (
            <p className="empty-cart">Your cart is empty.</p>
          ) : (
            <>
              {cart.map((item) => (
                <div key={`${item.id}-${item.size || ""}`} className="cart-item">
                  <div className="cart-item-info">
                    <span>{item.name}</span>
                    {renderCartSizeSelector(item)}
                    <strong>₹{item.price}</strong>
                  </div>

                  <div className="qty-box">
                    <button onClick={() => updateQuantity(item.id, item.size, -1)}>-</button>
                    <span>{item.quantity}</span>
                    <button onClick={() => updateQuantity(item.id, item.size, 1)}>+</button>
                  </div>
                </div>
              ))}

              <div className="summary">
                <div className="summary-row">
                  <span>Subtotal</span>
                  <strong>₹{subtotal}</strong>
                </div>

                <div className="summary-row">
                  <span>{discount > 0 ? "Bag discount (10%)" : "Bag discount"}</span>
                  <strong>-₹{discount.toFixed(0)}</strong>
                </div>

                <div className="summary-row total">
                  <span>Total</span>
                  <strong>₹{finalTotal.toFixed(0)}</strong>
                </div>

                <button className="checkout-btn" onClick={handleCheckout}>
                  Proceed to Checkout
                </button>
              </div>
            </>
          )}
        </section>

        {isCheckout && (
          <section className="checkout-box">
            {renderDeliveryAddress()}
            {checkoutError && <p className="checkout-error" role="alert">{checkoutError}</p>}

            {!isEditingAddress && <div className="payment-box">
              <h4>Payment</h4>
              <div className="summary-row">
                <span>Bill Amount</span>
                <strong>₹{finalTotal.toFixed(0)}</strong>
              </div>

              <button className="pay-btn" onClick={handlePayment}>
                Pay Now
              </button>
            </div>}

            {paymentDone && (
              <div className="success-box">
                <h4>Payment Successful</h4>
                <p>
                  Your order has been placed successfully. Email confirmation will
                  be sent to your registered email.
                </p>
              </div>
            )}
          </section>
        )}

        {showRazorpay && (
          <div className="razorpay-modal">
            <div className="razorpay-card">
              <h3>Razorpay Checkout</h3>
              <div className="payment-method-info">
                <span>Order Amount</span>
                <strong>₹{finalTotal.toFixed(0)}</strong>
              </div>

              <div className="payment-method-info">
                <span>Customer</span>
                <strong>{address.name || "Guest User"}</strong>
              </div>

              <div className="payment-method-info">
                <span>Delivery</span>
                <strong>{address.city || "Not provided"}</strong>
              </div>

              <button className="razorpay-btn" onClick={confirmPayment}>
                Confirm Payment
              </button>
            </div>
          </div>
        )}
      </main>

      {activePanel && (
        <div className="drawer-backdrop" onClick={() => setActivePanel("")}>
          <aside className="side-drawer" onClick={(event) => event.stopPropagation()}>
            <div className="drawer-heading">
              <div>
                <span className="section-kicker">DESIRE STORE</span>
                <h2>{activePanel === "cart" ? (isCheckout ? "Checkout" : "Your bag") : activePanel === "wishlist" ? "Wishlist" : "Your account"}</h2>
              </div>
              <button className="icon-button drawer-close" onClick={() => setActivePanel("")} aria-label="Close panel"><X size={20} /></button>
            </div>

            {activePanel === "account" && (
              currentUser ? (
                <div className="account-content">
                  <div className="account-avatar"><UserRound size={28} /></div>
                  <h3>{currentUser.name}</h3>
                  <p>{currentUser.email}</p>
                  {currentUser.mobile && <p>{currentUser.mobile}</p>}
                  <button className="secondary-action" onClick={() => {
                    if (typeof window !== "undefined") {
                      window.localStorage.removeItem("shopUser");
                      window.localStorage.removeItem("shopToken");
                    }
                    setCurrentUser(null);
                    setAddress(getAddressForUser(null));
                    setIsEditingAddress(true);
                    setIsCheckout(false);
                    setCheckoutError("");
                    setActivePanel("");
                  }}>Sign out</button>
                </div>
              ) : (
                <div className="account-content">
                  <p>Sign in to see your account details and orders.</p>
                  <button className="checkout-btn" onClick={() => { setActivePanel(""); setIsLogin(true); setShowAuth(true); }}>Sign in / Create account</button>
                </div>
              )
            )}

            {activePanel === "wishlist" && (
              wishlist.length === 0 ? <p className="drawer-empty">Your wishlist is waiting for its first favorite.</p> :
                <div className="wishlist-list">
                  {wishlist.map((product) => (
                    <div className="wishlist-item" key={product.id}>
                      <img src={product.image} alt={product.name} />
                      <div><strong>{product.name}</strong><span>₹{product.price}</span></div>
                      <button className="icon-button" onClick={() => toggleWishlist(product)} aria-label={`Remove ${product.name} from wishlist`}><X size={17} /></button>
                      <button className="mini-buy" onClick={() => handleBuyNow(product)}>Buy</button>
                    </div>
                  ))}
                </div>
            )}

            {activePanel === "cart" && (
              <>
                {!isCheckout && cart.length === 0 ? <p className="drawer-empty">Your bag is empty. Add a find you love.</p> : null}
                {!isCheckout && cart.map((item) => (
                  <div className="drawer-cart-item" key={`${item.id}-${item.size || ""}`}>
                    <img src={item.image} alt={item.name} />
                    <div className="drawer-cart-info">
                      <strong>{item.name}</strong>
                      <span>₹{item.price}</span>
                      {renderCartSizeSelector(item)}
                      <div className="qty-box">
                        <button onClick={() => updateQuantity(item.id, item.size, -1)} aria-label="Decrease quantity">−</button>
                        <span>{item.quantity}</span>
                        <button onClick={() => updateQuantity(item.id, item.size, 1)} aria-label="Increase quantity">+</button>
                      </div>
                    </div>
                  </div>
                ))}

                {cart.length > 0 && (
                  <div className="drawer-summary">
                    <div className="summary-row"><span>Subtotal</span><strong>₹{subtotal}</strong></div>
                    <div className="summary-row"><span>{discount > 0 ? "Bag discount (10%)" : "Bag discount"}</span><strong>-₹{discount.toFixed(0)}</strong></div>
                    <div className="summary-row total"><span>Total</span><strong>₹{finalTotal.toFixed(0)}</strong></div>
                    {!isCheckout && <button className="checkout-btn" onClick={handleCheckout}>Continue to delivery</button>}
                  </div>
                )}

                {isCheckout && cart.length > 0 && (
                  <div className="checkout-content">
                    <div className="checkout-items">
                      {cart.map((item) => (
                        <div className="checkout-item" key={`${item.id}-${item.size || ""}`}>
                          <div><strong>{item.name}</strong><span>₹{item.price}</span></div>
                          {renderCartSizeSelector(item)}
                        </div>
                      ))}
                    </div>
                    {renderDeliveryAddress()}
                    {checkoutError && <p className="checkout-error" role="alert">{checkoutError}</p>}
                    {!isEditingAddress && <div className="drawer-summary">
                      <div className="summary-row total"><span>Payable</span><strong>₹{finalTotal.toFixed(0)}</strong></div>
                      <button className="checkout-btn" onClick={handlePayment}>Continue to payment</button>
                    </div>}
                  </div>
                )}
                {paymentDone && <div className="success-box"><strong>Order placed</strong><p>Payment confirmation will appear here.</p></div>}
              </>
            )}
          </aside>
        </div>
      )}

      {selectedProduct && (
        <div className="product-detail-overlay" onClick={closeProductDetails}>
          <section
            className="product-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`product-detail-title-${selectedProduct.id}`}
            onClick={(event) => event.stopPropagation()}
          >
            <button className="icon-button product-detail-close" onClick={closeProductDetails} aria-label="Close product details">
              <X size={20} />
            </button>
            <img className="product-detail-image" src={selectedProduct.image} alt={selectedProduct.name} />
            <div className="product-detail-content">
              <span className="product-detail-type">{selectedProduct.type || selectedProduct.category}</span>
              <h2 id={`product-detail-title-${selectedProduct.id}`}>{selectedProduct.name}</h2>
              <p className="product-detail-description">{selectedProduct.description || "Product details are not available yet."}</p>
              <div className="product-detail-price">
                <strong>₹{selectedProduct.price}</strong>
                {selectedProduct.oldPrice && <del>₹{selectedProduct.oldPrice}</del>}
                {selectedProduct.discount > 0 && <span className="discount-badge">{selectedProduct.discount}% OFF</span>}
              </div>
              <dl className="product-detail-specs">
                <div><dt>Color</dt><dd>{selectedProduct.color || "Not specified"}</dd></div>
                <div><dt>Fabric</dt><dd>{selectedProduct.fabric || "Not specified"}</dd></div>
                <div><dt>Style</dt><dd>{selectedProduct.style || "Not specified"}</dd></div>
                <div><dt>Design / work</dt><dd>{selectedProduct.pattern || "Not specified"}</dd></div>
                <div><dt>Occasion</dt><dd>{selectedProduct.occasion || "Not specified"}</dd></div>
              </dl>
              {selectedProduct.sizes?.length > 0 && (
                <div className="product-size-selector">
                  <div className="product-size-heading">
                    <h3>Select size</h3>
                    <span>{selectedSize ? `${selectedSize} selected` : "Required"}</span>
                  </div>
                  <div className="product-size-options" aria-label="Available sizes">
                    {selectedProduct.sizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        className={`size-option ${selectedSize === size ? "selected" : ""}`}
                        aria-pressed={selectedSize === size}
                        onClick={() => { setSelectedSize(size); setSizeError(""); }}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                  {sizeError && <p className="size-error" role="alert">{sizeError}</p>}
                </div>
              )}
              {selectedProduct.features?.length > 0 && (
                <div className="product-detail-features">
                  <h3>Features</h3>
                  <ul>{selectedProduct.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
                </div>
              )}
              <div className="product-detail-actions">
                <button className="add-btn" onClick={() => handleSelectedProductAction("cart")}>Add to Cart</button>
                <button className="buy-btn" onClick={() => handleSelectedProductAction("buy")}>Buy Now</button>
              </div>
            </div>
          </section>
        </div>
      )}

      {showAuth && (
        <div className="auth-overlay" onClick={() => setShowAuth(false)}>
          <div
            className="auth-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ position: "relative" }}
          >
            <button className="icon-button close-btn" onClick={() => setShowAuth(false)} aria-label="Close sign in">
              <X size={20} />
            </button>

            <div className="auth-tabs">
              <button
                className={`tab-btn ${isLogin ? "active" : ""}`}
                onClick={() => setIsLogin(true)}
              >
                Login
              </button>
              <button
                className={`tab-btn ${!isLogin ? "active" : ""}`}
                onClick={() => setIsLogin(false)}
              >
                Create Account
              </button>
            </div>

            <form className="auth-form" onSubmit={handleSubmit}>
              {!isLogin && (
                <input type="text" name="name" placeholder="Full Name" required />
              )}
              <input type="email" name="email" placeholder="Email" required />
              <input type="password" name="password" placeholder="Password" required />
              {!isLogin && (
                <>
                  <input type="tel" name="mobile" placeholder="Mobile Number" required />
                  <input type="text" name="address" placeholder="Address" required />
                </>
              )}

              {authError && <p className="auth-error">{authError}</p>}

              <button type="submit">{isLogin ? "Sign in" : "Create account"}</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;