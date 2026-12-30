import API from "../lib/axios";

export const login = (email, password) => {
  return API.post(`/auth/login`, { email, password });
};

export const register = (data) => {
  return API.post(`/auth/register`, data);
};

export const getMyData = () => {
  return API.get(`/auth/profile`);
};
