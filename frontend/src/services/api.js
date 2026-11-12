const API_BASE = "http://localhost:5000/api";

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
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Login failed");
  }

  return data;
}

export async function signupUser(payload) {
  const response = await fetch(`${API_BASE}/auth/signup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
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

export async function createPaymentOrder(amount) {
  const response = await fetch(`${API_BASE}/payments/create-order`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ amount }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Payment failed");
  }

  return data;
}
