import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Heart, Mic, Search, ShoppingBag, UserRound, X } from "lucide-react";
import {
  getCurrentUser,
  getOrderHistory,
  getProducts,
  loginUser,
  loginWithGoogle,
  createPaymentOrder,
  requestPasswordReset,
  resendAuthCode,
  resetPassword,
  saveDeliveryAddress,
  signupUser,
  updateProfile,
  verifyEmail,
  verifyLogin,
  verifyPayment,
} from "./services/api";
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
let razorpayLoadPromise;

function loadRazorpay() {
  if (window.Razorpay) {
    return Promise.resolve();
  }
  if (razorpayLoadPromise) {
    return razorpayLoadPromise;
  }

  razorpayLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.razorpayCheckout = "true";
    script.addEventListener("load", () => {
      if (window.Razorpay) {
        resolve();
      } else {
        razorpayLoadPromise = undefined;
        reject(new Error("Razorpay checkout could not be loaded. Please try again."));
      }
    }, { once: true });
    script.addEventListener("error", () => {
      razorpayLoadPromise = undefined;
      script.remove();
      reject(new Error("Razorpay checkout could not be loaded. Check your internet connection."));
    }, { once: true });
    document.body.appendChild(script);
  });
  return razorpayLoadPromise;
}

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

    for (const storage of [window.sessionStorage, window.localStorage]) {
      const storedValue = storage.getItem(key);
      if (storedValue !== null) {
        return JSON.parse(storedValue);
      }
    }
    return fallbackValue;
  } catch {
    return fallbackValue;
  }
}

function getWishlistStorageKey(user) {
  return user?.id ? `shopWishlist:${user.id}` : "shopWishlist";
}

function readWishlistForUser(user) {
  return readStoredValue(getWishlistStorageKey(user), []);
}

function restoreWishlistForUser(user) {
  if (!user?.id) {
    return readWishlistForUser(user);
  }

  const accountWishlist = readStoredValue(getWishlistStorageKey(user), null);
  if (accountWishlist !== null) {
    return Array.isArray(accountWishlist) ? accountWishlist : [];
  }

  const legacyWishlist = readStoredValue("shopWishlist", []);
  const wishlist = Array.isArray(legacyWishlist) ? legacyWishlist : [];
  writeStoredValue(getWishlistStorageKey(user), wishlist);
  clearGuestWishlist();
  return wishlist;
}

function clearGuestWishlist() {
  if (typeof window === "undefined") return;
  for (const storage of [window.localStorage, window.sessionStorage]) {
    storage.removeItem("shopWishlist");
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

function writeAuthSession(user, token, rememberMe) {
  if (typeof window === "undefined") return;
  for (const storage of [window.localStorage, window.sessionStorage]) {
    storage.removeItem("shopUser");
    storage.removeItem("shopToken");
  }
  const storage = rememberMe ? window.localStorage : window.sessionStorage;
  storage.setItem("shopUser", JSON.stringify(user));
  storage.setItem("shopToken", JSON.stringify(token));
}

function isRememberedSession() {
  return typeof window !== "undefined" && window.localStorage.getItem("shopToken") !== null;
}

function clearAuthSession() {
  if (typeof window === "undefined") return;
  for (const storage of [window.localStorage, window.sessionStorage]) {
    storage.removeItem("shopUser");
    storage.removeItem("shopToken");
  }
}

function getDiscountedTotal(subtotal) {
  return subtotal >= 6000 ? (subtotal * 10) / 100 : 0;
}

function App() {
  const [showAuth, setShowAuth] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [authView, setAuthView] = useState("form");
  const [pendingAuthEmail, setPendingAuthEmail] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [authNotice, setAuthNotice] = useState("");
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [recentSearches, setRecentSearches] = useState(["kurti", "shirt", "saree"]);
  const [cart, setCart] = useState([]);
  const [buyNowItem, setBuyNowItem] = useState(null);
  const [activePanel, setActivePanel] = useState("");
  const [accountView, setAccountView] = useState("profile");
  const [orderHistory, setOrderHistory] = useState([]);
  const [isLoadingOrderHistory, setIsLoadingOrderHistory] = useState(false);
  const [orderHistoryError, setOrderHistoryError] = useState("");
  const [currentUser, setCurrentUser] = useState(() => {
    const token = readStoredValue("shopToken", "");
    return token ? readStoredValue("shopUser", null) : null;
  });
  const [wishlist, setWishlist] = useState(() => restoreWishlistForUser(currentUser));
  const [isListening, setIsListening] = useState(false);
  const [isCheckout, setIsCheckout] = useState(false);
  const [address, setAddress] = useState(() => getAddressForUser(currentUser));
  const [isEditingAddress, setIsEditingAddress] = useState(() => !hasCompleteAddress(currentUser?.deliveryAddress));
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const [paymentDone, setPaymentDone] = useState(false);
  const [showRazorpay, setShowRazorpay] = useState(false);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [orderEmailStatus, setOrderEmailStatus] = useState("");
  const [products, setProducts] = useState([]);
  const [searchedProducts, setSearchedProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedSize, setSelectedSize] = useState("");
  const [sizeError, setSizeError] = useState("");
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [authError, setAuthError] = useState("");
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [searchError, setSearchError] = useState("");
  const productListRef = useRef(null);
  const googleButtonRef = useRef(null);
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

  useEffect(() => {
    if (!currentUser) return undefined;

    const token = readStoredValue("shopToken", "");
    if (typeof token !== "string" || !token) {
      return undefined;
    }

    let cancelled = false;
    getCurrentUser(token).then(({ user }) => {
      if (cancelled) return;
      writeAuthSession(user, token, isRememberedSession());
      setAddress(getAddressForUser(user));
      setIsEditingAddress(!hasCompleteAddress(user.deliveryAddress));
    }).catch((error) => {
      if (cancelled) return;
      if (error.status === 401) {
        clearAuthSession();
        setCurrentUser(null);
        setWishlist([]);
        clearGuestWishlist();
        setAddress(getAddressForUser(null));
        setIsEditingAddress(true);
      } else {
        console.error("Could not validate the current sign-in session:", error);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  useEffect(() => {
    if (!showAuth || authView !== "form" || !googleClientId || !googleButtonRef.current) return undefined;

    let cancelled = false;
    const renderGoogleButton = () => {
      if (cancelled || !window.google?.accounts?.id || !googleButtonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          setAuthError("");
          setAuthNotice("");
          setIsAuthBusy(true);
          try {
            const result = await loginWithGoogle({ credential, rememberMe });
            setPendingAuthEmail(result.email);
            setAuthView("verify-login");
            setAuthNotice(result.message);
          } catch (error) {
            setAuthError(error.message);
          } finally {
            setIsAuthBusy(false);
          }
        },
      });
      googleButtonRef.current.replaceChildren();
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "rectangular",
        width: Math.min(360, googleButtonRef.current.clientWidth || 360),
      });
    };

    const existingScript = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (window.google?.accounts?.id) {
      renderGoogleButton();
    } else if (existingScript) {
      existingScript.addEventListener("load", renderGoogleButton, { once: true });
    } else {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = renderGoogleButton;
      script.onerror = () => {
        if (!cancelled) setAuthError("Google sign-in could not load. Please try again later.");
      };
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
    };
  }, [showAuth, authView, googleClientId, rememberMe]);

  useEffect(() => {
    let cancelled = false;

    const loadProducts = async () => {
      try {
        setLoadingProducts(true);
        const data = await getProducts(selectedCategory, submittedSearch);
        if (cancelled) return;

        setProducts(data);
        if (submittedSearch && data.length > 0) {
          setSearchedProducts((previous) => {
            const newProductIds = new Set(data.map((product) => product.id));
            return [...data, ...previous.filter((product) => !newProductIds.has(product.id))];
          });
        }
      } catch (error) {
        if (!cancelled) console.error(error);
      } finally {
        if (!cancelled) setLoadingProducts(false);
      }
    };

    loadProducts();
    return () => {
      cancelled = true;
    };
  }, [selectedCategory, submittedSearch]);

  const submitSearch = (value) => {
    const trimmed = value.trim();
    setSubmittedSearch(trimmed);
    if (!trimmed) return;

    setSelectedCategory("All");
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

  const filteredProducts = submittedSearch
    ? products
    : [
      ...searchedProducts.filter((product) => selectedCategory === "All" || product.category === selectedCategory),
      ...products.filter((product) => !searchedProducts.some((searchedProduct) => searchedProduct.id === product.id)),
    ];

  const toggleWishlist = (product) => {
    setWishlist((current) => {
      const updated = current.some((item) => item.id === product.id)
        ? current.filter((item) => item.id !== product.id)
        : [...current, product];
      writeStoredValue(getWishlistStorageKey(currentUser), updated);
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

  const updateBuyNowItemSize = (id, currentSize, nextSize) => {
    setBuyNowItem((item) => (
      item?.id === id && (item.size || "") === currentSize
        ? { ...item, size: nextSize }
        : item
    ));
  };

  const checkoutItems = buyNowItem ? [buyNowItem] : cart;
  const subtotal = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const discount = getDiscountedTotal(subtotal);
  const finalTotal = subtotal - discount;
  const checkoutSubtotal = checkoutItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const checkoutDiscount = getDiscountedTotal(checkoutSubtotal);
  const checkoutTotal = checkoutSubtotal - checkoutDiscount;

  const finishSignIn = (result, shouldRemember = rememberMe) => {
    writeAuthSession(result.user, result.token, shouldRemember);
    setCurrentUser(result.user);
    setWishlist(restoreWishlistForUser(result.user));
    setAccountView("profile");
    setAddress(getAddressForUser(result.user));
    setIsEditingAddress(!hasCompleteAddress(result.user.deliveryAddress));
    setShowAuth(false);
    setAuthView("form");
    setAuthError("");
    setAuthNotice("");
    setProfileSuccess(result.emailConfirmationSent === true
      ? "Email verified; confirmation email sent."
      : result.emailConfirmationSent === false ? result.message : "");
    setActivePanel("account");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    setAuthNotice("");
    setIsAuthBusy(true);

    try {
      const formData = new FormData(e.target);
      const payload = {
        email: formData.get("email"),
        password: formData.get("password"),
        rememberMe,
      };

      if (!isLogin) {
        if (payload.password !== formData.get("confirmPassword")) {
          setAuthError("The passwords do not match.");
          return;
        }
        payload.name = formData.get("name");
        payload.mobile = formData.get("mobile");
        payload.address = formData.get("address");
      }

      if (isLogin) {
        const result = await loginUser(payload);
        setPendingAuthEmail(result.email);
        setAuthView("verify-login");
        setAuthNotice(result.message);
      } else {
        const result = await signupUser(payload);
        setPendingAuthEmail(result.email);
        setAuthView("verify-email");
        setAuthNotice(result.message);
      }
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleVerifyEmail = async (event) => {
    event.preventDefault();
    setAuthError("");
    setAuthNotice("");
    setIsAuthBusy(true);
    try {
      const formData = new FormData(event.target);
      const result = await verifyEmail({
        email: pendingAuthEmail,
        code: formData.get("code"),
        rememberMe,
      });
      finishSignIn(result);
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleVerifyLogin = async (event) => {
    event.preventDefault();
    setAuthError("");
    setAuthNotice("");
    setIsAuthBusy(true);
    try {
      const formData = new FormData(event.target);
      const result = await verifyLogin({
        email: pendingAuthEmail,
        code: formData.get("code"),
        rememberMe,
      });
      finishSignIn(result);
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleForgotPassword = async (event) => {
    event.preventDefault();
    setAuthError("");
    setAuthNotice("");
    setIsAuthBusy(true);
    try {
      const formData = new FormData(event.target);
      const email = String(formData.get("email") || "").trim();
      const result = await requestPasswordReset({ email });
      setPendingAuthEmail(email);
      setAuthView("reset-password");
      setAuthNotice(result.message);
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();
    setAuthError("");
    setAuthNotice("");
    setIsAuthBusy(true);
    try {
      const formData = new FormData(event.target);
      const password = String(formData.get("password") || "");
      if (password !== formData.get("confirmPassword")) {
        setAuthError("The passwords do not match.");
        return;
      }
      const result = await resetPassword({
        email: pendingAuthEmail,
        code: formData.get("code"),
        password,
      });
      setAuthView("form");
      setIsLogin(true);
      setAuthNotice(result.message);
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleResendAuthCode = async (purpose) => {
    setAuthError("");
    setAuthNotice("");
    setIsAuthBusy(true);
    try {
      const result = await resendAuthCode({ email: pendingAuthEmail, purpose });
      setAuthNotice(result.message);
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setProfileError("");
    setProfileSuccess("");
    const formData = new FormData(event.target);
    const newPassword = String(formData.get("newPassword") || "");
    if (newPassword && newPassword !== formData.get("confirmPassword")) {
      setProfileError("The new passwords do not match.");
      return;
    }

    const token = readStoredValue("shopToken", "");
    if (typeof token !== "string" || !token) {
      setProfileError("Your sign-in session has expired. Please sign in again.");
      return;
    }

    setIsSavingProfile(true);
    try {
      const result = await updateProfile({
        name: formData.get("name"),
        mobile: formData.get("mobile"),
        currentPassword: formData.get("currentPassword"),
        newPassword,
        rememberMe: isRememberedSession(),
      }, token);
      writeAuthSession(result.user, result.token || token, isRememberedSession());
      setCurrentUser(result.user);
      setAddress(getAddressForUser(result.user));
      setIsEditingProfile(false);
      setProfileSuccess("Your profile has been updated.");
    } catch (error) {
      setProfileError(error.message);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleCheckout = () => {
    setBuyNowItem(null);
    setCheckoutError("");
    setPaymentDone(false);
    setOrderEmailStatus("");
    setIsCheckout(true);
    setActivePanel("cart");
  };

  const closePanel = () => {
    setActivePanel("");
    setPaymentDone(false);
    setOrderEmailStatus("");
  };

  const openOrderHistory = async () => {
    setAccountView("history");
    setOrderHistory([]);
    setOrderHistoryError("");
    const token = readStoredValue("shopToken", "");
    if (typeof token !== "string" || !token) {
      setOrderHistoryError("Your sign-in session has expired. Please sign in again.");
      return;
    }

    setIsLoadingOrderHistory(true);
    try {
      const orders = await getOrderHistory(token);
      if (readStoredValue("shopToken", "") === token) {
        setOrderHistory(orders);
      }
    } catch (error) {
      if (readStoredValue("shopToken", "") === token) {
        setOrderHistoryError(error.message);
      }
    } finally {
      if (readStoredValue("shopToken", "") === token) {
        setIsLoadingOrderHistory(false);
      }
    }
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
      writeAuthSession(updatedUser, token, isRememberedSession());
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

    setBuyNowItem({ ...product, ...(selectedSize ? { size: selectedSize } : {}), quantity: 1 });
    setIsCheckout(true);
    setPaymentDone(false);
    setOrderEmailStatus("");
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

  const handlePayment = () => {
    if (!currentUser) {
      setCheckoutError("Please sign in to place an order and receive its confirmation email.");
      setIsLogin(true);
      setShowAuth(true);
      return;
    }

    if (checkoutItems.length === 0) {
      setCheckoutError("Your cart is empty. Add a product before checkout.");
      return;
    }

    if (checkoutItems.some((item) => item.sizes?.length && !item.size)) {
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

    setCheckoutError("");
    setPaymentDone(false);
    setOrderEmailStatus("");
    setShowRazorpay(true);
  };

  const confirmPayment = async () => {
    const token = readStoredValue("shopToken", "");
    if (typeof token !== "string" || !token) {
      setCheckoutError("Your sign-in session has expired. Please sign in again.");
      return;
    }

    setCheckoutError("");
    setIsPlacingOrder(true);
    try {
      const { keyId, order } = await createPaymentOrder({
        items: checkoutItems.map(({ id, quantity, size }) => ({ id, quantity, size })),
        address,
      }, token);
      await loadRazorpay();
      setShowRazorpay(false);
      const checkout = new window.Razorpay({
        key: keyId,
        amount: order.amount,
        currency: order.currency,
        name: "DESIRE",
        description: "Order payment",
        order_id: order.id,
        prefill: {
          name: address.name,
          email: currentUser.email,
          contact: address.phone,
        },
        theme: { color: "#1d2d1f" },
        handler: async (paymentResponse) => {
          try {
            const result = await verifyPayment(paymentResponse, token);
            setOrderEmailStatus(result.emailSent
              ? `Payment successful. Confirmation email sent to ${result.email}.`
              : result.message);
            setPaymentDone(true);
            if (!buyNowItem) {
              setCart([]);
            }
            setBuyNowItem(null);
            setIsCheckout(false);
            setCheckoutError("");
          } catch (error) {
            setCheckoutError(error.message);
          } finally {
            setIsPlacingOrder(false);
          }
        },
        modal: {
          ondismiss: () => {
            setIsPlacingOrder(false);
            setCheckoutError("Payment window closed. You can try again when ready.");
          },
        },
      });
      checkout.on("payment.failed", (paymentResponse) => {
        setIsPlacingOrder(false);
        setCheckoutError(
          paymentResponse.error?.description || "Payment failed. Please try again."
        );
      });
      checkout.open();
    } catch (error) {
      setCheckoutError(error.message);
      setIsPlacingOrder(false);
    }
  };

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  const renderCartSizeSelector = (item, onSizeChange = updateCartItemSize) => item.sizes?.length > 0 && (
    <label className="cart-size-selector">
      <span>Size</span>
      <select
        aria-label={`Size for ${item.name}`}
        value={item.size || ""}
        onChange={(event) => onSizeChange(item.id, item.size || "", event.target.value)}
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

  const productSpecifications = selectedProduct ? [
    ["Color", selectedProduct.color],
    ["Fabric", selectedProduct.fabric],
    ["Style", selectedProduct.style],
    ["Design / work", selectedProduct.pattern],
    ["Occasion", selectedProduct.occasion],
  ].filter(([, value]) => value) : [];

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
            onChange={(event) => {
              const value = event.target.value;
              setSearchTerm(value);
              setSearchError("");
              if (!value.trim()) setSubmittedSearch("");
            }}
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
          <button className="header-action" onClick={() => {
            if (currentUser) {
              setAccountView("profile");
              setActivePanel("account");
            } else {
              setShowAuth(true);
            }
          }} title={currentUser ? `${currentUser.name} account` : "Account"} aria-label={currentUser ? `${currentUser.name} account` : "Account"}>
            {currentUser?.name ? <span className="account-initial">{currentUser.name.trim().charAt(0).toUpperCase()}</span> : <UserRound size={21} />}
          </button>
          <button className="header-action" onClick={() => setActivePanel("wishlist")} title="Wishlist" aria-label="Wishlist">
            <Heart size={20} />
          </button>
          <button className="header-action cart-action" onClick={() => {
            setBuyNowItem(null);
            setIsCheckout(false);
            setPaymentDone(false);
            setOrderEmailStatus("");
            setActivePanel("cart");
          }} title="Cart" aria-label={`Cart, ${cartCount} items`}>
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
              <h4>Secure payment</h4>
              <div className="summary-row">
                <span>Bill Amount</span>
                <strong>₹{checkoutTotal.toFixed(0)}</strong>
              </div>

              <button className="pay-btn" onClick={handlePayment} disabled={isPlacingOrder}>
                Continue to payment
              </button>
            </div>}

            {paymentDone && (
              <div className="success-box">
                <h4>Order confirmed</h4>
                <p>{orderEmailStatus}</p>
              </div>
            )}
          </section>
        )}

        {showRazorpay && (
          <div className="razorpay-modal">
            <div className="razorpay-card">
              <h3>Confirm your order</h3>
              <div className="payment-method-info">
                <span>Order Amount</span>
                <strong>₹{checkoutTotal.toFixed(0)}</strong>
              </div>

              <div className="payment-method-info">
                <span>Customer</span>
                <strong>{address.name || "Guest User"}</strong>
              </div>

              <div className="payment-method-info">
                <span>Delivery</span>
                <strong>{address.city || "Not provided"}</strong>
              </div>

              <p>You’ll pay securely with Razorpay. Your order confirmation will be sent to your DESIRE account email: {currentUser?.email}.</p>
              {checkoutError && <p className="checkout-error" role="alert">{checkoutError}</p>}
              <button className="razorpay-btn" onClick={confirmPayment} disabled={isPlacingOrder}>
                {isPlacingOrder ? "Opening secure checkout..." : `Pay ₹${checkoutTotal.toFixed(0)} with Razorpay`}
              </button>
              <button
                className="secondary-action"
                onClick={() => { setShowRazorpay(false); setCheckoutError(""); }}
                disabled={isPlacingOrder}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </main>

      {activePanel && (
        <div className="drawer-backdrop" onClick={closePanel}>
          <aside className="side-drawer" onClick={(event) => event.stopPropagation()}>
            <div className="drawer-heading">
              <div>
                <span className="section-kicker">DESIRE STORE</span>
                <h2>{activePanel === "cart" ? (isCheckout ? "Checkout" : "Your bag") : activePanel === "wishlist" ? "Wishlist" : "Your account"}</h2>
              </div>
              <button className="icon-button drawer-close" onClick={closePanel} aria-label="Close panel"><X size={20} /></button>
            </div>

            {activePanel === "account" && (
              currentUser ? (
                <div className="account-content">
                  {accountView === "history" ? (
                    <section className="order-history">
                      <button className="secondary-action order-history-back" onClick={() => setAccountView("profile")}>Back to account</button>
                      <h3>Order history</h3>
                      {isLoadingOrderHistory && <p>Loading your orders...</p>}
                      {orderHistoryError && <p className="checkout-error" role="alert">{orderHistoryError}</p>}
                      {!isLoadingOrderHistory && !orderHistoryError && orderHistory.length === 0 && (
                        <p>You haven't placed any orders yet.</p>
                      )}
                      {orderHistory.map((order) => (
                        <article className="order-history-card" key={order.orderId}>
                          <div className="order-history-heading">
                            <div>
                              <strong>Order {order.orderId}</strong>
                              <span>{new Date(`${order.createdAt.replace(" ", "T")}Z`).toLocaleString()}</span>
                            </div>
                            <span className="order-status">{order.status}</span>
                          </div>
                          <div className="order-history-items">
                            {order.items.map((item, index) => {
                              const details = [
                                item.category,
                                item.type,
                                item.size && `Size: ${item.size}`,
                                item.color,
                                item.fabric,
                                item.style,
                                item.pattern,
                                item.occasion,
                              ].filter(Boolean);
                              return (
                                <div className="order-history-item" key={`${item.id}-${index}`}>
                                  <img src={item.image} alt={item.name} />
                                  <div className="order-history-product">
                                    <strong>{item.name}</strong>
                                    <span>{details.join(" · ")}</span>
                                    {item.description && <p>{item.description}</p>}
                                    {item.features?.length > 0 && <small>{item.features.join(" · ")}</small>}
                                    <span>₹{item.price} × {item.quantity}</span>
                                    {item.oldPrice && <small>Was ₹{item.oldPrice}{item.discount ? ` · ${item.discount}% off` : ""}</small>}
                                  </div>
                                  <strong>₹{item.price * item.quantity}</strong>
                                </div>
                              );
                            })}
                          </div>
                          <div className="order-history-total">
                            <span>Subtotal ₹{order.subtotal}</span>
                            {order.discount > 0 && <span>Discount −₹{order.discount}</span>}
                            <strong>Total ₹{order.total}</strong>
                          </div>
                          <p className="order-history-address">
                            Delivery address: {[
                              order.address.name,
                              order.address.street,
                              order.address.city,
                              order.address.state,
                              order.address.pincode,
                            ].filter(Boolean).join(", ")}
                          </p>
                        </article>
                      ))}
                    </section>
                  ) : (
                    <>
                      <div className="account-avatar"><UserRound size={28} /></div>
                      <h3>{currentUser.name}</h3>
                      <p>{currentUser.email}</p>
                      {currentUser.mobile && <p>{currentUser.mobile}</p>}
                      {profileSuccess && <p className="auth-notice" role="status">{profileSuccess}</p>}
                      {!isEditingProfile ? (
                        <>
                          <button className="checkout-btn" onClick={() => { setProfileError(""); setProfileSuccess(""); setIsEditingProfile(true); }}>
                            Edit profile
                          </button>
                          <button className="secondary-action order-history-button" onClick={openOrderHistory}>
                            Order history
                          </button>
                          <button className="secondary-action" onClick={() => {
                            clearAuthSession();
                            setCurrentUser(null);
                            setWishlist([]);
                            clearGuestWishlist();
                            setAccountView("profile");
                            setOrderHistory([]);
                            setOrderHistoryError("");
                            setAddress(getAddressForUser(null));
                            setIsEditingAddress(true);
                            setIsEditingProfile(false);
                            setIsCheckout(false);
                            setCheckoutError("");
                            setActivePanel("");
                          }}>Sign out</button>
                        </>
                      ) : (
                        <form className="auth-form profile-form" onSubmit={handleProfileSubmit}>
                          <input name="name" type="text" defaultValue={currentUser.name} minLength="2" maxLength="100" placeholder="Full name" required />
                          <input name="mobile" type="tel" defaultValue={currentUser.mobile || ""} pattern="\+?[0-9\s()-]{7,20}" placeholder="Mobile number" required />
                          {currentUser.hasPassword && <input name="currentPassword" type="password" placeholder="Current password (to change password)" />}
                          <input name="newPassword" type="password" minLength="8" maxLength="72" pattern="(?=.*[A-Za-z])(?=.*\d).{8,}" placeholder="New password (optional)" />
                          <input name="confirmPassword" type="password" minLength="8" maxLength="72" placeholder="Confirm new password" />
                          {profileError && <p className="auth-error" role="alert">{profileError}</p>}
                          <button type="submit" disabled={isSavingProfile}>{isSavingProfile ? "Saving..." : "Save profile"}</button>
                          <button type="button" className="secondary-action" onClick={() => { setIsEditingProfile(false); setProfileError(""); }}>Cancel</button>
                        </form>
                      )}
                    </>
                  )}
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

                {cart.length > 0 && !buyNowItem && (
                  <div className="drawer-summary">
                    <div className="summary-row"><span>Subtotal</span><strong>₹{subtotal}</strong></div>
                    <div className="summary-row"><span>{discount > 0 ? "Bag discount (10%)" : "Bag discount"}</span><strong>-₹{discount.toFixed(0)}</strong></div>
                    <div className="summary-row total"><span>Total</span><strong>₹{finalTotal.toFixed(0)}</strong></div>
                    {!isCheckout && <button className="checkout-btn" onClick={handleCheckout}>Continue to delivery</button>}
                  </div>
                )}

                {isCheckout && checkoutItems.length > 0 && (
                  <div className="checkout-content">
                    <div className="checkout-items">
                      {checkoutItems.map((item) => (
                        <div className="checkout-item" key={`${item.id}-${item.size || ""}`}>
                          <div><strong>{item.name}</strong><span>₹{item.price}</span></div>
                          {renderCartSizeSelector(
                            item,
                            buyNowItem ? updateBuyNowItemSize : updateCartItemSize
                          )}
                        </div>
                      ))}
                    </div>
                    {renderDeliveryAddress()}
                    {checkoutError && <p className="checkout-error" role="alert">{checkoutError}</p>}
                    {!isEditingAddress && <div className="drawer-summary">
                      <div className="summary-row total"><span>Payable</span><strong>₹{checkoutTotal.toFixed(0)}</strong></div>
                      <button className="checkout-btn" onClick={handlePayment} disabled={isPlacingOrder}>Continue to payment</button>
                    </div>}
                  </div>
                )}
                {paymentDone && <div className="success-box"><strong>Order confirmed</strong><p>{orderEmailStatus}</p></div>}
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
              {productSpecifications.length > 0 && (
                <dl className="product-detail-specs">
                  {productSpecifications.map(([label, value]) => (
                    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                  ))}
                </dl>
              )}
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
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            onClick={(e) => e.stopPropagation()}
            style={{ position: "relative" }}
          >
            <button className="icon-button close-btn" onClick={() => setShowAuth(false)} aria-label="Close sign in">
              <X size={20} />
            </button>

            <h2 id="auth-modal-title" className="auth-heading">
              {authView === "verify-email" ? "Verify your email" : authView === "verify-login" ? "Verify your login" : authView === "reset-password" ? "Reset password" : authView === "forgot-password" ? "Forgot password" : "Welcome to DESIRE"}
            </h2>
            {authView === "form" && (
              <>
                <div className="auth-tabs">
                  <button
                    type="button"
                    className={`tab-btn ${isLogin ? "active" : ""}`}
                    onClick={() => { setIsLogin(true); setAuthError(""); setAuthNotice(""); }}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    className={`tab-btn ${!isLogin ? "active" : ""}`}
                    onClick={() => { setIsLogin(false); setAuthError(""); setAuthNotice(""); }}
                  >
                    Create Account
                  </button>
                </div>

                <form className="auth-form" onSubmit={handleSubmit}>
                  {!isLogin && (
                    <input type="text" name="name" placeholder="Full name" minLength="2" maxLength="100" required />
                  )}
                  <input type="email" name="email" placeholder="Email" autoComplete="email" required />
                  <div className="password-input-wrap">
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      placeholder={isLogin ? "DESIRE account password" : "Create a DESIRE password"}
                      autoComplete={isLogin ? "current-password" : "new-password"}
                      minLength={isLogin ? undefined : "8"}
                      maxLength={isLogin ? undefined : "72"}
                      pattern={isLogin ? undefined : "(?=.*[A-Za-z])(?=.*\\d).{8,}"}
                      title={isLogin ? undefined : "Use 8-72 bytes, including a letter and a number."}
                      required
                    />
                    <button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {!isLogin && <p className="auth-description">Choose a password for DESIRE. Never enter your email account password here.</p>}
                  {!isLogin && (
                    <>
                      <input type="password" name="confirmPassword" placeholder="Confirm password" minLength="8" maxLength="72" required />
                      <input type="tel" name="mobile" placeholder="Mobile number" pattern="\+?[0-9\s()-]{7,20}" required />
                      <input type="text" name="address" placeholder="Address" minLength="5" required />
                    </>
                  )}
                  <label className="remember-me">
                    <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} />
                    <span>Remember me on this device</span>
                  </label>
                  {authError && <p className="auth-error" role="alert">{authError}</p>}
                  {authNotice && <p className="auth-notice" role="status">{authNotice}</p>}
                  <button type="submit" disabled={isAuthBusy}>{isAuthBusy ? "Please wait..." : isLogin ? "Sign in" : "Create account"}</button>
                </form>
                {isLogin && <button type="button" className="auth-link" onClick={() => { setAuthView("forgot-password"); setAuthError(""); setAuthNotice(""); }}>Forgot password?</button>}
                <div className="auth-divider"><span>or</span></div>
                {googleClientId ? (
                  <div className="google-signin" ref={googleButtonRef} />
                ) : (
                  <>
                    <button className="google-signin-unavailable" type="button" disabled>Continue with Google</button>
                    <p className="auth-setup-note">Google sign-in needs a Google OAuth Client ID in the frontend and backend settings.</p>
                  </>
                )}
              </>
            )}

            {authView === "verify-email" && (
              <form className="auth-form" onSubmit={handleVerifyEmail}>
                <p className="auth-description">Enter the 6-digit code sent to <strong>{pendingAuthEmail}</strong>. It expires in 10 minutes.</p>
                <input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" placeholder="6-digit email code" autoComplete="one-time-code" required />
                {authError && <p className="auth-error" role="alert">{authError}</p>}
                {authNotice && <p className="auth-notice" role="status">{authNotice}</p>}
                <button type="submit" disabled={isAuthBusy}>{isAuthBusy ? "Verifying..." : "Verify email"}</button>
                <button type="button" className="auth-link" onClick={() => handleResendAuthCode("signup")} disabled={isAuthBusy}>Resend code</button>
                <button type="button" className="auth-link" onClick={() => { setAuthView("form"); setIsLogin(false); setAuthError(""); setAuthNotice(""); }}>Back to sign up</button>
              </form>
            )}

            {authView === "verify-login" && (
              <form className="auth-form" onSubmit={handleVerifyLogin}>
                <p className="auth-description">Enter the 6-digit sign-in code sent to <strong>{pendingAuthEmail}</strong>. It expires in 10 minutes.</p>
                <input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" placeholder="6-digit sign-in code" autoComplete="one-time-code" required />
                {authError && <p className="auth-error" role="alert">{authError}</p>}
                {authNotice && <p className="auth-notice" role="status">{authNotice}</p>}
                <button type="submit" disabled={isAuthBusy}>{isAuthBusy ? "Verifying..." : "Verify and sign in"}</button>
                <button type="button" className="auth-link" onClick={() => handleResendAuthCode("login")} disabled={isAuthBusy}>Resend code</button>
                <button type="button" className="auth-link" onClick={() => { setAuthView("form"); setIsLogin(true); setAuthError(""); setAuthNotice(""); }}>Back to login</button>
              </form>
            )}

            {authView === "forgot-password" && (
              <form className="auth-form" onSubmit={handleForgotPassword}>
                <p className="auth-description">We’ll send a one-time reset code to your email address.</p>
                <input type="email" name="email" placeholder="Email" autoComplete="email" required />
                {authError && <p className="auth-error" role="alert">{authError}</p>}
                <button type="submit" disabled={isAuthBusy}>{isAuthBusy ? "Sending..." : "Send reset code"}</button>
                <button type="button" className="auth-link" onClick={() => { setAuthView("form"); setAuthError(""); }}>Back to login</button>
              </form>
            )}

            {authView === "reset-password" && (
              <form className="auth-form" onSubmit={handleResetPassword}>
                <p className="auth-description">{authNotice || `Enter the reset code sent to ${pendingAuthEmail}.`}</p>
                <input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" placeholder="6-digit reset code" autoComplete="one-time-code" required />
                <div className="password-input-wrap">
                  <input name="password" type={showPassword ? "text" : "password"} minLength="8" maxLength="72" pattern="(?=.*[A-Za-z])(?=.*\d).{8,}" placeholder="New password" required />
                  <button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <input name="confirmPassword" type="password" minLength="8" maxLength="72" placeholder="Confirm new password" required />
                {authError && <p className="auth-error" role="alert">{authError}</p>}
                <button type="submit" disabled={isAuthBusy}>{isAuthBusy ? "Saving..." : "Reset password"}</button>
                <button type="button" className="auth-link" onClick={() => handleResendAuthCode("password-reset")} disabled={isAuthBusy}>Resend code</button>
                <button type="button" className="auth-link" onClick={() => { setAuthView("form"); setIsLogin(true); setAuthError(""); setAuthNotice(""); }}>Back to login</button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;