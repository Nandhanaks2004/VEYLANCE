import apiClient from '../config/api';

export interface MitreTechnique {
  attack_id: string;
  name: string;
  description?: string;
  type?: string;
  tactics: string[];
  x_mitre_platforms?: string[];
  status: 'ACTIVE' | 'REVOKED' | 'DEPRECATED';
  stix_id?: string;
}

export interface MitreHealth {
  loaded: boolean;
  metadata: any;
  stats: {
    techniques: number;
    subtechniques: number;
    tactics: number;
    relationships: number;
  };
}

export interface MitreVersion {
  attack_domain: string;
  attack_version: string;
  stix_version: string;
  source_url: string;
  imported_at: string;
  dataset_hash: string;
}

// Simple in-memory cache for techniques
const techniqueCache: Record<string, MitreTechnique> = {};
const pendingRequests: Record<string, Promise<MitreTechnique | null>> = {};

export const mitreApi = {
  getHealth: async (): Promise<MitreHealth> => {
    const response = await apiClient.get('/api/mitre/health');
    return response.data;
  },

  getVersion: async (): Promise<MitreVersion> => {
    const response = await apiClient.get('/api/mitre/version');
    return response.data;
  },

  getTechnique: async (attackId: string): Promise<MitreTechnique | null> => {
    if (techniqueCache[attackId]) {
      return techniqueCache[attackId];
    }
    
    if (pendingRequests[attackId] !== undefined) {
      return pendingRequests[attackId];
    }

    const promise = apiClient.get(`/api/mitre/techniques/${attackId}`).then((res: any) => {
      techniqueCache[attackId] = res.data;
      return res.data;
    }).catch((err: any) => {
      console.warn(`Failed to fetch MITRE technique ${attackId}`, err);
      return null;
    });

    pendingRequests[attackId] = promise;
    return promise;
  },

  getTechniquesBatch: async (attackIds: string[]): Promise<Record<string, MitreTechnique>> => {
    const uniqueIds = Array.from(new Set(attackIds)).filter(id => id); // filter out empty
    const missingIds = uniqueIds.filter(id => !techniqueCache[id]);
    
    if (missingIds.length > 0) {
      try {
        const res = await apiClient.post('/api/mitre/techniques/batch', { attack_ids: missingIds });
        const results: MitreTechnique[] = res.data.results || [];
        results.forEach((tech: MitreTechnique) => {
          techniqueCache[tech.attack_id] = tech;
        });
      } catch (err) {
        console.warn('Failed to fetch MITRE techniques batch', err);
      }
    }

    const resultMap: Record<string, MitreTechnique> = {};
    uniqueIds.forEach((id: string) => {
      if (techniqueCache[id]) {
        resultMap[id] = techniqueCache[id];
      }
    });
    return resultMap;
  },

  search: async (query: string): Promise<MitreTechnique[]> => {
    const response = await apiClient.get(`/api/mitre/search?q=${encodeURIComponent(query)}`);
    return response.data;
  },

  getMatrix: async (): Promise<any[]> => {
    const response = await apiClient.get('/api/mitre/matrix');
    return response.data.matrix || [];
  }
};
