export type UserRole = "admin" | "user" | "guest";

export interface UserInfo {
  id: number;
  username: string;
  role: UserRole;
}

export interface AuthStatusResponse {
  authenticated: boolean;
  user?: UserInfo;
}

export interface FileItem {
  name: string;
  size: number;
  modifiedAt: string;
  isDirectory: boolean;
  extension: string | null;
  path: string;
  isHidden?: boolean;
}

export interface FileListResponse {
  files: FileItem[];
  stats: {
    totalFiles: number;
    totalFolders: number;
    totalSize: number;
  };
  currentPath: string;
}

export interface ShortenResponse {
  code: string;
  shortUrl: string;
  path: string;
}

export interface UserListItem {
  id: number;
  username: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface UserListResponse {
  users: UserListItem[];
}

export interface DirectoryPermission {
  path: string;
  allowedUsers: number[];
  allowedRoles: UserRole[];
  createdAt: string;
  updatedAt: string;
}

export interface PermissionsResponse {
  permissions: DirectoryPermission[];
}

export type ActivityAction =
  | "login"
  | "logout"
  | "download"
  | "upload"
  | "delete"
  | "mkdir"
  | "rename"
  | "share"
  | "user_create"
  | "user_delete"
  | "user_role_change"
  | "permission_change"
  | "copy"
  | "move"
  | "restore";

export interface ActivityEntry {
  id: string;
  timestamp: string;
  userId: number;
  username: string;
  action: ActivityAction;
  details: Record<string, string | number | boolean>;
  ip?: string;
}

export interface ActivityResponse {
  entries: ActivityEntry[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
