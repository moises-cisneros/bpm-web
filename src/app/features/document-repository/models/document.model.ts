export interface DocumentRecord {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  processInstanceId: string;
  uploadedAt: string;
  uploadedBy: string;
  downloadUrl?: string;
}

export interface DocumentAuditEntry {
  id: string;
  processInstanceId: string;
  userId: string;
  userName: string;
  action: 'UPLOAD' | 'DOWNLOAD' | 'DELETE' | 'VIEW' | string;
  documentId: string;
  documentName: string;
  timestamp: string;
}

export interface DocumentUploadResponse {
  id: string;
  fileName: string;
  mimeType: string;
  downloadUrl: string;
}
