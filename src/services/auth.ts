import api from "../lib/api";

export interface SignupData {
  firstName: string;
  lastName: string;
  email: string;
}

export async function signup(data: SignupData) {
  const response = await api.post("/auth/signup", data);
  return response.data;
}

export async function verifyEmail(email: string, code: string) {
  const response = await api.post("/auth/email/verify", {
    email,
    code,
  });

  return response.data;
}

export async function setPassword(
  setupToken: string,
  password: string,
  confirmPassword: string,
) {
  const response = await api.post(
    "/auth/password/set",
    { password, confirmPassword },
    {
      headers: {
        Authorization: `Bearer ${setupToken}`,
      },
    },
  );

  return response.data;
}

export async function login(
  email: string,
  password: string,
  rememberMe = false,
) {
  const response = await api.post("/auth/login", {
    email,
    password,
    rememberMe,
  });

  return response.data;
}

export async function getCurrentUser() {
  const response = await api.get("/auth/me");
  return response.data;
}

export async function logout() {
  const response = await api.post("/auth/logout");
  sessionStorage.removeItem("paysplit_token");
  return response.data;
}
