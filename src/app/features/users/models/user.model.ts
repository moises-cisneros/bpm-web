export enum UserRole {
  ADMIN = 'ADMIN',
  FUNCIONARIO = 'FUNCIONARIO',
  CLIENTE = 'CLIENTE'
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  roles: UserRole[];
  departmentIds: string[];
}

export interface UserCreateDTO {
  email: string;
  password?: string;
  fullName: string;
  roles: UserRole[];
  departmentIds: string[];
}

export interface UserUpdateDTO {
  fullName?: string;
  password?: string;
  roles?: UserRole[];
  departmentIds?: string[];
}
