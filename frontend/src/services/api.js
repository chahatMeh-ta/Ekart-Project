const configuredApiBase = import.meta.env.VITE_API_BASE_URL?.trim();
if (!configuredApiBase) {
  throw new Error(`VITE_API_BASE_URL must be set for ${import.meta.env.MODE} mode.`);
}

const normalizedApiBase = configuredApiBase.replace(/\/+$/, "");
const API_BASE = normalizedApiBase.endsWith("/api")
  ? normalizedApiBase
  : `${normalizedApiBase}/api`;

export async function getProducts(category = "All", query = "") {
  const url = new URL(`${API_BASE}/products`);

  if (category && category !== "All") {
    url.searchParams.set("category", category);
  }

  if (query) {
    url.searchParams.set("q", query);
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Failed to fetch products");
  }

  return response.json();
}

export async function loginUser(payload) {
  return postAuth("/login", payload);
}

export async function signupUser(payload) {
  return postAuth("/signup", payload);
}

export async function verifyEmail(payload) {
  return postAuth("/verify-email", payload);
}

export async function verifyLogin(payload) {
  return postAuth("/verify-login", payload);
}

export async function resendAuthCode(payload) {
  return postAuth("/resend-code", payload);
}

export async function requestPasswordReset(payload) {
  return postAuth("/forgot-password", payload);
}

export async function resetPassword(payload) {
  return postAuth("/reset-password", payload);
}

export async function loginWithGoogle(payload) {
  return postAuth("/google", payload);
}

export async function getCurrentUser(token) {
  const response = await fetch(`${API_BASE}/auth/session`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  if (!response.ok) {
    const error = new Error(data.message || "Your sign-in session is no longer valid.");
    error.status = response.status;
    throw error;
  }
  return data;
}

async function postAuth(path, payload) {
  const response = await fetch(`${API_BASE}/auth${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.message || "Login failed");
    error.status = response.status;
    throw error;
  }

  return data;
}

export async function updateProfile(payload, token) {
  const response = await fetch(`${API_BASE}/auth/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Signup failed");
  }

  return data;
}

export async function saveDeliveryAddress(address, token) {
  const response = await fetch(`${API_BASE}/auth/delivery-address`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ address }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to save delivery address");
  }

  return data.deliveryAddress;
}

export async function createPaymentOrder(payload, token) {
  const response = await fetch(`${API_BASE}/payments/create-order`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Could not start the payment.");
  }

  return data;
}

export async function verifyPayment(payload, token) {
  const response = await fetch(`${API_BASE}/payments/verify`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Payment verification failed.");
  }

  return data;
}

export async function getOrderHistory(token) {
  const response = await fetch(`${API_BASE}/payments/history`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.message || "Could not load your order history.");
    error.status = response.status;
    throw error;
  }

  return data.orders;
}
