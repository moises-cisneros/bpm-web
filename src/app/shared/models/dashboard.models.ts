export interface DepartmentUserStatus {
  userId: string;
  email: string;
  fullName: string;
  assigned: boolean;
}

export interface DepartmentStatus {
  departmentId: string;
  departmentName: string;
  colorCode: string | null;
  users: DepartmentUserStatus[];
}
