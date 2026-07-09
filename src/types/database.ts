export type AssetMetadata = {
  altText?: string;
  tags?: string[];
  colors?: string[];
  platforms?: string[];
  orientation?: 'landscape' | 'portrait' | 'square';
  dimensions?: {
    width: number;
    height: number;
  };
  campaign?: string;
  duration?: number;
  bitrate?: number;
  codec?: string;
  resolution?: string;
  frameRate?: number;
  hlsUrl?: string;
};

export type PlanFeatures = {
  passwordProtectedShares: boolean;
  shareLinkExpiry: boolean;
  advancedMetadata: boolean;
  analyticsExport: boolean;
  apiAccess: boolean;
  apiRateLimit: number;
  bulkOperations: boolean;
  bulkUploadLimit: number;
  advancedPermissions: boolean;
  auditLogs: boolean;
  dataExport: boolean;
  supportLevel: 'email' | 'priority' | 'dedicated';
  supportResponseTime: string;
};
