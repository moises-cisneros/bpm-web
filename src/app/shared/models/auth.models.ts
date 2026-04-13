export interface LoginRequest {
  email: string;
  password: string;
}

export interface User {
  email: string;
  role: 'ROLE_ADMIN' | 'ROLE_FUNCIONARIO' | string;
  fullName: string;
}

export interface LoginResponse extends User {
  token: string;
}
